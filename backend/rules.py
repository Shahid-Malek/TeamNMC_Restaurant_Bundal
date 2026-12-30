"""Money, menu and location rules. Nothing here knows about HTTP requests."""
import json
from collections import Counter
from math import asin, cos, radians, sin, sqrt

LOW_STOCK = 5
POPULAR = 3  # portions ordered before a dish can be called popular, and how many dishes can be
# What guests and staff see. A held order waits for staff to approve it.
STATUS = "CASE WHEN o.cancel_reason IS NOT NULL THEN 'cancelled' WHEN o.held THEN 'waiting' ELSE o.status END"


class ApiError(Exception):
    def __init__(self, status, code, message):
        self.status, self.code, self.message = status, code, message


def location_check_on(settings):
    """On once the owner has saved the restaurant's place, unless they switched it off."""
    return bool(settings["gps_on"]) and settings["lat"] is not None and settings["lng"] is not None


def check_location(settings, place):
    if not location_check_on(settings):
        return
    if None in (place.lat, place.lng, place.accuracy):
        raise ApiError(403, "location_needed", "Please share your location to order")
    away = distance_m(settings["lat"], settings["lng"], place.lat, place.lng)
    if away - min(place.accuracy, 100) > settings["radius_m"]:
        raise ApiError(403, "outside", "You seem to be outside the restaurant")


def distance_m(lat1, lng1, lat2, lng2):
    """Metres between two places (haversine formula)."""
    lat1, lng1, lat2, lng2 = map(radians, (lat1, lng1, lat2, lng2))
    a = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lng2 - lng1) / 2) ** 2
    return 2 * 6371000 * asin(sqrt(min(1, a)))


def check_special(dish):
    if dish["special"] and dish["special_paise"] and dish["special_paise"] >= dish["price_paise"]:
        raise ApiError(422, "special_price", f"The special price must be lower than the normal price: {dish['name']}")


def dish_price(dish):
    return dish["special_paise"] if dish["special"] and dish["special_paise"] else dish["price_paise"]


def price_portion(dish, picks):
    """Check the picked choices. Return (price of one portion, choice names in menu order)."""
    groups = json.loads(dish["options"])
    if {p.group for p in picks} - {g["group"] for g in groups}:
        raise ApiError(400, "bad_choice", f"{dish['name']} does not have that option")
    price, names = dish_price(dish), []
    for group in groups:
        for choice in check_group(group, [p.choice for p in picks if p.group == group["group"]]):
            price += choice["extra_paise"]
            names.append(choice["name"])
    return price, names


def check_group(group, picked):
    """Return the picked choices of one group, or refuse them."""
    title = group["group"]
    if group["required"] and not picked:
        raise ApiError(400, "bad_choice", f"Please choose: {title}")
    if len(picked) > 1 and not group["multi"]:
        raise ApiError(400, "bad_choice", f"Please choose only one: {title}")
    found = [c for c in group["choices"] if c["name"] in picked]
    if len(found) != len(picked):  # an unknown choice, or the same one twice
        raise ApiError(400, "bad_choice", f"That choice is not available: {title}")
    return found


def check_limits(con, settings, session_id, portions, confirmed):
    """Refuse orders that are too many or too fast. Return True if staff have to approve this one."""
    if portions > settings["max_portions"]:
        raise ApiError(409, "too_many", f"One order can have {settings['max_portions']} portions at most. "
                                        "Please ask the staff for more.")
    recent = con.execute("SELECT COUNT(*) FROM orders WHERE session_id = ? AND created_at > datetime('now', '-10 minutes')"
                         " AND cancel_reason IS NULL",
                         (session_id,)).fetchone()[0]
    if recent >= settings["max_orders"]:
        raise ApiError(429, "too_fast", f"This table has sent {recent} orders in 10 minutes. "
                                        "Wait a few minutes, or ask the staff.")
    ordered = con.execute("SELECT COALESCE(SUM(i.qty), 0) FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.session_id = ?"
                          " AND o.created_at > datetime('now', '-10 minutes') AND o.cancel_reason IS NULL", (session_id,)).fetchone()[0]
    left = settings["max_table_portions"] - ordered
    if portions > left:
        raise ApiError(429, "too_fast", f"This table can order {settings['max_table_portions']} portions in 10 minutes"
                                        f" and has {max(left, 0)} left. Order fewer, wait a few minutes, or ask the staff.")
    big = portions >= settings["big_portions"]
    if big and not confirmed:
        raise ApiError(409, "confirm_big", f"This order has {portions} portions. Please check it once more.")
    return big


def take_stock(con, dish, qty):
    taken = con.execute("UPDATE menu_items SET stock = stock - ? WHERE id = ? AND stock >= ?",
                        (qty, dish["id"], qty)).rowcount
    if not taken:
        left = f"Only {dish['stock']} left" if dish["stock"] else "Sold out"
        raise ApiError(409, "out_of_stock", f"{left}: {dish['name']}")


def split(total, n):
    """Equal shares. Leftover paise go to the first shares, one each."""
    share, left = divmod(total, n)
    return [share + (i < left) for i in range(n)]


def table_discount(con, session_id):
    """(name, percent) of the biggest discount for the whole table: its best spin or a loyalty reward."""
    return tuple(con.execute("SELECT 'Wheel discount', percent FROM spins WHERE session_id = ?1"
                             " UNION ALL SELECT 'Loyalty reward', percent FROM rewards WHERE session_id = ?1"
                             " ORDER BY percent DESC LIMIT 1", (session_id,)).fetchone() or ("", 0))


