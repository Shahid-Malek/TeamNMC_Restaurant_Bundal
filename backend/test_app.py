import os

os.environ["STAFF_PIN"] = "test-pin"

from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

import app as server

PIN = {"X-Pin": "test-pin"}
FULL = {"group": "Size", "choice": "Full"}
HALF = {"group": "Size", "choice": "Half"}
CHEESE = {"group": "Extras", "choice": "Extra cheese"}


@pytest.fixture
def api(tmp_path, monkeypatch):
    monkeypatch.setattr("config.DB_PATH", tmp_path / "test.db", raising=False)
    with TestClient(server.app) as client:
        yield client


def ok(response):
    assert response.status_code == 200, response.text
    return response.json()


def refused(response, code):
    assert response.status_code >= 400, response.text
    body = response.json()
    assert body["code"] == code
    assert body["error"]


def open_table(api, table=1):
    ok(api.post(f"/api/tables/{table}/open", headers=PIN))


def join(api, name="Asha", table=1):
    body = {"name": name, "device_id": f"phone-{name}"}
    return {"X-Guest": ok(api.post(f"/api/tables/{table}/join", json=body))["guest_id"]}


def dish(api, name="Paneer Tikka"):
    return next(d for d in ok(api.get("/api/menu"))["items"] if d["name"] == name)


def order(api, guest, *choices, qty=1, name="Paneer Tikka", note=""):
    line = {"menu_item_id": dish(api, name)["id"], "qty": qty, "choices": list(choices), "note": note}
    return api.post("/api/orders", json={"items": [line]}, headers=guest)


def serve(api, order_id):
    for status in ("cooking", "ready", "served"):
        ok(api.patch(f"/api/orders/{order_id}", json={"status": status}, headers=PIN))


def pay(api, guest, n=1):
    return api.post("/api/pay", json={"n": n, "method": "upi_demo"}, headers=guest)


def set_stock(name, stock):
    from db import transaction
    with transaction() as con:
        con.execute("UPDATE menu_items SET stock = ? WHERE name = ?", (stock, name))


def set_spin(monkeypatch, percent):
    monkeypatch.setattr("app.secrets.choice", lambda prizes: percent)


@pytest.fixture
def guest(api):
    open_table(api)
    return join(api)


# Tables, Wi-Fi and joining

def test_seed_has_6_tables_and_12_dishes(api):
    assert len(ok(api.get("/api/tables", headers=PIN))) == 6
    assert len(ok(api.get("/api/menu"))["items"]) == 12


def test_wifi_shows_only_while_table_is_open(api):
    closed = ok(api.get("/api/tables/1/public"))
    assert (closed["open"], closed["wifi"]) == (False, None)
    open_table(api)
    opened = ok(api.get("/api/tables/1/public"))
    assert opened["open"] is True
    assert set(opened["wifi"]) == {"name", "password"}


def test_join_needs_an_open_table(api):
    refused(api.post("/api/tables/1/join", json={"device_id": "phone"}), "table_closed")


def test_guests_join_without_typing_anything(api):
    open_table(api)
    for phone in ("a", "b", "a"):
        guest = {"X-Guest": ok(api.post("/api/tables/1/join", json={"device_id": phone}))["guest_id"]}
    me = ok(api.get("/api/me", headers=guest))
    assert (me["name"], me["guests"]) == ("Guest 1", ["Guest 1", "Guest 2"])


def test_a_name_can_be_added_later_and_is_kept(api):
    open_table(api)
    ids = {ok(api.post("/api/tables/1/join", json={"device_id": "a"} | name))["guest_id"]
           for name in ({}, {"name": "Asha"}, {})}
    assert len(ids) == 1
    assert ok(api.get("/api/me", headers={"X-Guest": ids.pop()}))["guests"] == ["Asha"]


def test_opening_an_open_table_keeps_its_guests(api, guest):
    open_table(api)
    assert ok(api.get("/api/me", headers=guest))["open"] is True


def test_staff_calls_need_the_pin(api):
    refused(api.get("/api/kitchen"), "bad_pin")
    refused(api.post("/api/tables/1/open", headers={"X-Pin": "é".encode()}), "bad_pin")


def test_unknown_guest_is_refused(api):
    refused(api.get("/api/me", headers={"X-Guest": "nobody"}), "bad_guest")


