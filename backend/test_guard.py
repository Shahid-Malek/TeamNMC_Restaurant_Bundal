"""Security, rate limits, and two things happening at once."""
from concurrent.futures import ThreadPoolExecutor

import pytest

import guard
from test_app import PIN, api, dish, guest, join, ok, open_table, order, pay, refused, serve, set_stock  # noqa: F401

ATTACKS = ["' OR 1=1 --", "\"; DROP TABLE orders; --", "<script>alert(1)</script>", "../../.env", "\x00", "%s%n"]


def together(*tasks):
    with ThreadPoolExecutor(len(tasks)) as pool:
        return [f.result() for f in [pool.submit(task) for task in tasks]]


# Staff PIN

def test_every_staff_route_needs_the_pin(api):
    """A new route without the PIN has to be added here on purpose."""
    public = {("GET", "/api/tables/{table_id}/public"), ("GET", "/api/menu"), ("POST", "/api/tables/{table_id}/join"),
              ("GET", "/api/me"), ("POST", "/api/orders"), ("POST", "/api/call"), ("POST", "/api/spin"), ("POST", "/api/suggest"),
              ("GET", "/api/bill"), ("POST", "/api/pay"), ("GET", "/api/tables/{table_id}/qr.png"),
              ("POST", "/api/card"), ("POST", "/api/card/reward"), ("GET", "/api/cards/{card_id}"),
              ("GET", "/api/cards/{card_id}/qr.png"), ("GET", "/api/cards/{card_id}/wallet.pkpass"),
              ("POST", "/api/split"), ("GET", "/api/pictures/{picture_id}"), ("GET", "/api/pictures/{picture_id}/{side}.webp")}
    from app import app, staff_only
    routes = {(method, route.path): route for route in app.routes if route.path.startswith("/api/") for method in route.methods}
    open_routes = {key for key, route in routes.items()
                   if staff_only not in [d.call for d in route.dependant.dependencies]}
    assert open_routes == public


def test_guessing_the_pin_is_stopped(api):
    for guess in range(guard.WRONG_PINS):
        refused(api.get("/api/kitchen", headers={"X-Pin": str(guess)}), "bad_pin")
    refused(api.get("/api/kitchen", headers={"X-Pin": "one more"}), "pin_locked")
    refused(api.get("/api/kitchen", headers=PIN), "pin_locked")  # or the guesser would learn the right one


def test_a_guesser_cannot_lock_out_a_device_that_has_logged_in(api):
    ok(api.get("/api/kitchen", headers=PIN))
    cookies = dict(api.cookies)
    api.cookies.clear()
    for guess in range(guard.WRONG_PINS + 1):
        api.get("/api/kitchen", headers={"X-Pin": str(guess)})
    api.cookies.update(cookies)
    ok(api.get("/api/kitchen", headers=PIN))
    refused(api.get("/api/kitchen", headers={"X-Pin": "wrong"}), "bad_pin")  # the cookie alone opens nothing


def test_a_made_up_device_cookie_is_ignored(api):
    api.cookies.set("rb_staff", "made-up")
    for guess in range(guard.WRONG_PINS):
        api.get("/api/kitchen", headers={"X-Pin": str(guess)})
    refused(api.get("/api/kitchen", headers=PIN), "pin_locked")


# Floods and huge requests

def test_too_many_changes_from_one_address_are_refused(api, monkeypatch):
    monkeypatch.setattr(guard, "WRITES", 5)
    open_table(api)
    api.cookies.clear()  # a guest, not the staff device that opened the table
    codes = [api.post("/api/tables/1/join", json={"device_id": f"phone-{n}"}).status_code for n in range(7)]
    assert codes[0] == 200 and codes[-1] == 429
    answer = api.post("/api/tables/1/join", json={"device_id": "late"})
    refused(answer, "too_many_requests")
    assert int(answer.headers["retry-after"]) <= 60


