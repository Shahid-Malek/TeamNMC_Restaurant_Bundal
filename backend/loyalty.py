"""The loyalty card: one stamp for each paid visit, a full card takes a percent off one bill. Also the Apple Wallet file."""
import hashlib
import io
import json
import secrets
import subprocess
import zipfile
from pathlib import Path

import config
from rules import ApiError

# The look that the Wallet pictures are drawn in, for 0 to 8 stamps. The owner's own look gets a Wallet card without them.
DRAWN = {"needed": 8, "ground": "#134e4a", "foil": "#fb923c", "shape": "star"}
PICTURES = Path(__file__).with_name("pass_pictures")  # made by web/draw-pass.mjs


def find_card(con, card_id):
    card = con.execute("SELECT * FROM cards WHERE id = ?", (card_id,)).fetchone()
    if not card:
        raise ApiError(404, "bad_card", "This loyalty card does not exist")
    return card


def balance(con, card_id):
    """Stamps left on the card. Every reward has taken as many as were needed on that day."""
    return con.execute("SELECT (SELECT COUNT(*) FROM stamps WHERE card_id = ?1)"
                       " - (SELECT COALESCE(SUM(stamps), 0) FROM rewards WHERE card_id = ?1)", (card_id,)).fetchone()[0]


def card_look(con):
    """What the owner has chosen for every card."""
    return dict(con.execute("SELECT loyalty_needed AS needed, loyalty_title AS title, loyalty_ground AS ground,"
                            " loyalty_foil AS foil, loyalty_shape AS shape FROM settings").fetchone())


def card_json(con, card_id):
    card, left, look = find_card(con, card_id), balance(con, card_id), card_look(con)
    name, percent = con.execute("SELECT name, loyalty_percent FROM settings").fetchone()
    return {"id": card["id"], "number": card["number"], "name": card["name"], "restaurant": name, "stamps": left,
            "full": left >= look["needed"], "percent": percent, "wallet": wallet_ready(), **look}


def check_on(con):
    if not con.execute("SELECT loyalty_on FROM settings").fetchone()[0]:
        raise ApiError(409, "loyalty_off", "There is no loyalty card at the moment")


def attach_card(con, guest, card_id):
    """Give this visit the phone's card, or a new one."""
    check_on(con)
    if card_id:
        find_card(con, card_id)
    elif not (card_id := guest["card_id"]):
        card_id = secrets.token_urlsafe(16)
        con.execute("INSERT INTO cards (id) VALUES (?)", (card_id,))
    if not guest["name"].startswith("Guest "):
        con.execute("UPDATE cards SET name = ? WHERE id = ?", (guest["name"], card_id))
    con.execute("UPDATE guests SET card_id = ? WHERE id = ?", (card_id, guest["id"]))
    add_stamp(con, guest["id"])
    return card_json(con, card_id)


def add_stamp(con, guest_id):
    """One stamp for each visit, if this guest has a card and has paid a share. A second card gets nothing for the same payment."""
    con.execute("INSERT INTO stamps (card_id, session_id, guest_id) SELECT g.card_id, g.session_id, g.id FROM guests g, settings"
                " WHERE g.id = ? AND g.card_id IS NOT NULL AND loyalty_on"
                " AND EXISTS (SELECT 1 FROM payments p WHERE p.guest_id = g.id) ON CONFLICT DO NOTHING", (guest_id,))


def use_reward(con, guest):
    check_on(con)
    card = find_card(con, guest["card_id"])
    if con.execute("SELECT 1 FROM rewards WHERE session_id = ?", (guest["session_id"],)).fetchone():
        raise ApiError(409, "reward_used", "This table already has a loyalty reward")
    needed = card_look(con)["needed"]
    if balance(con, card["id"]) < needed:
        raise ApiError(409, "card_not_full", "This card is not full yet")
    con.execute("INSERT INTO rewards (card_id, session_id, percent, stamps) SELECT ?, ?, loyalty_percent, ? FROM settings",
                (card["id"], guest["session_id"], needed))
    return card_json(con, card["id"])


def loyalty_totals(con):
    return {table: con.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0] for table in ("cards", "stamps", "rewards")}


# Apple Wallet

def wallet_ready():
    return bool(config.PASS_TYPE_ID and config.APPLE_TEAM_ID
                and all((config.PASS_CERTS / name).exists() for name in ("pass.pem", "key.pem", "wwdr.pem")))


