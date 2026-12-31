"""Menu scan, publishing, dish changes and restaurant details. No test ever calls a real AI service."""
import io
import json
import threading
from concurrent.futures import ThreadPoolExecutor
from urllib.error import URLError

import pytest

from test_app import FULL, HALF, HERE, PIN, api, dish, guest, join, ok, open_table, order, pay, refused, serve  # noqa: F401

JPG = b"\xff\xd8\xff photo"
SPICE = {"group": "Spice", "required": False, "multi": False, "choices": [{"name": "Hot", "extra_paise": 0}]}
READ = {"name": "Dal Tadka", "description": "", "category": "Mains", "price_paise": 19000, "is_veg": True,
        "image": "dal", "sizes": []}


class FakeAI:
    """Stands in for the internet. `replies` maps a service to its dishes, its raw text or an exception."""

    def __init__(self):
        self.calls, self.replies, self.finish = [], {"groq": [READ], "google": [READ]}, "stop"

    def urlopen(self, request, timeout):
        service = "groq" if "groq" in request.full_url else "google"
        self.calls.append(service)
        reply = self.replies[service]
        if isinstance(reply, Exception):
            raise reply
        text = reply if isinstance(reply, str) else json.dumps({"items": reply})
        return io.BytesIO(json.dumps(
            {"choices": [{"message": {"content": text}, "finish_reason": self.finish}]}).encode())


@pytest.fixture(autouse=True)
def ai(monkeypatch):
    fake = FakeAI()
    monkeypatch.setattr("urllib.request.urlopen", fake.urlopen)
    monkeypatch.setattr("config.GROQ_API_KEY", "test", raising=False)
    monkeypatch.setattr("config.GEMINI_API_KEY", "test", raising=False)
    return fake


def scan(api, photo=JPG, headers=PIN):
    return api.post("/api/menu/scan", content=photo, headers=headers)


def scanned(api, ai, **changes):
    """The draft of one dish that the AI read as READ plus these changes."""
    ai.replies["groq"] = [READ | changes]
    return ok(scan(api))["items"][0]


def new_dish(**changes):
    return {"name": "Dal Tadka", "category": "Mains", "price_paise": 19000} | changes


def publish(api, *dishes):
    return api.post("/api/menu/publish", json={"items": list(dishes)}, headers=PIN)


def size(half, full):
    return {"group": "Size", "required": True, "multi": False,
            "choices": [{"name": "Half", "extra_paise": half}, {"name": "Full", "extra_paise": full}]}


# Reading a photo

def test_scan_returns_a_draft_and_saves_nothing(api, ai):
    assert ok(scan(api)) == {"items": [{"name": "Dal Tadka", "description": "", "category": "Mains",
                                       "price_paise": 19000, "is_veg": True, "image": "dal", "stock": 20,
                                       "options": [], "recommended": False, "special": False,
                                       "special_paise": None}], "offers": []}
    assert ai.calls == ["groq"]
    assert len(ok(api.get("/api/menu"))["items"]) == 12


@pytest.mark.parametrize("half, full, price, extras", [
    (18000, 32000, 18000, (0, 14000)),
    (18000, None, 18000, (0, None)),
    (None, 32000, 32000, (None, 0)),
    (None, None, None, (None, None)),
])
def test_printed_sizes_become_options(api, ai, half, full, price, extras):
    sizes = [{"name": "Half", "price_paise": half}, {"name": "Full", "price_paise": full}]
    draft = scanned(api, ai, price_paise=None, sizes=sizes)
    assert (draft["price_paise"], draft["options"]) == (price, [size(*extras)])


@pytest.mark.parametrize("price", [None, 0, -5, "120", 120.5, True, 10 ** 12])
def test_a_price_that_cannot_be_right_stays_empty(api, ai, price):
    assert scanned(api, ai, price_paise=price)["price_paise"] is None


def test_strange_answers_are_cleaned(api, ai):
    draft = scanned(api, ai, name=" x" * 200, description=None, category="", is_veg="yes", image="../secret", sizes="big")
    assert len(draft["name"]) <= 80
    assert (draft["description"], draft["category"], draft["is_veg"], draft["image"], draft["options"]) == \
        ("", "Menu", None, "default", [])


def test_text_around_the_json_is_ignored(api, ai):
    ai.replies["groq"] = "Here it is:\n```json\n" + json.dumps({"items": [READ, "junk", {"name": ""}]}) + "\n```"
    assert [item["name"] for item in ok(scan(api))["items"]] == ["Dal Tadka"]