def test_qr_is_a_public_png(api):
    response = api.get("/api/tables/3/qr.png")
    assert response.headers["content-type"] == "image/png"
    assert response.content.startswith(b"\x89PNG")
    refused(api.get("/api/tables/99/qr.png"), "not_found")


def test_huge_id_is_not_found(api):
    refused(api.get(f"/api/tables/{10 ** 20}/public"), "not_found")


# Location check

HERE = {"lat": 23.0, "lng": 72.5}


def set_location(api, **more):
    return ok(api.patch("/api/settings", json=HERE | more, headers=PIN))


def join_from(api, metres_north, accuracy=10, device="phone"):
    place = {"lat": HERE["lat"] + metres_north / 111195, "lng": HERE["lng"], "accuracy": accuracy}
    return api.post("/api/tables/1/join", json={"device_id": device} | place)


def test_location_check_starts_when_the_owner_sets_the_place(api):
    open_table(api)
    assert ok(api.get("/api/tables/1/public"))["location_check"] is False
    ok(api.post("/api/tables/1/join", json={"device_id": "early"}))
    assert set_location(api)["radius_m"] == 200
    assert ok(api.get("/api/tables/1/public"))["location_check"] is True
    refused(api.post("/api/tables/1/join", json={"device_id": "late"}), "location_needed")
    set_location(api, gps_on=False)
    ok(api.post("/api/tables/1/join", json={"device_id": "late"}))


@pytest.mark.parametrize("metres, accuracy, inside", [
    (0, 10, True), (190, 0, True), (210, 0, False), (290, 100, True), (310, 5000, False), (50000, 10, False),
], ids=["at the table", "in range", "too far", "helped by accuracy", "accuracy help stops at 100", "another town"])
def test_only_phones_near_the_restaurant_can_join(api, metres, accuracy, inside):
    open_table(api)
    set_location(api)
    response = join_from(api, metres, accuracy)
    ok(response) if inside else refused(response, "outside")


def test_a_joined_phone_can_add_a_name_without_location(api):
    open_table(api)
    set_location(api)
    guest_id = ok(join_from(api, 0))["guest_id"]
    assert ok(api.post("/api/tables/1/join", json={"device_id": "phone", "name": "Asha"}))["guest_id"] == guest_id


def test_settings_need_the_pin_and_a_real_place(api):
    refused(api.get("/api/settings"), "bad_pin")
    refused(api.patch("/api/settings", json=HERE), "bad_pin")
    refused(api.patch("/api/settings", json={"lat": 91, "lng": 0}, headers=PIN), "bad_request")
    refused(api.patch("/api/settings", json={"lat": None}, headers=PIN), "bad_request")


# Option prices and bad choices

def test_full_with_cheese_costs_dish_plus_extras(api, guest):
    ok(order(api, guest, FULL, CHEESE, qty=2))
    item = ok(api.get("/api/bill", headers=guest))["items"][0]
    assert item == {"name": "Paneer Tikka", "choices": ["Full", "Extra cheese"],
                    "qty": 2, "amount_paise": 2 * (22000 + 12000 + 4000)}


def test_half_and_full_are_separate_lines_and_share_stock(api, guest):
    before = dish(api)
    lines = [{"menu_item_id": before["id"], "qty": 1, "choices": [c]} for c in (HALF, FULL)]
    ok(api.post("/api/orders", json={"items": lines}, headers=guest))
    amounts = [i["amount_paise"] for i in ok(api.get("/api/bill", headers=guest))["items"]]
    assert amounts == [22000, 34000]
    assert dish(api)["stock"] == before["stock"] - 2


@pytest.mark.parametrize("choices", [
    [],
    [HALF, FULL],
    [{"group": "Size", "choice": "Giant"}],
    [HALF, {"group": "Sauce", "choice": "Mint"}],
    [HALF, CHEESE, CHEESE],
], ids=["missing required", "two sizes", "unknown choice", "unknown group", "same extra twice"])
def test_bad_choices_are_refused(api, guest, choices):
    refused(order(api, guest, *choices), "bad_choice")
    assert dish(api)["stock"] == 20


@pytest.mark.parametrize("change", [{"qty": 0}, {"qty": 21}, {"note": "x" * 101}])
def test_bad_quantity_or_long_note_is_refused(api, guest, change):
    refused(order(api, guest, HALF, **change), "bad_request")


# Stock