def bill_lines(con, session_id):
    rows = con.execute(
        "SELECT i.name, i.choices, SUM(i.qty) AS qty, SUM(i.qty * i.price_paise) AS amount_paise"
        " FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.session_id = ? AND o.cancel_reason IS NULL"
        " GROUP BY i.name, i.choices, i.price_paise ORDER BY MIN(i.id)", (session_id,))
    return [dict(row) | {"choices": json.loads(row["choices"])} for row in rows]


def all_served(con, session_id):
    """True when there is at least one order and every order that was not cancelled is served."""
    return bool(con.execute("SELECT MIN(status = 'served') FROM orders WHERE session_id = ?"
                            " AND cancel_reason IS NULL", (session_id,)).fetchone()[0])


def find_discounts(con, session_id, subtotal):
    """The table's own discount or the best offer, whichever is bigger for each dish. They never add up."""
    offers = con.execute("SELECT title, percent, category FROM offers WHERE active AND percent AND min_paise <= ?"
                         " ORDER BY id", (subtotal,)).fetchall()
    own = table_discount(con, session_id)
    saved = Counter()
    for dish in con.execute(
            "SELECT i.price_paise, i.qty, m.category FROM order_items i JOIN orders o ON o.id = i.order_id"
            " JOIN menu_items m ON m.id = i.menu_item_id WHERE o.session_id = ? AND o.cancel_reason IS NULL", (session_id,)):
        fitting = [(o["title"], o["percent"]) for o in offers
                   if o["category"] is None or o["category"].casefold() == dish["category"].casefold()]
        name, percent = max([own, *fitting], key=lambda discount: discount[1])
        saved[name] += dish["qty"] * (dish["price_paise"] * percent // 100)
    return [{"name": name, "amount_paise": amount} for name, amount in saved.items() if amount]


def find_gst(con, taxable):
    """GST on the discounted bill. CGST and SGST are half each, so the amount is always even."""
    mode, percent = con.execute("SELECT gst_mode, gst_percent FROM settings").fetchone()
    base = {"off": None, "included": 100 + percent, "added": 100}[mode]
    half = (taxable * percent + base) // (2 * base) if base else 0  # rounded to the nearest paisa
    return {"mode": mode, "percent": percent, "amount_paise": 2 * half}


def make_terms(con, session, subtotal):
    """Discounts and GST. The first payment stores them, so a paid bill never changes."""
    if session["terms"]:
        return json.loads(session["terms"])
    discounts = find_discounts(con, session["id"], subtotal)
    return {"discounts": discounts, "gst": find_gst(con, subtotal - sum(d["amount_paise"] for d in discounts))}


def make_bill(con, session, n=1):
    """The spec's Bill. After the first payment the stored split wins over n."""
    n = session["split_n"] or n
    items = bill_lines(con, session["id"])
    subtotal = sum(item["amount_paise"] for item in items)
    terms = make_terms(con, session, subtotal)
    discount, gst = sum(d["amount_paise"] for d in terms["discounts"]), terms["gst"]
    total = subtotal - discount + (gst["amount_paise"] if gst["mode"] == "added" else 0)
    paid = {row["share_no"] for row in
            con.execute("SELECT share_no FROM payments WHERE session_id = ?", (session["id"],))}
    shares = [{"no": no, "amount_paise": amount, "paid": no in paid}
              for no, amount in enumerate(split(total, n), start=1)]
    closed = session["closed_at"] is not None
    return {"items": items, "subtotal_paise": subtotal, "discount_paise": discount,
            **terms, "total_paise": total, "n": n, "locked": session["split_n"] is not None,
            "shares": shares, "can_pay": not closed and all_served(con, session["id"]), "closed": closed}


def popular_dishes(con):
    """Ids of the most-ordered dishes on the menu. Found by name, so they survive a new menu."""
    rows = con.execute(
        "SELECT m.id FROM menu_items m JOIN order_items i ON i.name = m.name JOIN orders o ON o.id = i.order_id"
        " WHERE m.active AND o.cancel_reason IS NULL GROUP BY m.id HAVING SUM(i.qty) >= ?1"
        " ORDER BY SUM(i.qty) DESC, m.id LIMIT ?1", (POPULAR,))
    return [row["id"] for row in rows]


def make_revenue(con):
    bills = [make_bill(con, s) for s in con.execute("SELECT * FROM sessions").fetchall()]
    received = con.execute("SELECT COALESCE(SUM(amount_paise), 0) FROM payments").fetchone()[0]
    closed = [bill["total_paise"] for bill in bills if bill["closed"] and bill["items"]]  # not tables that staff closed unused
    by_dish = con.execute("SELECT name, SUM(qty) AS qty, SUM(qty * price_paise) AS amount_paise"
                          " FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.cancel_reason IS NULL"
                          " GROUP BY name ORDER BY amount_paise DESC, name")
    low_stock = con.execute("SELECT name, stock FROM menu_items WHERE active AND stock <= ?"
                            " ORDER BY stock, name", (LOW_STOCK,))
    return {
        "received_paise": received,
        # Closed tables are paid in full, so whatever is missing belongs to open ones.
        "pending_paise": sum(bill["total_paise"] for bill in bills) - received,
        "discount_paise": sum(bill["discount_paise"] for bill in bills),
        "gst_paise": sum(bill["gst"]["amount_paise"] for bill in bills),
        "tables_served": len(closed),
        "average_paise": sum(closed) // len(closed) if closed else 0,
        "by_dish": [dict(row) for row in by_dish],
        "low_stock": [dict(row) for row in low_stock],
    }