# Spending limits

@pytest.mark.parametrize("failure", [URLError("down"), TimeoutError(), "not json", '{"items": 5}'])
def test_the_backup_is_asked_once_when_groq_fails(api, ai, failure):
    ai.replies["groq"] = failure
    assert len(ok(scan(api))["items"]) == 1
    assert ai.calls == ["groq", "google"]


def test_no_more_tries_when_both_fail(api, ai):
    ai.replies = {"groq": URLError("down"), "google": URLError("down")}
    refused(scan(api), "scan_failed")
    assert ai.calls == ["groq", "google"]


def test_a_photo_without_dishes_is_not_sent_to_the_backup(api, ai):
    ai.replies["groq"] = []
    refused(scan(api), "no_dishes")
    assert ai.calls == ["groq"]


def test_a_cut_off_answer_is_not_sent_to_the_backup(api, ai):
    ai.finish = "length"
    refused(scan(api), "menu_too_long")
    assert ai.calls == ["groq"]


def test_only_10_scans_in_24_hours_even_after_a_reset(api, ai):
    for _ in range(10):
        ok(scan(api))
    ok(api.post("/api/reset-demo", headers=PIN))
    refused(scan(api), "scan_limit")
    assert len(ai.calls) == 10


def test_only_one_scan_at_a_time(api, ai, monkeypatch):
    started, finish = threading.Event(), threading.Event()

    def slow(request, timeout):
        started.set()
        finish.wait(5)
        return ai.urlopen(request, timeout)

    monkeypatch.setattr("urllib.request.urlopen", slow)
    with ThreadPoolExecutor() as pool:
        first = pool.submit(scan, api)
        assert started.wait(5)
        refused(scan(api), "scan_busy")
        finish.set()
        ok(first.result())
    ok(scan(api))


def test_bad_uploads_never_reach_the_ai(api, ai):
    refused(scan(api, headers={}), "bad_pin")
    refused(scan(api, b"<svg>"), "bad_photo")
    refused(scan(api, JPG + b"0" * 3_000_000), "photo_too_big")
    assert ai.calls == []


def test_without_keys_the_owner_is_told(api, ai, monkeypatch):
    monkeypatch.setattr("config.GROQ_API_KEY", "")
    ok(scan(api))
    monkeypatch.setattr("config.GEMINI_API_KEY", "")
    refused(scan(api), "no_ai_key")
    assert ai.calls == ["google"]


# Publishing

def test_publish_replaces_the_menu_and_keeps_old_bills(api, guest):
    order_id = ok(order(api, guest, HALF))["order_id"]
    old_id = dish(api)["id"]
    assert ok(publish(api, new_dish(), new_dish(name="Biryani", options=[size(0, 9000)]))) == {"count": 2}
    assert [d["name"] for d in ok(api.get("/api/menu"))["items"]] == ["Dal Tadka", "Biryani"]
    line = {"menu_item_id": old_id, "qty": 1, "choices": [HALF]}
    refused(api.post("/api/orders", json={"items": [line]}, headers=guest), "out_of_stock")
    ok(order(api, guest, FULL, name="Biryani"))
    serve(api, order_id)
    assert ok(api.get("/api/bill", headers=guest))["subtotal_paise"] == 22000 + 28000


@pytest.mark.parametrize("bad", [
    new_dish(name="Rogan Josh", price_paise=None), new_dish(name="Rogan Josh", options=[size(0, None)]),
], ids=["dish price", "size price"])
def test_a_missing_price_blocks_publishing(api, bad):
    response = publish(api, new_dish(), bad)
    refused(response, "price_missing")
    assert "Rogan Josh" in response.json()["error"]
    assert len(ok(api.get("/api/menu"))["items"]) == 12


@pytest.mark.parametrize("bad", [
    {"price_paise": 0}, {"price_paise": -1}, {"name": " "}, {"category": ""}, {"image": "../x"}, {"stock": -1},
    {"options": [SPICE, SPICE]}, {"options": [SPICE | {"choices": []}]}, {"options": [SPICE | {"group": ""}]},
    {"options": [SPICE | {"choices": SPICE["choices"] * 2}]}, {"options": [size(0, -100)]},
], ids=str)
def test_bad_dishes_are_not_published(api, bad):
    refused(publish(api, new_dish(**bad)), "bad_request")
    assert len(ok(api.get("/api/menu"))["items"]) == 12