def test_two_phones_race_for_the_last_portion(api):
    open_table(api)
    phones = [join(api, name) for name in ("Asha", "Ravi")]
    set_stock("Dal Makhani", 1)
    with ThreadPoolExecutor() as pool:
        results = list(pool.map(lambda g: order(api, g, name="Dal Makhani"), phones))
    assert sorted(r.status_code for r in results) == [200, 409]
    refused(max(results, key=lambda r: r.status_code), "out_of_stock")
    assert dish(api, "Dal Makhani")["stock"] == 0


def test_refused_order_takes_no_stock_at_all(api, guest):
    set_stock("Dal Makhani", 1)
    lines = [{"menu_item_id": dish(api)["id"], "qty": 1, "choices": [HALF]}]
    lines += [{"menu_item_id": dish(api, "Dal Makhani")["id"], "qty": 1}] * 2
    refused(api.post("/api/orders", json={"items": lines}, headers=guest), "out_of_stock")
    assert (dish(api)["stock"], dish(api, "Dal Makhani")["stock"]) == (20, 1)
    assert ok(api.get("/api/me", headers=guest))["orders"] == []


# Kitchen and calls

def test_kitchen_sees_choices_note_and_time(api, guest):
    ok(order(api, guest, FULL, qty=2, note="no onion"))
    [ticket] = ok(api.get("/api/kitchen", headers=PIN))["orders"]
    assert (ticket["table"], ticket["by"], ticket["status"]) == ("Table 1", "Asha", "new")
    assert ticket["items"] == [{"name": "Paneer Tikka", "qty": 2, "choices": ["Full"], "note": "no onion"}]
    assert ticket["created_at"].endswith("Z")


def test_order_status_cannot_skip_a_step(api, guest):
    order_id = ok(order(api, guest, HALF))["order_id"]
    refused(api.patch(f"/api/orders/{order_id}", json={"status": "served"}, headers=PIN), "bad_status")
    serve(api, order_id)
    assert ok(api.get("/api/me", headers=guest))["orders"][0]["status"] == "served"
    assert ok(api.get("/api/kitchen", headers=PIN))["orders"] == []


def test_waiter_call_shows_once_until_done(api, guest):
    ok(api.post("/api/call", headers=guest))
    ok(api.post("/api/call", headers=guest))
    [call] = ok(api.get("/api/kitchen", headers=PIN))["calls"]
    assert call["table"] == "Table 1"
    ok(api.post(f"/api/calls/{call['id']}/done", headers=PIN))
    assert ok(api.get("/api/kitchen", headers=PIN))["calls"] == []


# Open tables, for the owner

def test_the_owner_sees_the_orders_of_every_open_table(api, guest):
    refused(api.get("/api/visits"), "bad_pin")
    open_table(api, 2)
    first = ok(order(api, guest, HALF, qty=2, note="no onion"))["order_id"]
    gone = ok(order(api, guest, HALF))["order_id"]
    ok(api.patch(f"/api/orders/{first}", json={"status": "cooking"}, headers=PIN))
    ok(api.post(f"/api/orders/{gone}/cancel", json={"reason": "Sold out"}, headers=PIN))
    busy, empty = ok(api.get("/api/visits", headers=PIN))
    assert (busy["table_id"], busy["guests"], busy["total_paise"], busy["paid_paise"]) == (1, ["Asha"], 44000, 0)
    assert [(o["id"], o["by"], o["status"], o["reason"]) for o in busy["orders"]] == [
        (first, "Asha", "cooking", None), (gone, "Asha", "cancelled", "Sold out")]
    assert busy["orders"][0]["items"] == [{"name": "Paneer Tikka", "qty": 2, "choices": ["Half"], "note": "no onion"}]
    assert busy["orders"][0]["created_at"].endswith("Z")
    assert (empty["table_id"], empty["guests"], empty["orders"]) == (2, [], [])


def test_a_visit_shows_what_is_paid_and_ends_with_the_last_share(api, guest):
    serve(api, ok(order(api, guest, HALF))["order_id"])
    ok(pay(api, guest, n=2))
    [visit] = ok(api.get("/api/visits", headers=PIN))
    assert (visit["total_paise"], visit["paid_paise"]) == (22000, 11000)
    ok(pay(api, guest, n=2))
    assert ok(api.get("/api/visits", headers=PIN)) == []


# Spin

