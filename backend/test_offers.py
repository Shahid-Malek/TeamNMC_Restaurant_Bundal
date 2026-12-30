"""Offers, special prices, GST, order limits, big orders and cancelled orders."""
import json

import pytest

from test_app import FULL, HALF, PIN, api, dish, guest, join, ok, open_table, order, pay, refused, serve, set_spin  # noqa: F401
from test_menu import READ, ai, change, new_dish, scan  # noqa: F401


def offer(api, **fields):
    return api.post("/api/offers", json={"title": "Lunch deal", "percent": 20} | fields, headers=PIN)


def settings(api, **fields):
    return ok(api.patch("/api/settings", json=fields, headers=PIN))


def bill(api, guest, n=1):
    return ok(api.get(f"/api/bill?n={n}", headers=guest))


def spin(api, monkeypatch, guest, percent):
    set_spin(monkeypatch, percent)
    ok(api.post("/api/spin", headers=guest))


def set_status(api, order_id, status):
    return api.patch(f"/api/orders/{order_id}", json={"status": status}, headers=PIN)


def cancel(api, order_id, reason="Out of paneer"):
    return api.post(f"/api/orders/{order_id}/cancel", json={"reason": reason}, headers=PIN)


def tickets(api):
    return ok(api.get("/api/kitchen", headers=PIN))["orders"]


def my_orders(api, guest):
    return ok(api.get("/api/me", headers=guest))["orders"]


# Offers

def test_an_offer_for_everything_comes_off_the_bill(api, guest):
    ok(offer(api))
    ok(order(api, guest, HALF))
    result = bill(api, guest)
    assert result["discounts"] == [{"name": "Lunch deal", "amount_paise": 4400}]
    assert (result["discount_paise"], result["total_paise"]) == (4400, 17600)


def test_the_bigger_of_spin_and_offer_counts_for_each_dish(api, guest, monkeypatch):
    ok(offer(api, title="Drinks", percent=50, category="Drinks"))
    ok(offer(api, title="Small", percent=5))
    spin(api, monkeypatch, guest, 10)
    ok(order(api, guest, HALF))  # 220 rupees, spin wins
    ok(order(api, guest, name="Sweet Lassi"))  # 80 rupees, the drinks offer wins
    result = bill(api, guest)
    assert {d["name"]: d["amount_paise"] for d in result["discounts"]} == {"Wheel discount": 2200, "Drinks": 4000}
    assert result["total_paise"] == 30000 - 6200


def test_a_minimum_bill_starts_the_offer(api, guest):
    ok(offer(api, percent=10, min_paise=40000))
    ok(order(api, guest, HALF))
    assert bill(api, guest)["discount_paise"] == 0
    ok(order(api, guest, HALF))
    assert bill(api, guest)["discount_paise"] == 4400


def test_text_and_switched_off_offers_change_no_price(api, guest):
    ok(offer(api, title="Buy one naan, get one", percent=None))
    ok(offer(api, title="Old", active=False))
    ok(order(api, guest, HALF))
    assert bill(api, guest)["discount_paise"] == 0
    assert [o["title"] for o in ok(api.get("/api/menu"))["offers"]] == ["Buy one naan, get one"]
    assert len(ok(api.get("/api/offers", headers=PIN))) == 2


def test_an_offer_can_be_changed_and_deleted(api):
    made = ok(offer(api))
    changed = made | {"title": "Dinner deal", "percent": 15}
    assert ok(api.put(f"/api/offers/{made['id']}", json=changed, headers=PIN)) == changed
    ok(api.delete(f"/api/offers/{made['id']}", headers=PIN))
    assert ok(api.get("/api/offers", headers=PIN)) == []
    refused(api.delete(f"/api/offers/{made['id']}", headers=PIN), "not_found")
    refused(api.put("/api/offers/99", json=changed, headers=PIN), "not_found")


@pytest.mark.parametrize("bad", [{"percent": 0}, {"percent": 91}, {"title": " "}, {"min_paise": -1}], ids=str)
def test_bad_offers_are_refused(api, bad):
    refused(offer(api, **bad), "bad_request")
    refused(api.get("/api/offers"), "bad_pin")
    refused(api.post("/api/offers", json={"title": "x"}), "bad_pin")


# Special price, recommended and popular

def test_a_special_price_is_charged_until_it_is_switched_off(api, guest):
    paneer = dish(api)["id"]
    after = ok(change(api, paneer, special=True, special_paise=18000))
    assert (after["special"], after["special_paise"], after["price_paise"]) == (True, 18000, 22000)
    ok(order(api, guest, FULL))
    ok(change(api, paneer, special=False))
    ok(order(api, guest, FULL))
    assert [i["amount_paise"] for i in bill(api, guest)["items"]] == [30000, 34000]


def test_a_special_price_must_be_lower(api):
    paneer = dish(api)["id"]
    refused(change(api, paneer, special=True, special_paise=22000), "special_price")
    ok(change(api, paneer, special=True, special_paise=18000))
    refused(change(api, paneer, price_paise=17000), "special_price")
    assert dish(api)["price_paise"] == 22000
    ok(change(api, paneer, special_paise=None))
    ok(change(api, paneer, recommended=True))
    assert dish(api)["recommended"] is True


