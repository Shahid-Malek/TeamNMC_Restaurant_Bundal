import hashlib
import io
import json
import subprocess
import zipfile

import pytest

import loyalty
from test_app import PIN, api, dish, guest, join, ok, open_table, order, pay, refused, serve, set_spin  # noqa: F401


def start_card(api, who, card=None):
    return ok(api.post("/api/card", json={"card": card}, headers=who))


def visit(api, card=None, table=1, name="Asha"):
    """Open the table, eat, pay everything. Return the card."""
    open_table(api, table)
    who = join(api, name, table)
    card = start_card(api, who, card)
    serve(api, ok(order(api, who, name="Sweet Lassi"))["order_id"])
    ok(pay(api, who))
    return ok(api.get(f"/api/cards/{card['id']}"))


def give_stamps(card, count):
    from db import transaction
    with transaction() as con:
        for _ in range(count):
            session = con.execute("INSERT INTO sessions (table_id, closed_at) VALUES (6, CURRENT_TIMESTAMP)").lastrowid
            con.execute("INSERT INTO stamps (card_id, session_id) VALUES (?, ?)", (card["id"], session))


def test_each_paid_visit_gives_one_stamp(api):
    card = visit(api)
    assert (card["stamps"], card["needed"], card["full"]) == (1, 8, False)
    assert visit(api, card["id"])["stamps"] == 2


def test_two_shares_of_one_visit_are_one_stamp(api, guest):
    card = start_card(api, guest)
    serve(api, ok(order(api, guest, name="Sweet Lassi"))["order_id"])
    ok(pay(api, guest, 2)), ok(pay(api, guest, 2))
    assert ok(api.get(f"/api/cards/{card['id']}"))["stamps"] == 1


def test_a_card_started_after_paying_still_gets_the_stamp(api, guest):
    serve(api, ok(order(api, guest, name="Sweet Lassi"))["order_id"])
    ok(pay(api, guest))
    assert start_card(api, guest)["stamps"] == 1
    assert start_card(api, guest)["stamps"] == 1  # asking again gives the same card


def test_only_the_guest_who_paid_gets_a_stamp(api, guest):
    other = join(api, "Ravi")
    card = start_card(api, other)
    serve(api, ok(order(api, guest, name="Sweet Lassi"))["order_id"])
    ok(pay(api, guest))
    assert ok(api.get(f"/api/cards/{card['id']}"))["stamps"] == 0


def test_one_payment_cannot_stamp_two_cards(api, guest):
    serve(api, ok(order(api, guest, name="Sweet Lassi"))["order_id"])
    other = start_card(api, join(api, "Ravi"))
    first = start_card(api, guest)
    ok(pay(api, guest))
    assert start_card(api, guest, other["id"])["stamps"] == 0
    assert ok(api.get(f"/api/cards/{first['id']}"))["stamps"] == 1