def test_second_spin_is_refused(api, guest):
    assert ok(api.post("/api/spin", headers=guest))["percent"] in (0, 5, 10)
    refused(api.post("/api/spin", headers=guest), "already_spun")
    assert ok(api.get("/api/me", headers=guest))["spun"] is True


def test_only_the_best_spin_counts(api, monkeypatch):
    open_table(api)
    asha, ravi = join(api), join(api, "Ravi")
    for guest, percent in ((asha, 10), (ravi, 5)):
        set_spin(monkeypatch, percent)
        ok(api.post("/api/spin", headers=guest))
    ok(order(api, asha, FULL, qty=2))
    bill = ok(api.get("/api/bill", headers=asha))
    assert (bill["subtotal_paise"], bill["discount_paise"], bill["total_paise"]) == (68000, 6800, 61200)


# Split and payment

def test_split_gives_leftover_paise_to_first_shares():
    from rules import split
    assert split(100000, 3) == [33334, 33333, 33333]
    assert split(101, 3) == [34, 34, 33]


def test_payment_waits_until_everything_is_served(api, guest):
    refused(pay(api, guest), "not_served")
    order_id = ok(order(api, guest, HALF))["order_id"]
    refused(pay(api, guest), "not_served")
    assert ok(api.get("/api/bill", headers=guest))["can_pay"] is False
    serve(api, order_id)
    assert ok(api.get("/api/bill", headers=guest))["can_pay"] is True


def test_first_payment_locks_the_bill(api, guest):
    serve(api, ok(order(api, guest, HALF))["order_id"])
    bill = ok(pay(api, guest, n=3))
    assert (bill["locked"], bill["n"], bill["closed"]) == (True, 3, False)
    assert [s["paid"] for s in bill["shares"]] == [True, False, False]
    refused(order(api, guest, HALF), "bill_locked")
    refused(api.post("/api/spin", headers=guest), "bill_locked")
    refused(pay(api, guest, n=2), "bill_locked")
    assert ok(api.get("/api/bill?n=5", headers=guest))["n"] == 3


def test_table_closes_after_the_last_share(api, guest):
    serve(api, ok(order(api, guest, HALF))["order_id"])
    ok(pay(api, guest, n=2))
    assert ok(pay(api, guest, n=2))["closed"] is True
    for call in (order(api, guest, HALF), pay(api, guest, n=2),
                 api.post("/api/spin", headers=guest), api.post("/api/call", headers=guest)):
        refused(call, "table_closed")
    assert ok(api.get("/api/bill", headers=guest))["closed"] is True
    assert ok(api.get("/api/me", headers=guest))["open"] is False
    assert ok(api.get("/api/tables", headers=PIN))[0] == {"id": 1, "label": "Table 1", "open": False}


# Revenue and reset

def test_revenue_adds_up(api, guest, monkeypatch):
    set_spin(monkeypatch, 10)
    ok(api.post("/api/spin", headers=guest))
    serve(api, ok(order(api, guest, FULL, qty=2))["order_id"])
    ok(pay(api, guest))
    open_table(api, 2)
    ravi = join(api, "Ravi", table=2)
    serve(api, ok(order(api, ravi, HALF))["order_id"])
    ok(pay(api, ravi, n=2))
    set_stock("Dal Makhani", 2)
    assert ok(api.get("/api/revenue", headers=PIN)) == {
        "received_paise": 61200 + 11000,
        "pending_paise": 11000,
        "discount_paise": 6800,
        "gst_paise": 0,
        "tables_served": 1,
        "average_paise": 61200,
        "by_dish": [{"name": "Paneer Tikka", "qty": 3, "amount_paise": 90000}],
        "low_stock": [{"name": "Dal Makhani", "stock": 2}],
        "loyalty": {"cards": 0, "stamps": 0, "rewards": 0},
    }


def test_reset_clears_visits_and_keeps_the_menu(api, guest):
    ok(order(api, guest, HALF))
    ok(api.post("/api/call", headers=guest))
    ok(api.post("/api/spin", headers=guest))
    ok(api.post("/api/reset-demo", headers=PIN))
    refused(api.get("/api/me", headers=guest), "bad_guest")
    assert len(ok(api.get("/api/menu"))["items"]) == 12
    kitchen = ok(api.get("/api/kitchen", headers=PIN))
    assert (kitchen["orders"], kitchen["calls"]) == ([], [])
    open_table(api)
    ok(api.post("/api/spin", headers=join(api)))