def test_popular_needs_three_portions_and_ignores_cancelled_orders(api, guest):
    ok(order(api, guest, HALF, qty=3))
    gone = ok(order(api, guest, name="Dal Makhani", qty=9))["order_id"]
    ok(order(api, guest, name="Garlic Naan", qty=2))
    ok(cancel(api, gone))
    assert ok(api.get("/api/menu"))["popular"] == [dish(api)["id"]]


# GST

def test_gst_on_top_is_worked_out_after_the_discount(api, guest):
    settings(api, gst_mode="added", gst_percent=5)
    ok(offer(api, percent=10))
    ok(order(api, guest, HALF))
    result = bill(api, guest)
    assert result["gst"] == {"mode": "added", "percent": 5, "amount_paise": 990}
    assert result["total_paise"] == 19800 + 990
    assert sum(s["amount_paise"] for s in bill(api, guest, 3)["shares"]) == 20790


def test_included_gst_does_not_change_the_total(api, guest):
    settings(api, gst_mode="included", gst_percent=5)
    ok(order(api, guest, HALF))
    result = bill(api, guest)
    assert (result["gst"]["amount_paise"], result["total_paise"]) == (1048, 22000)  # 22000 * 5 / 105


def test_gst_is_off_at_first_and_strange_rates_are_refused(api, guest):
    ok(order(api, guest, HALF))
    assert bill(api, guest)["gst"]["mode"] == "off"
    assert bill(api, guest)["total_paise"] == 22000
    for bad in ({"gst_mode": "maybe"}, {"gst_percent": 0}, {"gst_percent": 41}):
        refused(api.patch("/api/settings", json=bad, headers=PIN), "bad_request")


def test_a_paid_bill_never_changes(api, guest):
    settings(api, gst_mode="added", gst_percent=5)
    made = ok(offer(api, percent=10))
    serve(api, ok(order(api, guest, HALF))["order_id"])
    ok(pay(api, guest, n=2))
    before = bill(api, guest)
    settings(api, gst_mode="off")
    ok(api.delete(f"/api/offers/{made['id']}", headers=PIN))
    assert bill(api, guest) == before
    assert ok(pay(api, guest, n=2))["closed"] is True
    revenue = ok(api.get("/api/revenue", headers=PIN))
    assert (revenue["received_paise"], revenue["pending_paise"], revenue["gst_paise"]) == (20790, 0, 990)


def test_nobody_pays_an_amount_they_did_not_see(api, guest):
    serve(api, ok(order(api, guest, HALF))["order_id"])
    seen = {"n": 1, "method": "cash", "amount_paise": 22000}
    settings(api, gst_mode="added", gst_percent=5)
    refused(api.post("/api/pay", json=seen, headers=guest), "bill_changed")
    ok(api.post("/api/pay", json=seen | {"amount_paise": 23100}, headers=guest))


# Limits and big orders

def test_too_many_portions_or_orders_are_refused(api, guest):
    settings(api, max_portions=10, max_orders=2)
    refused(order(api, guest, HALF, qty=11), "too_many")
    ok(order(api, guest, HALF))
    ok(order(api, guest, HALF))
    refused(order(api, guest, HALF), "too_fast")
    assert dish(api)["stock"] == 18
    open_table(api, 2)
    ok(order(api, join(api, "Ravi", table=2), HALF))  # other tables are not held back


def big_order(api, guest):
    line = {"menu_item_id": dish(api)["id"], "qty": 15, "choices": [HALF]}
    return ok(api.post("/api/orders", json={"items": [line], "confirmed": True}, headers=guest))


def test_a_big_order_needs_the_guest_and_then_the_staff(api, guest):
    refused(order(api, guest, HALF, qty=15), "confirm_big")
    assert dish(api)["stock"] == 20
    made = big_order(api, guest)
    assert made["waiting"] is True
    assert tickets(api)[0]["status"] == my_orders(api, guest)[0]["status"] == "waiting"
    refused(set_status(api, made["order_id"], "ready"), "bad_status")
    refused(pay(api, guest), "not_served")
    ok(set_status(api, made["order_id"], "cooking"))
    assert tickets(api)[0]["status"] == "cooking"
    refused(set_status(api, made["order_id"], "cooking"), "bad_status")
    ok(set_status(api, made["order_id"], "ready"))


def test_a_small_order_does_not_wait(api, guest):
    assert ok(order(api, guest, HALF, qty=14))["waiting"] is False
    assert tickets(api)[0]["status"] == "new"


# Cancelling