def test_staff_can_work_during_a_flood(api, monkeypatch):
    monkeypatch.setattr(guard, "WRITES", 3)
    for table in range(1, 7):
        open_table(api, table)


def test_reading_too_much_is_refused(api, monkeypatch):
    monkeypatch.setattr(guard, "REQUESTS", 5)
    assert [api.get("/api/menu").status_code for _ in range(6)] == [200] * 5 + [429]


def test_a_huge_request_is_refused(api, guest):
    refused(api.post("/api/orders", content=b" " * (guard.MAX_BODY + 1), headers=guest), "too_big")
    chunks = (b" " * 1_000_000 for _ in range(6))  # a stream that does not say how long it is
    assert api.post("/api/orders", content=chunks, headers=guest | {"Content-Type": "application/json"}).status_code in (400, 413)


def test_one_visit_has_a_limited_number_of_guests(api, guest, monkeypatch):
    monkeypatch.setattr("app.MAX_GUESTS", 2)
    join(api, "Ravi")
    refused(api.post("/api/tables/1/join", json={"device_id": "third"}), "table_full")
    join(api, "Ravi")  # somebody who is already there can come back


# Headers and private things

@pytest.mark.parametrize("path", ["/api/menu", "/api/nothing", "/games/wheel.html"])
def test_answers_carry_security_headers(api, path):
    headers = api.get(path).headers
    assert headers["x-content-type-options"] == "nosniff"
    assert "frame-ancestors 'self'" in headers["content-security-policy"]
    assert headers["referrer-policy"] == "same-origin"


def test_private_answers_are_not_stored(api, guest):
    assert api.get("/api/me", headers=guest).headers["cache-control"] == "no-store"


@pytest.mark.parametrize("path", ["/docs", "/redoc", "/openapi.json", "/.env", "/..%2f..%2f.env", "/..%2fbackend%2fdata.db",
                                  "/%2e%2e/%2e%2e/backend/data.db", "/data.db"])
def test_private_files_cannot_be_opened(api, path):
    assert api.get(path).status_code == 404


def test_one_guest_cannot_see_another_table(api, guest):
    ok(order(api, guest, name="Dal Makhani"))
    open_table(api, 2)
    other = join(api, "Ravi", table=2)
    assert ok(api.get("/api/me", headers=other))["orders"] == []
    assert ok(api.get("/api/bill", headers=other))["items"] == []


@pytest.mark.parametrize("attack", ATTACKS)
def test_strange_text_is_only_text(api, attack):
    open_table(api)
    who = {"X-Guest": ok(api.post("/api/tables/1/join", json={"device_id": attack, "name": attack}))["guest_id"]}
    ok(order(api, who, {"group": "Size", "choice": "Full"}, note=attack))
    refused(order(api, who, {"group": attack, "choice": attack}), "bad_choice")
    refused(api.get("/api/me", headers={"X-Guest": attack.replace("\x00", "")}), "bad_guest")
    shown = ok(api.get("/api/kitchen", headers=PIN))["orders"][0]
    assert (shown["by"], shown["items"][0]["note"]) == (attack.strip(), attack.strip())


@pytest.mark.parametrize("body", [b"", b"null", b"[]", b"{", b"[" * 100_000, b'{"device_id": "\\ud800"}', b"\xff\xfe",
                                  b'{"device_id": "a", "lat": NaN, "lng": Infinity, "accuracy": 1e999}'])
def test_broken_requests_never_crash_the_server(api, body):
    open_table(api)
    response = api.post("/api/tables/1/join", content=body, headers={"Content-Type": "application/json"})
    assert 400 <= response.status_code < 500, response.text


# Two things at once

def test_the_same_order_sent_twice_is_cooked_once(api, guest):
    line = {"menu_item_id": dish(api, "Dal Makhani")["id"], "qty": 2}
    body = {"items": [line], "key": "cart-1"}
    before = dish(api, "Dal Makhani")["stock"]
    first, second = together(*[lambda: ok(api.post("/api/orders", json=body, headers=guest))] * 2)
    assert first == second
    assert dish(api, "Dal Makhani")["stock"] == before - 2
    ok(api.post("/api/orders", json=body | {"key": "cart-2"}, headers=guest))
    assert len(ok(api.get("/api/me", headers=guest))["orders"]) == 2


