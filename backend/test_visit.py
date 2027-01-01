"""Tables that open by themselves, splitting on several phones, going back a step, categories, photos and the owner's card."""
import io

import pytest
from PIL import Image

from test_app import HALF, PIN, api, dish, guest, join, ok, open_table, order, pay, refused, serve  # noqa: F401
from test_loyalty import certificates, give_stamps, start_card  # noqa: F401

JPG = b"\xff\xd8\xff\xe0 a photo"


def staff(api, method, path, **body):
    return api.request(method, path, json=body or None, headers=PIN)


def paid_table(api, guest):
    serve(api, ok(order(api, guest, HALF))["order_id"])
    ok(pay(api, guest))


def two_minutes_later():
    from db import transaction
    with transaction() as con:
        con.execute("UPDATE tables SET reopen_at = datetime(reopen_at, '-2 minutes')")


def public(api, table=1):
    return ok(api.get(f"/api/tables/{table}/public"))


# A paid table opens again

def test_a_paid_table_opens_by_itself_after_two_minutes(api, guest):
    paid_table(api, guest)
    now = public(api)
    assert (now["open"], now["wifi"]) == (False, None)
    assert 110 <= now["opens_in"] <= 120
    refused(api.post("/api/tables/1/join", json={"device_id": "next"}), "table_closed")
    two_minutes_later()
    assert (public(api)["open"], public(api)["opens_in"]) == (True, None)
    ok(order(api, join(api, "Next"), HALF))
    refused(order(api, guest, HALF), "table_closed")  # the paid visit stays closed
    assert public(api, 2)["opens_in"] is None  # nobody has opened this one yet


def test_staff_can_open_it_sooner_or_keep_it_closed(api, guest):
    paid_table(api, guest)
    open_table(api)
    two_minutes_later()
    assert len(ok(staff(api, "GET", "/api/visits"))) == 1
    ok(staff(api, "POST", "/api/tables/1/close"))
    assert (public(api)["open"], public(api)["opens_in"]) == (False, None)


def test_staff_can_only_close_a_table_without_orders(api, guest):
    refused(api.post("/api/tables/1/close"), "bad_pin")
    made = ok(order(api, guest, HALF))
    refused(staff(api, "POST", "/api/tables/1/close"), "table_busy")
    ok(staff(api, "POST", f"/api/orders/{made['order_id']}/cancel", reason="Sorry"))
    ok(staff(api, "POST", "/api/tables/1/close"))
    revenue = ok(staff(api, "GET", "/api/revenue"))
    assert (revenue["tables_served"], revenue["average_paise"]) == (0, 0)


# Everybody pays on their own phone

def test_every_phone_sees_the_same_split_and_pays_its_own_share(api, guest):
    others = [join(api, "Ravi"), join(api, "Mira")]
    serve(api, ok(order(api, guest, HALF))["order_id"])
    ok(api.post("/api/split", json={"n": 3}, headers=guest))
    phones = [ok(api.get("/api/me", headers=who)) for who in (guest, *others)]
    assert [(me["people"], me["number"], me["paid"]) for me in phones] == [(3, 1, []), (3, 2, []), (3, 3, [])]
    refused(pay(api, others[0], n=2), "bill_changed")
    for who, share in ((others[1], 3), (guest, 1), (others[0], 2)):  # in any order
        body = {"n": 3, "method": "cash", "share_no": share}
        ok(api.post("/api/pay", json=body, headers=who))
        assert ok(api.get("/api/me", headers=who))["paid"] == [share]
        if share == 3:
            refused(api.post("/api/pay", json=body, headers=guest), "share_paid")
            refused(api.post("/api/split", json={"n": 2}, headers=guest), "bill_locked")
    assert public(api)["open"] is False


def test_the_payment_code_differs_from_the_menu_code(api):
    codes = [api.get(f"/api/tables/1/qr.png{query}").content for query in ("", "?pay=1")]
    assert codes[0] != codes[1]


# Limits and wrong taps

def test_a_table_can_order_only_so_many_portions_in_10_minutes(api, guest):
    ok(staff(api, "PATCH", "/api/settings", max_table_portions=5))
    first = ok(order(api, guest, HALF, qty=3))
    refused(order(api, join(api, "Ravi"), HALF, qty=3), "too_fast")  # the whole table counts together
    ok(order(api, guest, HALF, qty=2))
    refused(order(api, guest, HALF), "too_fast")
    ok(staff(api, "POST", f"/api/orders/{first['order_id']}/cancel", reason="Sorry"))
    ok(order(api, guest, HALF, qty=3))


def test_a_wrong_tap_can_be_undone_until_somebody_pays(api, guest):
    number = ok(order(api, guest, HALF))["order_id"]
    back = lambda: staff(api, "POST", f"/api/orders/{number}/back")  # noqa: E731
    refused(back(), "bad_status")
    serve(api, number)
    for status in ("ready", "cooking", "new"):
        ok(back())
        assert ok(staff(api, "GET", "/api/kitchen"))["orders"][0]["status"] == status
    serve(api, number)
    ok(pay(api, guest, n=2))
    refused(back(), "bad_status")


# Categories, dishes and photos

def upload(api, photo=JPG):
    return api.post("/api/pictures", content=photo, headers=PIN)