def card_link(card_id):
    """After the #, so that browsers never send the secret to a server by themselves."""
    return f"{config.PUBLIC_URL}/card/#{card_id}"


def rgb(colour):
    return f"rgb({', '.join(str(int(colour[at:at + 2], 16)) for at in (1, 3, 5))})"


def ink_on(colour):
    """White or near-black text, whichever is easier to read (WCAG luminance)."""
    red, green, blue = (value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4
                        for value in (int(colour[at:at + 2], 16) / 255 for at in (1, 3, 5)))
    return "#ffffff" if 0.2126 * red + 0.7152 * green + 0.0722 * blue < 0.18 else "#1c1917"


def pass_json(card, settings):
    needed = card["needed"]
    left, link, ink = min(card["stamps"], needed), card_link(card["id"]), rgb(ink_on(card["ground"]))
    field = lambda key, label, value: {"key": key, "label": label, "value": value}
    more = needed - left
    made = {
        "formatVersion": 1,
        "passTypeIdentifier": config.PASS_TYPE_ID,
        "teamIdentifier": config.APPLE_TEAM_ID,
        "serialNumber": f"RB-{card['number']:06}",  # the same number replaces the old card in Wallet
        "organizationName": card["restaurant"],
        "description": f"{card['restaurant']}: {card['title']}",
        "logoText": card["restaurant"],
        "backgroundColor": rgb(card["ground"]), "foregroundColor": ink, "labelColor": ink,
        "sharingProhibited": True,
        "barcodes": [{"format": "PKBarcodeFormatQR", "message": link, "messageEncoding": "iso-8859-1",
                      "altText": f"No. {card['number']:06}"}],
        "storeCard": {
            "headerFields": [field("stamps", "VISITS", f"{left} of {needed}")],
            "secondaryFields": [
                field("reward", "REWARD", f"{card['percent']}% off your bill"),
                field("next", "NEXT", "Ready to use" if not more else f"{more} more visit{'s' if more > 1 else ''}")
                | {"textAlignment": "PKTextAlignmentRight"}],
            "auxiliaryFields": [field("member", "MEMBER", card["name"])] if card["name"] else [],
            "backFields": [
                field("how", "How it works", f"Pay at the table from your phone and you get one stamp for that visit. {needed} stamps take"
                                             f" {card['percent']}% off one bill, if no bigger discount applies."),
                field("update", "Update this card", "After a visit, open your card and save it to Wallet again."),
                field("link", "Your card online. Keep this link to yourself.", link)],
        },
    }
    if settings["lat"] is not None and settings["lng"] is not None:  # shows the card on the lock screen near the restaurant
        made["locations"] = [{"latitude": settings["lat"], "longitude": settings["lng"]}]
    return made


def make_pass(card, settings):
    """The .pkpass file: a zip of the card, its pictures, their checksums, and a signature of those."""
    files = {"pass.json": json.dumps(pass_json(card, settings), ensure_ascii=False).encode()}
    drawn = all(card[key] == value for key, value in DRAWN.items())
    for picture in PICTURES.glob("*.png"):
        name = picture.name
        if name.startswith("strip-"):
            if not drawn or not name.startswith(f"strip-{min(card['stamps'], card['needed'])}@"):
                continue
            name = "strip@" + name.split("@")[1]
        files[name] = picture.read_bytes()
    files["manifest.json"] = json.dumps({name: hashlib.sha1(data).hexdigest() for name, data in files.items()}).encode()
    files["signature"] = sign(files["manifest.json"])
    result = io.BytesIO()
    with zipfile.ZipFile(result, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, data in files.items():
            archive.writestr(name, data)
    return result.getvalue()


def sign(manifest):
    certs = config.PASS_CERTS
    done = subprocess.run(["openssl", "smime", "-sign", "-binary", "-outform", "DER", "-md", "sha256", "-signer", certs / "pass.pem",
                           "-inkey", certs / "key.pem", "-certfile", certs / "wwdr.pem"], input=manifest, capture_output=True, timeout=10)
    if done.returncode:
        print("Wallet card could not be signed:", done.stderr.decode()[:500])
        raise ApiError(500, "wallet_failed", "The Wallet card could not be made")
    return done.stdout
