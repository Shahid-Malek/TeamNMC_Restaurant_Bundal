"""Money, menu and location rules. Nothing here knows about HTTP requests."""
import json
from math import asin, cos, radians, sin, sqrt

LOW_STOCK = 5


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


def price_portion(dish, picks):
    """Check the picked choices. Return (price of one portion, choice names in menu order)."""
    groups = json.loads(dish["options"])
    if {p.group for p in picks} - {g["group"] for g in groups}:
        raise ApiError(400, "bad_choice", f"{dish['name']} does not have that option")
    price, names = dish["price_paise"], []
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


def best_reward(con, session_id):
    return con.execute("SELECT COALESCE(MAX(percent), 0) FROM spins WHERE session_id = ?",
                       (session_id,)).fetchone()[0]


def bill_lines(con, session_id):
    rows = con.execute(
        "SELECT i.name, i.choices, SUM(i.qty) AS qty, SUM(i.qty * i.price_paise) AS amount_paise"
        " FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.session_id = ?"
        " GROUP BY i.name, i.choices, i.price_paise ORDER BY MIN(i.id)", (session_id,))
    return [dict(row) | {"choices": json.loads(row["choices"])} for row in rows]


def all_served(con, session_id):
    """True when there is at least one order and every order is served."""
    return bool(con.execute("SELECT MIN(status = 'served') FROM orders WHERE session_id = ?",
                            (session_id,)).fetchone()[0])


def make_bill(con, session, n=1):
    """The spec's Bill. After the first payment the stored split wins over n."""
    n = session["split_n"] or n
    items = bill_lines(con, session["id"])
    subtotal = sum(item["amount_paise"] for item in items)
    discount = subtotal * best_reward(con, session["id"]) // 100
    paid = {row["share_no"] for row in
            con.execute("SELECT share_no FROM payments WHERE session_id = ?", (session["id"],))}
    shares = [{"no": no, "amount_paise": amount, "paid": no in paid}
              for no, amount in enumerate(split(subtotal - discount, n), start=1)]
    closed = session["closed_at"] is not None
    return {"items": items, "subtotal_paise": subtotal, "discount_paise": discount,
            "total_paise": subtotal - discount, "n": n, "locked": session["split_n"] is not None,
            "shares": shares, "can_pay": not closed and all_served(con, session["id"]), "closed": closed}


def make_revenue(con):
    bills = [make_bill(con, s) for s in con.execute("SELECT * FROM sessions").fetchall()]
    received = con.execute("SELECT COALESCE(SUM(amount_paise), 0) FROM payments").fetchone()[0]
    closed = [bill["total_paise"] for bill in bills if bill["closed"]]
    by_dish = con.execute("SELECT name, SUM(qty) AS qty, SUM(qty * price_paise) AS amount_paise"
                          " FROM order_items GROUP BY name ORDER BY amount_paise DESC, name")
    low_stock = con.execute("SELECT name, stock FROM menu_items WHERE active AND stock <= ?"
                            " ORDER BY stock, name", (LOW_STOCK,))
    return {
        "received_paise": received,
        # Closed tables are paid in full, so whatever is missing belongs to open ones.
        "pending_paise": sum(bill["total_paise"] for bill in bills) - received,
        "discount_paise": sum(bill["discount_paise"] for bill in bills),
        "tables_served": len(closed),
        "average_paise": sum(closed) // len(closed) if closed else 0,
        "by_dish": [dict(row) for row in by_dish],
        "low_stock": [dict(row) for row in low_stock],
    }