def test_a_full_card_takes_the_reward_off_one_bill(api, guest):
    card = start_card(api, guest)
    refused(api.post("/api/card/reward", headers=guest), "card_not_full")
    give_stamps(card, 9)
    assert ok(api.get(f"/api/cards/{card['id']}"))["full"] is True
    ok(order(api, guest, name="Sweet Lassi"))
    after = ok(api.post("/api/card/reward", headers=guest))
    assert (after["stamps"], after["full"]) == (1, False)
    bill = ok(api.get("/api/bill", headers=guest))
    price = dish(api, "Sweet Lassi")["price_paise"]
    assert bill["discounts"] == [{"name": "Loyalty reward", "amount_paise": price * 20 // 100}]
    assert ok(api.get("/api/me", headers=guest))["reward_percent"] == 20
    refused(api.post("/api/card/reward", headers=guest), "reward_used")


def test_the_bigger_of_wheel_and_reward_counts(api, guest, monkeypatch):
    ok(api.patch("/api/settings", json={"loyalty_percent": 5}, headers=PIN))
    give_stamps(start_card(api, guest), 8)
    set_spin(monkeypatch, 10)
    ok(api.post("/api/spin", headers=guest))
    ok(api.post("/api/card/reward", headers=guest))
    ok(order(api, guest, name="Sweet Lassi"))
    assert [d["name"] for d in ok(api.get("/api/bill", headers=guest))["discounts"]] == ["Wheel discount"]


def test_a_reward_cannot_be_used_at_two_tables(api, guest):
    card = start_card(api, guest)
    give_stamps(card, 8)
    open_table(api, 2)
    second = join(api, "Asha", 2)
    start_card(api, second, card["id"])
    ok(api.post("/api/card/reward", headers=guest))
    refused(api.post("/api/card/reward", headers=second), "card_not_full")


def test_a_reward_cannot_change_a_bill_that_is_being_paid(api, guest):
    give_stamps(start_card(api, guest), 8)
    serve(api, ok(order(api, guest, name="Sweet Lassi"))["order_id"])
    ok(pay(api, guest, 2))
    refused(api.post("/api/card/reward", headers=guest), "bill_locked")


def test_unknown_cards_and_a_switched_off_programme(api, guest):
    refused(api.get("/api/cards/made-up"), "bad_card")
    refused(api.post("/api/card", json={"card": "made-up"}, headers=guest), "bad_card")
    refused(api.post("/api/card/reward", headers=guest), "bad_card")
    assert ok(api.get("/api/me", headers=guest))["loyalty_percent"] == 20
    ok(api.patch("/api/settings", json={"loyalty_on": False}, headers=PIN))
    assert ok(api.get("/api/me", headers=guest))["loyalty_percent"] is None
    refused(api.post("/api/card", json={}, headers=guest), "loyalty_off")
    refused(api.post("/api/card/reward", headers=guest), "loyalty_off")


def test_revenue_counts_cards_and_reset_removes_them(api):
    card = visit(api)
    assert ok(api.get("/api/revenue", headers=PIN))["loyalty"] == {"cards": 1, "stamps": 1, "rewards": 0}
    ok(api.post("/api/reset-demo", headers=PIN))
    refused(api.get(f"/api/cards/{card['id']}"), "bad_card")


# Apple Wallet

@pytest.fixture
def certificates(tmp_path, monkeypatch):
    """A made-up certificate in place of Apple's, to check everything except Apple's own trust."""
    subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=Test pass",
                    "-keyout", tmp_path / "key.pem", "-out", tmp_path / "pass.pem"], check=True, capture_output=True)
    (tmp_path / "wwdr.pem").write_bytes((tmp_path / "pass.pem").read_bytes())
    monkeypatch.setattr("config.PASS_CERTS", tmp_path)
    monkeypatch.setattr("config.PASS_TYPE_ID", "pass.test.dineflows")
    monkeypatch.setattr("config.APPLE_TEAM_ID", "TEAM123456")
    return tmp_path


def test_without_a_certificate_there_is_no_wallet_card(api, guest):
    card = start_card(api, guest)
    assert card["wallet"] is False
    refused(api.get(f"/api/cards/{card['id']}/wallet.pkpass"), "wallet_off")


def test_the_wallet_card_is_complete_and_signed(api, guest, certificates):
    ok(api.patch("/api/settings", json={"lat": 23.0, "lng": 72.5}, headers=PIN))
    card = start_card(api, guest)
    give_stamps(card, 3)
    response = api.get(f"/api/cards/{card['id']}/wallet.pkpass")
    assert response.headers["content-type"] == "application/vnd.apple.pkpass"
    files = zipfile.ZipFile(io.BytesIO(response.content))
    manifest = json.loads(files.read("manifest.json"))
    assert set(files.namelist()) == set(manifest) | {"manifest.json", "signature"}
    assert all(hashlib.sha1(files.read(name)).hexdigest() == digest for name, digest in manifest.items())
    assert {"icon.png", "icon@2x.png", "logo@2x.png", "strip@2x.png", "strip@3x.png"} <= set(manifest)
    drawn = (loyalty.PICTURES / "strip-3@3x.png").read_bytes()
    assert files.read("strip@3x.png") == drawn
    made = json.loads(files.read("pass.json"))
    assert (made["passTypeIdentifier"], made["teamIdentifier"]) == ("pass.test.dineflows", "TEAM123456")
    assert made["storeCard"]["headerFields"][0]["value"] == "3 of 8"
    assert made["barcodes"][0]["message"].endswith(f"/card/#{card['id']}")
    assert card["id"] not in made["serialNumber"]
    assert made["locations"] == [{"latitude": 23.0, "longitude": 72.5}]
    files.extractall(certificates / "out")
    subprocess.run(["openssl", "smime", "-verify", "-inform", "DER", "-in", certificates / "out/signature", "-content",
                    certificates / "out/manifest.json", "-CAfile", certificates / "pass.pem", "-purpose", "any"], check=True, capture_output=True)