def test_a_cancelled_order_leaves_the_kitchen_and_the_bill(api, guest):
    kept = ok(order(api, guest, HALF))["order_id"]
    gone = ok(order(api, guest, FULL, qty=4))["order_id"]
    ok(set_status(api, gone, "cooking"))
    ok(cancel(api, gone))
    assert [t["id"] for t in tickets(api)] == [kept]
    assert dish(api)["stock"] == 19
    mine = {o["id"]: (o["status"], o["reason"]) for o in my_orders(api, guest)}
    assert mine == {kept: ("new", None), gone: ("cancelled", "Out of paneer")}
    assert bill(api, guest)["total_paise"] == 22000
    assert ok(api.get("/api/revenue", headers=PIN))["by_dish"] == [
        {"name": "Paneer Tikka", "qty": 1, "amount_paise": 22000}]
    serve(api, kept)
    ok(pay(api, guest))  # a cancelled order does not block the payment


def test_a_big_order_can_be_rejected(api, guest):
    made = big_order(api, guest)
    ok(cancel(api, made["order_id"], "Kitchen is closing"))
    assert (tickets(api), dish(api)["stock"]) == ([], 20)


def test_what_cannot_be_cancelled(api, guest):
    made = ok(order(api, guest, HALF))["order_id"]
    refused(api.post(f"/api/orders/{made}/cancel", json={"reason": "x"}), "bad_pin")
    refused(cancel(api, made, " "), "bad_request")
    refused(cancel(api, 999), "not_found")
    serve(api, made)
    refused(cancel(api, made), "bad_status")
    other = ok(order(api, guest, HALF))["order_id"]
    ok(cancel(api, other))
    refused(cancel(api, other), "bad_status")
    refused(set_status(api, other, "cooking"), "bad_status")
    assert dish(api)["stock"] == 19


# Menu scan

def test_the_scan_reads_offers_and_marks(api, ai):
    ai.replies["groq"] = json.dumps({
        "items": [READ | {"recommended": True, "special": True, "special_paise": 15000}],
        "offers": [{"title": "Happy hour", "detail": "Every day", "percent": 20, "category": "Drinks", "min_paise": 0},
                   {"title": "Family feast", "percent": 500, "category": 7, "min_paise": "x"}, {"title": ""}, "junk"]})
    draft = ok(scan(api))
    assert [draft["items"][0][key] for key in ("recommended", "special", "special_paise")] == [True, True, 15000]
    assert draft["offers"] == [
        {"title": "Happy hour", "detail": "Every day", "percent": 20, "category": "Drinks", "min_paise": 0, "active": True},
        {"title": "Family feast", "detail": "", "percent": None, "category": None, "min_paise": 0, "active": True}]


@pytest.mark.parametrize("detail, shown", [
    ("4 pm to 7 pm", "20% off. 4 pm to 7 pm"), ("20% off on Tuesdays", "20% off on Tuesdays"), ("Weekends", "20% off. Weekends"),
])
def test_an_offer_for_some_hours_or_days_is_only_text(api, ai, detail, shown):
    ai.replies["groq"] = json.dumps({"items": [], "offers": [{"title": "Happy hour", "detail": detail, "percent": 20}]})
    [found] = ok(scan(api))["offers"]
    assert (found["percent"], found["detail"]) == (None, shown)


@pytest.mark.parametrize("special_paise", [19000, 25000, "cheap", None])
def test_a_special_price_that_is_not_lower_is_dropped(api, ai, special_paise):
    ai.replies["groq"] = [READ | {"special": True, "special_paise": special_paise}]
    assert ok(scan(api))["items"][0]["special_paise"] is None


def test_a_photo_of_only_offers_adds_them_and_keeps_the_menu(api, ai):
    ai.replies["groq"] = json.dumps({"items": [], "offers": [{"title": "Happy hour", "percent": 20}]})
    draft = ok(scan(api))
    ok(offer(api, title="happy HOUR", percent=5))
    ok(offer(api, title="Kept"))
    ok(api.post("/api/menu/publish", json=draft, headers=PIN))
    menu = ok(api.get("/api/menu"))
    assert len(menu["items"]) == 12
    assert [(o["title"], o["percent"]) for o in menu["offers"]] == [("Kept", 20), ("Happy hour", 20)]


def test_published_dishes_keep_their_marks(api):
    marked = new_dish(recommended=True, special=True, special_paise=15000)
    ok(api.post("/api/menu/publish", json={"items": [marked]}, headers=PIN))
    assert dish(api, "Dal Tadka").items() >= marked.items()
    too_high = new_dish(special=True, special_paise=19000)
    refused(api.post("/api/menu/publish", json={"items": [too_high]}, headers=PIN), "special_price")


# Older databases

def test_an_older_database_gets_the_new_columns(api, guest):
    import db
    ok(order(api, guest, HALF))
    with db.transaction() as con:
        for column in ("settings DROP COLUMN max_portions", "orders DROP COLUMN held", "sessions DROP COLUMN terms"):
            con.execute(f"ALTER TABLE {column}")
        con.execute("DROP TABLE offers")
        con.execute("UPDATE settings SET name = 'Kept'")
    db.init()
    db.init()
    after = ok(api.get("/api/settings", headers=PIN))
    assert (after["name"], after["max_portions"]) == ("Kept", 30)
    assert tickets(api)[0]["status"] == "new"
    ok(offer(api))
    assert bill(api, guest)["discount_paise"] == 4400