def test_the_owner_adds_a_category_with_a_photo_and_a_dish_in_it(api):
    image = ok(upload(api))["image"]
    answer = api.get(f"/api/pictures/{image[2:]}")
    assert (answer.content, answer.headers["content-type"]) == (JPG, "image/jpeg")
    assert "immutable" in answer.headers["cache-control"]
    assert ok(staff(api, "POST", "/api/categories", name="Mocktails", image=image))[-1]["name"] == "Mocktails"
    refused(staff(api, "POST", "/api/categories", name="mocktails"), "same_name")
    made = ok(staff(api, "POST", "/api/menu", name="Blue Lagoon", category="MOCKTAILS", price_paise=18000, image=image))
    assert (made["category"], made["image"], made["active"]) == ("Mocktails", image, True)
    assert dish(api, "Blue Lagoon")["id"] == made["id"]
    assert len(ok(api.get("/api/menu"))["items"]) == 13


def test_a_renamed_category_takes_its_dishes_and_offers_along(api):
    ok(staff(api, "POST", "/api/offers", title="Deal", percent=10, category="starters"))
    starters = ok(api.get("/api/menu"))["categories"][0]
    refused(staff(api, "DELETE", f"/api/categories/{starters['id']}"), "category_used")
    refused(staff(api, "PUT", f"/api/categories/{starters['id']}", name="mains"), "same_name")
    ok(staff(api, "PUT", f"/api/categories/{starters['id']}", name="Small Plates"))
    menu = ok(api.get("/api/menu"))
    assert (menu["categories"][0]["name"], dish(api)["category"], menu["offers"][0]["category"]) == ("Small Plates",) * 3


def test_an_empty_category_can_be_deleted(api):
    made = ok(staff(api, "POST", "/api/categories", name="Soups"))[-1]
    assert "Soups" not in [c["name"] for c in ok(staff(api, "DELETE", f"/api/categories/{made['id']}"))]


def test_a_dish_can_get_another_name_photo_and_category(api):
    image = ok(upload(api))["image"]
    changes = {"name": "Paneer Tikka Royal", "description": "New", "category": "Grill", "image": image, "is_veg": None}
    assert ok(staff(api, "PATCH", f"/api/menu/{dish(api)['id']}", **changes)).items() >= changes.items()
    assert ok(api.get("/api/menu"))["categories"][-1]["name"] == "Grill"


@pytest.mark.parametrize("image", ["u-" + "x" * 22, "u-../../data.db", "https://example.com/a.jpg", "/etc/passwd"])
def test_a_photo_that_was_not_uploaded_is_refused(api, image):
    for answer in (staff(api, "PATCH", f"/api/menu/{dish(api)['id']}", image=image), staff(api, "POST", "/api/categories", name="X", image=image)):
        assert answer.status_code == 422


def test_guests_get_a_small_copy_of_a_photo(api):
    big = io.BytesIO()
    Image.effect_noise((1000, 750), 60).convert("RGB").save(big, "JPEG")
    url = f"/api/pictures/{ok(upload(api, big.getvalue()))['image'][2:]}"
    for side in (400, 800):
        answer = api.get(f"{url}/{side}.webp")
        assert (answer.headers["content-type"], Image.open(io.BytesIO(answer.content)).size) == ("image/webp", (side, side * 3 // 4))
        assert "immutable" in answer.headers["cache-control"]
    assert api.get(f"{url}/5000.webp").status_code == 422  # only the two sizes, so that nobody can fill the memory


def test_a_missing_photo_is_not_remembered(api):
    for url in ("/api/pictures/made-up", "/api/pictures/made-up/400.webp"):
        answer = api.get(url)
        refused(answer, "not_found")
        assert answer.headers["cache-control"] == "no-store"


def test_only_staff_upload_and_only_photos(api):
    refused(api.post("/api/pictures", content=JPG), "bad_pin")
    refused(upload(api, b"<svg onload=alert(1)>"), "bad_photo")
    refused(api.get("/api/pictures/made-up"), "not_found")


# The owner's own loyalty card

LOOK = {"loyalty_needed": 4, "loyalty_title": "Chai club", "loyalty_ground": "#f5e6c8", "loyalty_foil": "#8b1e3f", "loyalty_shape": "cup"}


def test_the_owner_designs_the_card_and_guests_see_it(api, guest):
    ok(staff(api, "PATCH", "/api/settings", **LOOK))
    look = {"needed": 4, "title": "Chai club", "ground": "#f5e6c8", "foil": "#8b1e3f", "shape": "cup"}
    assert ok(api.get("/api/me", headers=guest))["loyalty"] == look
    assert start_card(api, guest).items() >= look.items()


@pytest.mark.parametrize("bad", [{"loyalty_needed": 7}, {"loyalty_ground": "red;}"}, {"loyalty_shape": "skull"}, {"loyalty_title": ""}], ids=str)
def test_strange_cards_are_refused(api, bad):
    refused(staff(api, "PATCH", "/api/settings", **bad), "bad_request")


def test_changing_the_number_of_stamps_keeps_what_was_already_used(api, guest):
    card = start_card(api, guest)
    give_stamps(card, 9)
    ok(api.post("/api/card/reward", headers=guest))  # took 8
    ok(staff(api, "PATCH", "/api/settings", loyalty_needed=4))
    assert ok(api.get(f"/api/cards/{card['id']}"))["stamps"] == 1


def test_a_card_in_the_owners_colours_has_no_ready_made_picture(api, guest, certificates):  # noqa: F811
    import io
    import json
    import zipfile
    ok(staff(api, "PATCH", "/api/settings", **LOOK))
    files = zipfile.ZipFile(io.BytesIO(api.get(f"/api/cards/{start_card(api, guest)['id']}/wallet.pkpass").content))
    assert not [name for name in files.namelist() if name.startswith("strip")]
    made = json.loads(files.read("pass.json"))
    assert (made["backgroundColor"], made["foregroundColor"]) == ("rgb(245, 230, 200)", "rgb(28, 25, 23)")