def test_an_order_key_belongs_to_one_guest(api, guest):
    other = join(api, "Ravi")
    body = {"items": [{"menu_item_id": dish(api, "Dal Makhani")["id"], "qty": 1}], "key": "same"}
    ids = {ok(api.post("/api/orders", json=body, headers=who))["order_id"] for who in (guest, other)}
    assert len(ids) == 2


def test_two_phones_cannot_pay_the_same_share(api, guest):
    other = join(api, "Ravi")
    serve(api, ok(order(api, guest, name="Dal Makhani"))["order_id"])
    share = {"n": 3, "method": "cash", "share_no": 1}
    answers = together(*[lambda who=who: api.post("/api/pay", json=share, headers=who) for who in (guest, other)])
    assert sorted(a.status_code for a in answers) == [200, 409]
    refused(next(a for a in answers if a.status_code == 409), "share_paid")
    assert [s["paid"] for s in ok(api.get("/api/bill", headers=guest))["shares"]] == [True, False, False]


def test_an_order_cannot_slip_in_while_the_bill_is_paid(api, guest):
    serve(api, ok(order(api, guest, name="Dal Makhani"))["order_id"])
    paid, late = together(lambda: pay(api, guest), lambda: order(api, guest, name="Dal Makhani"))
    assert sorted((paid.status_code, late.status_code)) == [200, 409]  # whichever came first wins


def test_two_kitchen_tablets_cannot_both_act_on_an_order(api, guest):
    before = dish(api, "Dal Makhani")["stock"]
    order_id = ok(order(api, guest, name="Dal Makhani"))["order_id"]
    cancel = lambda: api.post(f"/api/orders/{order_id}/cancel", json={"reason": "Sold out"}, headers=PIN)
    answers = together(cancel, cancel)
    assert sorted(a.status_code for a in answers) == [200, 409]
    assert dish(api, "Dal Makhani")["stock"] == before  # given back once, not twice


def test_a_table_opened_twice_has_one_visit(api):
    together(*[lambda: open_table(api)] * 4)
    assert len(ok(api.get("/api/visits", headers=PIN))) == 1


def test_the_second_of_two_layout_edits_is_refused(api):
    plan = ok(api.get("/api/floor", headers=PIN))
    saved = ok(api.put("/api/floor", json=plan | {"style": "tiles"}, headers=PIN))
    refused(api.put("/api/floor", json=plan | {"style": "checks"}, headers=PIN), "floor_changed")
    assert ok(api.get("/api/floor", headers=PIN))["style"] == "tiles"
    ok(api.put("/api/floor", json=saved | {"style": "checks"}, headers=PIN))


# Kitchen alerts

def test_the_kitchen_knows_the_owners_time_limit(api):
    assert ok(api.get("/api/kitchen", headers=PIN))["turnaround_min"] == 20
    ok(api.patch("/api/settings", json={"turnaround_min": 35}, headers=PIN))
    kitchen = ok(api.get("/api/kitchen", headers=PIN))
    assert kitchen["turnaround_min"] == 35
    assert kitchen["now"].endswith("Z")
    refused(api.patch("/api/settings", json={"turnaround_min": 0}, headers=PIN), "bad_request")


def test_rejected_orders_do_not_use_up_the_limit(api, guest):
    ok(api.patch("/api/settings", json={"max_orders": 1}, headers=PIN))
    order_id = ok(order(api, guest, name="Dal Makhani"))["order_id"]
    refused(order(api, guest, name="Dal Makhani"), "too_fast")
    ok(api.post(f"/api/orders/{order_id}/cancel", json={"reason": "Sold out"}, headers=PIN))
    ok(order(api, guest, name="Dal Makhani"))