def test_an_empty_menu_is_not_published(api):
    refused(publish(api), "bad_request")
    refused(api.post("/api/menu/publish", json={"items": [new_dish()]}), "bad_pin")


# Changing one dish

def change(api, dish_id, **body):
    return api.patch(f"/api/menu/{dish_id}", json=body, headers=PIN)


def test_only_the_sent_fields_change(api):
    before = dish(api)
    after = ok(change(api, before["id"], price_paise=25000))
    assert after == before | {"price_paise": 25000, "active": True}
    assert ok(change(api, before["id"], stock=0, options=[SPICE])) == after | {"stock": 0, "options": [SPICE]}
    assert dish(api)["stock"] == 0


def test_a_dish_can_be_taken_off_and_put_back(api, guest):
    paneer = dish(api)["id"]
    ok(change(api, paneer, active=False))
    assert paneer not in [d["id"] for d in ok(api.get("/api/menu"))["items"]]
    every = {d["id"]: d["active"] for d in ok(api.get("/api/menu/all", headers=PIN))["items"]}
    assert (len(every), every[paneer]) == (12, False)
    ok(change(api, paneer, active=True))
    ok(order(api, guest, HALF))


def test_dishes_off_the_menu_can_be_removed_for_good(api, guest):
    paneer, salad = (d["id"] for d in ok(api.get("/api/menu"))["items"][:2])
    ok(order(api, guest, HALF))
    bill = ok(api.get("/api/bill", headers=guest))
    ok(change(api, paneer, active=False))
    ok(change(api, salad, active=False))
    refused(api.delete("/api/menu/off"), "bad_pin")
    assert ok(api.delete("/api/menu/off", headers=PIN)) == {"count": 2}
    every = ok(api.get("/api/menu/all", headers=PIN))["items"]
    assert len(every) == 10 and all(d["active"] for d in every)
    assert ok(api.get("/api/menu"))["items"] == [{k: v for k, v in d.items() if k != "active"} for d in every]
    assert ok(api.get("/api/bill", headers=guest)) == bill  # what was ordered stays on the bill
    refused(change(api, paneer, active=True), "not_found")  # from a window that still shows the old list
    assert ok(api.delete("/api/menu/off", headers=PIN)) == {"count": 0}


def test_bad_dish_changes_are_refused(api):
    paneer = dish(api)["id"]
    for bad in ({"price_paise": 0}, {"price_paise": None}, {"stock": -1}, {"stock": None}, {"options": None},
                {"options": [SPICE, SPICE]}, {"active": None}):
        refused(change(api, paneer, **bad), "bad_request")
    refused(change(api, paneer, options=[size(0, None)]), "price_missing")
    refused(change(api, 999, stock=1), "not_found")
    refused(api.patch(f"/api/menu/{paneer}", json={"stock": 1}), "bad_pin")
    refused(api.get("/api/menu/all"), "bad_pin")


# Restaurant details

def test_owner_changes_name_wifi_and_review_link(api, guest):
    details = {"name": "Spice Court", "wifi_name": "Court", "wifi_password": "", "review_url": "https://g.page/r/x"}
    assert ok(api.patch("/api/settings", json=details, headers=PIN)).items() >= details.items()
    public = ok(api.get("/api/tables/1/public"))
    assert (public["restaurant"], public["wifi"]) == ("Spice Court", {"name": "Court", "password": ""})
    assert ok(api.get("/api/me", headers=guest))["review_url"] == "https://g.page/r/x"
    ok(api.patch("/api/settings", json={"wifi_name": "", "review_url": ""}, headers=PIN))
    assert ok(api.get("/api/tables/1/public"))["wifi"] is None


@pytest.mark.parametrize("bad", [{"name": ""}, {"name": None}, {"review_url": "javascript:alert(1)"},
                                 {"review_url": "http://x.com"}, {"wifi_name": "x" * 33}], ids=str)
def test_bad_details_are_refused(api, bad):
    refused(api.patch("/api/settings", json=bad, headers=PIN), "bad_request")


def test_an_older_database_gets_the_new_table(api):
    import db
    with db.transaction() as con:
        con.execute("DROP TABLE scans")
        con.execute("UPDATE settings SET name = 'Kept'")
    db.init()
    ok(scan(api))
    assert ok(api.get("/api/menu"))["restaurant"] == "Kept"
