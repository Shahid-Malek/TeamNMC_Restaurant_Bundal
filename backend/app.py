"""Restaurant Bundals API. Run from this folder: uvicorn app:app --host 0.0.0.0"""
import io
import json
import secrets
from collections import Counter
from contextlib import asynccontextmanager
from functools import lru_cache
from threading import BoundedSemaphore, Lock
from typing import Annotated, Literal

import segno
from fastapi import Depends, FastAPI, Header, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image
from pydantic import AfterValidator, BaseModel, Field, StringConstraints, model_validator
from starlette.exceptions import HTTPException

import config
import db
import guard
import loyalty
import suggest
from db import transaction
from menu_scan import IMAGES, MAX_OFFERS, MAX_PERCENT, MAX_PRICE, read_menu
from rules import (STATUS, ApiError, all_served, check_limits, check_location, check_special,
                   location_check_on, make_bill, make_revenue, popular_dishes, price_portion, table_discount, take_stock)

PRIZES = (0, 5, 10)
NEXT_STATUS = {"waiting": "cooking", "new": "cooking", "cooking": "ready", "ready": "served"}
LAST_STATUS = {"cooking": "new", "ready": "cooking", "served": "ready"}
MAX_GUESTS = 40  # in one visit; stops one phone from filling a table with made-up guests
SCANS_PER_DAY = 10  # each scan can cost money
MAX_PHOTO = 3_000_000  # bytes; the owner page shrinks photos to well below this
REOPEN = "+2 minutes"  # from the last payment until the table opens for the next guests
SUGGESTIONS_PER_GUEST = 10  # in 10 minutes
SUGGESTIONS_PER_VISIT = 30  # for the whole table, because one phone can join as many guests
SUGGESTIONS_PER_DAY = 100  # for the whole restaurant. Groq allows as many without a paid plan
SUGGESTIONS_AT_ONCE = 3
ISO_TIME = "strftime('%Y-%m-%dT%H:%M:%SZ', o.created_at)"


@asynccontextmanager
async def lifespan(app):
    db.init()
    guard.counts.clear()
    yield


app = FastAPI(title="Restaurant Bundals", lifespan=lifespan, openapi_url=None)  # no public API manual
app.add_middleware(guard.Guard)


# Errors: always {"error": ..., "code": ...}

def error(status, code, message):
    return JSONResponse({"error": message, "code": code}, status)


@app.exception_handler(ApiError)
def on_api_error(request, e):
    return error(e.status, e.code, e.message)


@app.exception_handler(RequestValidationError)
def on_bad_request(request, e):
    first = e.errors()[0]
    return error(422, "bad_request", f"{first['loc'][-1]}: {first['msg']}")


@app.exception_handler(HTTPException)
def on_http_error(request, e):
    return error(e.status_code, "not_found" if e.status_code == 404 else "bad_request", str(e.detail))


@app.exception_handler(OverflowError)
def on_huge_id(request, e):
    return error(404, "not_found", "Not Found")


@app.exception_handler(Exception)
def on_crash(request, e):
    return error(500, "server_error", "Something went wrong. Please try again.")


# What the browser may send

def text(longest, shortest=1):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=shortest, max_length=longest)]


Colour = Annotated[str, Field(pattern=r"^#[0-9a-f]{6}$")]
Latitude = Annotated[float, Field(ge=-90, le=90)]
Longitude = Annotated[float, Field(ge=-180, le=180)]


class Join(BaseModel):
    device_id: text(100)
    name: text(40) | None = None
    lat: Latitude | None = None
    lng: Longitude | None = None
    accuracy: Annotated[float, Field(ge=0)] | None = None


class SettingsChange(BaseModel):
    """Only the fields that are sent are changed. The defaults are never saved."""
    lat: Latitude = 0
    lng: Longitude = 0
    radius_m: int = Field(200, ge=10, le=5000)
    gps_on: bool = True
    name: text(80) = ""
    wifi_name: text(32, shortest=0) = ""
    wifi_password: text(63, shortest=0) = ""
    review_url: Annotated[text(500, shortest=0), Field(pattern=r"^(https://\S+)?$")] = ""
    gst_mode: Literal["off", "included", "added"] = "off"
    gst_percent: int = Field(5, ge=1, le=40)
    max_portions: int = Field(30, ge=1, le=500)
    max_orders: int = Field(5, ge=1, le=100)
    big_portions: int = Field(15, ge=2, le=500)
    turnaround_min: int = Field(20, ge=5, le=240)
    loyalty_on: bool = True
    loyalty_percent: int = Field(20, ge=1, le=MAX_PERCENT)
    max_table_portions: int = Field(60, ge=1, le=2000)
    loyalty_needed: Literal[4, 6, 8, 10] = 8
    loyalty_title: text(30) = "Loyalty card"
    loyalty_ground: Colour = "#134e4a"
    loyalty_foil: Colour = "#fb923c"
    loyalty_shape: Literal["star", "heart", "cup"] = "star"


def no_repeats(key):
    """Orders find groups and choices by name, so a name may appear only once."""
    def check(entries):
        if len({getattr(entry, key) for entry in entries}) < len(entries):
            raise ValueError("the same name is used twice")
        return entries
    return AfterValidator(check)


Price = Annotated[int, Field(gt=0, le=MAX_PRICE)]
Stock = Annotated[int, Field(ge=0, le=9999)]
Picture = Annotated[str, Field(pattern=rf"^({'|'.join(IMAGES)}|u-[\w-]{{22}})$")]  # a sample, or a photo the owner uploaded


class OptionChoice(BaseModel):
    name: text(40)
    extra_paise: Annotated[int, Field(ge=0, le=MAX_PRICE)] | None


class OptionGroup(BaseModel):
    group: text(40)
    required: bool = False
    multi: bool = False
    choices: Annotated[list[OptionChoice], Field(min_length=1, max_length=20), no_repeats("name")]


Options = Annotated[list[OptionGroup], Field(max_length=10), no_repeats("group")]


class NewDish(BaseModel):
    """Prices may be None here, so that the error can name the dish."""
    name: text(80)
    description: text(200, shortest=0) = ""
    category: text(40)
    price_paise: Price | None
    is_veg: bool | None = None
    image: Picture = "default"
    stock: Stock = 20
    options: Options = []
    recommended: bool = False
    special: bool = False
    special_paise: Price | None = None


class Offer(BaseModel):
    """Without a percent it is only shown as text. Without a category it is for every dish."""
    title: text(60)
    detail: text(120, shortest=0) = ""
    percent: Annotated[int, Field(ge=1, le=MAX_PERCENT)] | None = None
    category: text(40) | None = None
    min_paise: Annotated[int, Field(ge=0, le=MAX_PRICE)] = 0
    active: bool = True


class NewMenu(BaseModel):
    items: list[NewDish] = Field([], max_length=300)
    offers: list[Offer] = Field([], max_length=MAX_OFFERS)

    @model_validator(mode="after")
    def something_to_publish(self):
        if not self.items and not self.offers:
            raise ValueError("there is nothing to publish")
        return self


class DishChange(BaseModel):
    """Only the fields that are sent are changed. The defaults are never saved."""
    name: text(80) = ""
    description: text(200, shortest=0) = ""
    category: text(40) = ""
    is_veg: bool | None = None
    image: Picture = "default"
    price_paise: Price = 1
    stock: Stock = 0
    active: bool = True
    options: Options = []
    recommended: bool = False
    special: bool = False
    special_paise: Price | None = None


class Category(BaseModel):
    """Empty means no picture."""
    name: text(40)
    image: Picture | Literal[""] = ""


class Choice(BaseModel):
    group: str
    choice: str


class OrderLine(BaseModel):
    menu_item_id: int
    qty: int = Field(ge=1, le=20)
    choices: list[Choice] = []
    note: text(100, shortest=0) = ""


class PhoneCard(BaseModel):
    card: text(40) | None = None  # the loyalty card this phone already has


class NewOrder(BaseModel):
    items: list[OrderLine] = Field(min_length=1, max_length=50)
    confirmed: bool = False  # the guest has checked a big order a second time
    key: text(40) | None = None  # made once for each cart, so that a repeated request is not a second order


class SuggestedDish(BaseModel):
    id: int
    qty: int = Field(ge=1, le=20)


class ChatMessage(BaseModel):
    role: Literal["guest", "bot"]
    text: text(suggest.MAX_TEXT)
    items: list[SuggestedDish] = Field([], max_length=suggest.MAX_DISHES)  # what the bot suggested


class Chat(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=6)  # the newest last
    veg: bool = False  # an earlier message asked for vegetarian food
    allergy: text(suggest.MAX_TEXT, shortest=0) = ""  # what earlier messages said about allergies

    @model_validator(mode="after")
    def guest_speaks_last(self):
        if self.messages[-1].role != "guest":
            raise ValueError("the last message must be from the guest")
        return self


class Payment(BaseModel):
    n: int = Field(ge=1, le=20)
    method: Literal["upi_demo", "cash"]
    amount_paise: int | None = None  # what the guest saw, so that nobody pays something else
    share_no: int | None = None  # the share the guest saw, so that two phones cannot pay the same one


class Split(BaseModel):
    n: int = Field(ge=1, le=20)


class StatusChange(BaseModel):
    status: Literal["cooking", "ready", "served"]  # "cooking" accepts an order


class Cancel(BaseModel):
    reason: text(100)  # the guest reads this


# The floor plan, in centimetres. x and y are the middle of the thing.

Angle = Literal[0, 45, 90, 135, 180, 225, 270, 315]
Length = Annotated[int, Field(ge=10, le=3000)]


class PlacedTable(BaseModel):
    id: int | None = None  # None is a new table
    label: text(20)
    x: int
    y: int
    seats: Literal[2, 4, 6, 8]
    shape: Literal["round", "square", "long"]
    seating: Literal["chairs", "booth"]
    angle: Angle = 0


class Fixture(BaseModel):
    kind: Literal["wall", "door", "window", "counter", "kitchen", "washroom", "plant"]
    x: int
    y: int
    w: Length
    h: Length
    angle: Angle = 0


class Floor(BaseModel):
    style: Literal["wood", "checks", "tiles", "plain"]
    width: int = Field(ge=400, le=3000)
    height: int = Field(ge=400, le=3000)
    tables: list[PlacedTable] = Field(max_length=100)
    fixtures: list[Fixture] = Field(max_length=200)
    version: int  # the version that was edited

    @model_validator(mode="after")
    def everything_is_in_the_room(self):
        edge = 20  # doors and windows sit in the outer wall
        for thing in [*self.tables, *self.fixtures]:
            if not (-edge <= thing.x <= self.width + edge and -edge <= thing.y <= self.height + edge):
                raise ValueError("something is outside the room")
        return self


# Shared lookups

def staff_only(request: Request, response: Response, x_pin: Annotated[str, Header()] = ""):
    known, who = guard.is_staff_device(request), guard.address(request)
    if not known and guard.used("wrong pin", who) >= guard.WRONG_PINS:
        raise ApiError(429, "pin_locked", "Too many wrong PINs. Wait a minute, then try again.")
    if not secrets.compare_digest(x_pin.encode(), config.STAFF_PIN.encode()):
        guard.used("wrong pin", who, 1)
        raise ApiError(401, "bad_pin", "Wrong staff PIN")
    if not known:
        response.set_cookie(guard.STAFF_COOKIE, guard.staff_key(), path="/api", httponly=True, samesite="strict",
                            secure=request.url.scheme == "https")


STAFF = [Depends(staff_only)]
GuestId = Annotated[str, Header(alias="X-Guest")]


def get_settings(con):
    return con.execute("SELECT * FROM settings").fetchone()


def reopen_tables(con):
    """Open the tables that were paid two minutes ago. Every page asks again and again, so this needs no timer."""
    con.execute("INSERT INTO sessions (table_id) SELECT t.id FROM tables t JOIN places p ON p.table_id = t.id"
                " WHERE t.reopen_at <= CURRENT_TIMESTAMP"
                " AND NOT EXISTS (SELECT 1 FROM sessions s WHERE s.table_id = t.id AND s.closed_at IS NULL)")
    con.execute("UPDATE tables SET reopen_at = NULL WHERE reopen_at <= CURRENT_TIMESTAMP")


def find_table(con, table_id):
    """The table with its open session, if any (session_id is None when closed), and the seconds until it opens by itself."""
    reopen_tables(con)
    table = con.execute(
        "SELECT t.id, t.label, s.id AS session_id, strftime('%s', t.reopen_at) - strftime('%s', 'now') AS opens_in FROM tables t JOIN places p ON p.table_id = t.id"
        " LEFT JOIN sessions s ON s.table_id = t.id AND s.closed_at IS NULL WHERE t.id = ?",
        (table_id,)).fetchone()
    if not table:
        raise ApiError(404, "not_found", "There is no such table")
    return table


def find_guest(con, guest_id):
    guest = con.execute("SELECT * FROM guests WHERE id = ?", (guest_id,)).fetchone()
    if not guest:
        raise ApiError(401, "bad_guest", "Please join the table again")
    return guest


def find_session(con, guest):
    return con.execute("SELECT * FROM sessions WHERE id = ?", (guest["session_id"],)).fetchone()


def open_session(con, guest):
    session = find_session(con, guest)
    if session["closed_at"]:
        raise ApiError(409, "table_closed", "This table is closed")
    return session


def unlocked_session(con, guest):
    session = open_session(con, guest)
    if session["split_n"]:
        raise ApiError(409, "bill_locked", "Payment has started, so the bill can no longer change")
    return session


def session_orders(con, session_id):
    orders = con.execute(
        f"SELECT o.id, g.name AS by, {STATUS} AS status, o.cancel_reason AS reason, {ISO_TIME} AS created_at"
        " FROM orders o JOIN guests g ON g.id = o.guest_id WHERE o.session_id = ? ORDER BY o.id", (session_id,)).fetchall()
    return [dict(order) | {"items": order_items(con, order["id"])} for order in orders]


def guest_names(con, session_id):
    return [row["name"] for row in con.execute("SELECT name FROM guests WHERE session_id = ? ORDER BY rowid", (session_id,))]


def order_items(con, order_id):
    rows = con.execute("SELECT name, qty, choices, note FROM order_items WHERE order_id = ? ORDER BY id",
                       (order_id,))
    return [dict(row) | {"choices": json.loads(row["choices"])} for row in rows]


def to_item(row):
    item = dict(row) | {"options": json.loads(row["options"])}
    item["is_veg"] = None if item["is_veg"] is None else bool(item["is_veg"])
    item["recommended"], item["special"] = bool(item["recommended"]), bool(item["special"])
    del item["active"], item["removed"]
    return item


# Before joining

@app.get("/api/tables/{table_id}/public")
def table_public(table_id: int):
    with transaction() as con:
        table, settings = find_table(con, table_id), get_settings(con)
    is_open = table["session_id"] is not None
    wifi = {"name": settings["wifi_name"], "password": settings["wifi_password"]}
    return {"restaurant": settings["name"], "table": table["label"], "open": is_open, "opens_in": table["opens_in"],
            "wifi": wifi if is_open and settings["wifi_name"] else None,
            "location_check": location_check_on(settings)}


@app.get("/api/menu")
def menu():
    with transaction() as con:
        rows = con.execute("SELECT * FROM menu_items WHERE active ORDER BY id").fetchall()
        settings = get_settings(con)
        return {"restaurant": settings["name"], "items": [to_item(row) for row in rows],
                "categories": all_categories(con), "popular": popular_dishes(con), "offers": [offer for offer in all_offers(con) if offer["active"]],
                "gst": {"mode": settings["gst_mode"], "percent": settings["gst_percent"]},
                "bot": bool(config.CHATBOT_API_KEY)}


@app.post("/api/tables/{table_id}/join")
def join(table_id: int, body: Join):
    """The page calls this by itself. Guests are "Guest 1", "Guest 2" until they give a name."""
    with transaction() as con:
        session_id = find_table(con, table_id)["session_id"]
        if session_id is None:
            raise ApiError(409, "table_closed", "This table is not open yet. Please ask the staff.")
        joined = con.execute("SELECT 1 FROM guests WHERE session_id = ? AND device_id = ?",
                             (session_id, body.device_id)).fetchone()
        number = con.execute("SELECT COUNT(*) + 1 FROM guests WHERE session_id = ?", (session_id,)).fetchone()[0]
        if not joined:
            check_location(get_settings(con), body)
            if number > MAX_GUESTS:
                raise ApiError(409, "table_full", "This table is full. Please ask the staff.")
        guest = con.execute(
            "INSERT INTO guests (id, session_id, device_id, name) VALUES (?1, ?2, ?3, COALESCE(?4, ?5))"
            " ON CONFLICT (session_id, device_id) DO UPDATE SET name = COALESCE(?4, name) RETURNING id",
            (secrets.token_urlsafe(16), session_id, body.device_id, body.name, f"Guest {number}")).fetchone()
        return {"guest_id": guest["id"]}


# Customer

@app.get("/api/me")
def me(x_guest: GuestId = ""):
    with transaction() as con:
        guest = find_guest(con, x_guest)
        session, settings = find_session(con, guest), get_settings(con)
        spun = con.execute("SELECT 1 FROM spins WHERE device_id = ?", (guest["device_id"],)).fetchone()
        discount, percent = table_discount(con, session["id"])
        phones = [row["id"] for row in con.execute("SELECT id FROM guests WHERE session_id = ? ORDER BY rowid", (session["id"],))]
        paid = con.execute("SELECT share_no FROM payments WHERE guest_id = ? ORDER BY share_no", (guest["id"],))
        return {
            "restaurant": settings["name"],
            "table": find_table(con, session["table_id"])["label"],
            "name": guest["name"],
            "open": session["closed_at"] is None,
            "guests": guest_names(con, session["id"]),
            "number": phones.index(guest["id"]) + 1,
            "people": session["people"],
            "paid": [row["share_no"] for row in paid],
            "spun": spun is not None,
            "reward_percent": percent,
            "reward_name": discount,
            "loyalty_percent": settings["loyalty_percent"] if settings["loyalty_on"] else None,
            "loyalty": loyalty.card_look(con),
            "card": loyalty.card_json(con, guest["card_id"]) if settings["loyalty_on"] and guest["card_id"] else None,
            "review_url": settings["review_url"],
            "orders": session_orders(con, session["id"]),
        }


@app.post("/api/orders")
def place_order(body: NewOrder, x_guest: GuestId = ""):
    with transaction() as con:
        guest = find_guest(con, x_guest)
        sent = body.key and con.execute("SELECT id AS order_id, held AS waiting FROM orders WHERE guest_id = ? AND key = ?",
                                        (guest["id"], body.key)).fetchone()
        if sent:
            return {"order_id": sent["order_id"], "waiting": bool(sent["waiting"])}
        session = unlocked_session(con, guest)
        waiting = check_limits(con, get_settings(con), session["id"], sum(line.qty for line in body.items), body.confirmed)
        dishes = reserve_dishes(con, body.items)
        order_id = con.execute("INSERT INTO orders (session_id, guest_id, held, key) VALUES (?, ?, ?, ?)",
                               (session["id"], guest["id"], waiting, body.key)).lastrowid
        for line in body.items:
            dish = dishes[line.menu_item_id]
            price, names = price_portion(dish, line.choices)
            con.execute(
                "INSERT INTO order_items (order_id, menu_item_id, name, price_paise, qty, choices, note)"
                " VALUES (?, ?, ?, ?, ?, ?, ?)",
                (order_id, dish["id"], dish["name"], price, line.qty, json.dumps(names), line.note))
        return {"order_id": order_id, "waiting": waiting}


def reserve_dishes(con, lines):
    """Take stock for all lines of each dish together. Return the dishes by id."""
    portions = Counter()
    for line in lines:
        portions[line.menu_item_id] += line.qty
    dishes = {}
    for dish_id, qty in portions.items():
        dish = con.execute("SELECT * FROM menu_items WHERE id = ? AND active", (dish_id,)).fetchone()
        if not dish:
            raise ApiError(409, "out_of_stock", "A dish in your cart is no longer on the menu")
        take_stock(con, dish, qty)
        dishes[dish_id] = dish
    return dishes


asking = BoundedSemaphore(SUGGESTIONS_AT_ONCE)


@app.post("/api/suggest")
def suggest_dishes(body: Chat, x_guest: GuestId = ""):
    """Ideas from the menu. Nothing is ordered. The AI is asked outside the transaction, or orders would wait for it."""
    if not config.CHATBOT_API_KEY:
        raise ApiError(503, "bot_off", "Dish suggestions are switched off")
    if not asking.acquire(blocking=False):
        raise ApiError(503, "bot_busy", "Many guests are asking right now. Please try again in a few seconds.")
    try:
        with transaction() as con:
            counted = count_suggestion(con, find_guest(con, x_guest))
            dishes = con.execute("SELECT * FROM menu_items WHERE active AND stock > 0 ORDER BY id").fetchall()
            popular = popular_dishes(con)
        return suggest.suggest(dishes, popular, body.messages, body.veg, body.allergy)
    except ApiError as error:
        if error.code == "bot_busy":  # Groq refused at once, so this question used nothing
            with transaction() as con:
                con.execute("DELETE FROM suggestions WHERE id = ?", (counted,))
        raise
    finally:
        asking.release()


def count_suggestion(con, guest):
    """Return the id of the new row, or refuse."""
    session = open_session(con, guest)
    recent = con.execute("SELECT COUNT(*) FROM suggestions WHERE guest_id = ? AND created_at > datetime('now', '-10 minutes')",
                         (guest["id"],)).fetchone()[0]
    if recent >= SUGGESTIONS_PER_GUEST:
        raise ApiError(429, "bot_too_fast", "You have asked many times in 10 minutes. Wait a little, or ask the staff.")
    visit = con.execute("SELECT COUNT(*) FROM suggestions JOIN guests ON guests.id = guest_id WHERE session_id = ?",
                        (session["id"],)).fetchone()[0]
    if visit >= SUGGESTIONS_PER_VISIT:
        raise ApiError(429, "bot_limit", "Your table has used all its suggestions. The staff can help you choose.")
    today = con.execute("SELECT COUNT(*) FROM suggestions WHERE created_at > datetime('now', '-1 day')").fetchone()[0]
    if today >= SUGGESTIONS_PER_DAY:
        raise ApiError(429, "bot_limit", "There are no more suggestions today. The staff can help you choose.")
    return con.execute("INSERT INTO suggestions (guest_id) VALUES (?)", (guest["id"],)).lastrowid


@app.post("/api/call")
def call_waiter(x_guest: GuestId = ""):
    with transaction() as con:
        session = open_session(con, find_guest(con, x_guest))
        con.execute("INSERT INTO calls (session_id) SELECT ?1 WHERE NOT EXISTS"
                    " (SELECT 1 FROM calls WHERE session_id = ?1 AND NOT done)", (session["id"],))
    return {"ok": True}


@app.post("/api/spin")
def spin(x_guest: GuestId = ""):
    with transaction() as con:
        guest = find_guest(con, x_guest)
        session = unlocked_session(con, guest)
        percent = secrets.choice(PRIZES)
        added = con.execute("INSERT INTO spins (device_id, session_id, percent) VALUES (?, ?, ?)"
                            " ON CONFLICT (device_id) DO NOTHING",
                            (guest["device_id"], session["id"], percent)).rowcount
        if not added:
            raise ApiError(409, "already_spun", "This phone has already had its spin")
    return {"percent": percent}


@app.get("/api/bill")
def bill(n: Annotated[int, Query(ge=1, le=20)] = 1, x_guest: GuestId = ""):
    with transaction() as con:
        return make_bill(con, find_session(con, find_guest(con, x_guest)), n)


@app.post("/api/split")
def split_bill(body: Split, x_guest: GuestId = ""):
    """How many ways to split, the same on every phone at the table. The first payment fixes it."""
    with transaction() as con:
        session = unlocked_session(con, find_guest(con, x_guest))
        con.execute("UPDATE sessions SET people = ? WHERE id = ?", (body.n, session["id"]))
    return {"ok": True}


@app.post("/api/pay")
def pay(body: Payment, x_guest: GuestId = ""):
    """Pay the chosen share, or the next unpaid one. The first payment fixes n, the last one closes the table."""
    with transaction() as con:
        guest = find_guest(con, x_guest)
        session = open_session(con, guest)
        if session["split_n"] not in (None, body.n):
            raise ApiError(409, "bill_locked", f"The bill is already split {session['split_n']} ways")
        if not session["split_n"] and session["people"] not in (None, body.n):
            raise ApiError(409, "bill_changed", f"Somebody has just split the bill {session['people']} ways. Check the new amount, then pay.")
        if not all_served(con, session["id"]):
            raise ApiError(409, "not_served", "You can pay once every order has been served")
        bill = make_bill(con, session, body.n)
        unpaid = [s for s in bill["shares"] if not s["paid"]]
        share = next((s for s in unpaid if body.share_no in (None, s["no"])), None)
        if not share:
            raise ApiError(409, "share_paid", "This share has just been paid. Check the bill before you pay again.")
        if body.amount_paise not in (None, share["amount_paise"]):
            raise ApiError(409, "bill_changed", "The bill has just changed. Check the new amount, then pay.")
        con.execute("INSERT INTO payments (session_id, guest_id, share_no, amount_paise, method)"
                    " VALUES (?, ?, ?, ?, ?)",
                    (session["id"], guest["id"], share["no"], share["amount_paise"], body.method))
        loyalty.add_stamp(con, guest["id"])
        terms = json.dumps({"discounts": bill["discounts"], "gst": bill["gst"]})
        con.execute("UPDATE sessions SET split_n = ?, terms = ? WHERE id = ?", (body.n, terms, session["id"]))
        if len(unpaid) == 1:
            con.execute("UPDATE sessions SET closed_at = CURRENT_TIMESTAMP WHERE id = ?", (session["id"],))
            con.execute("UPDATE tables SET reopen_at = datetime('now', ?) WHERE id = ?", (REOPEN, session["table_id"]))
        return make_bill(con, find_session(con, guest))


# Loyalty card. Whoever has its secret id can use it.

@app.post("/api/card")
def take_card(body: PhoneCard, x_guest: GuestId = ""):
    """Use the phone's card for this visit, or start a new one. Also works after the table has closed."""
    with transaction() as con:
        return loyalty.attach_card(con, find_guest(con, x_guest), body.card)


@app.post("/api/card/reward")
def use_reward(x_guest: GuestId = ""):
    with transaction() as con:
        guest = find_guest(con, x_guest)
        unlocked_session(con, guest)
        return loyalty.use_reward(con, guest)


@app.get("/api/cards/{card_id}")
def read_card(card_id: str):
    with transaction() as con:
        return loyalty.card_json(con, card_id)


@app.get("/api/cards/{card_id}/qr.png")
def card_qr(card_id: str):
    with transaction() as con:
        loyalty.find_card(con, card_id)
    return qr_image(loyalty.card_link(card_id))


@app.get("/api/cards/{card_id}/wallet.pkpass")
def wallet_card(card_id: str, request: Request):
    if not loyalty.wallet_ready():
        raise ApiError(404, "wallet_off", "Cards cannot be saved to Apple Wallet yet")
    if guard.used("wallet", guard.address(request), 1) > guard.WALLET_CARDS:
        raise ApiError(429, "too_many_requests", "Too many requests. Please wait a minute.")
    with transaction() as con:
        card, settings = loyalty.card_json(con, card_id), get_settings(con)
    return Response(loyalty.make_pass(card, settings), media_type="application/vnd.apple.pkpass",
                    headers={"Content-Disposition": 'inline; filename="loyalty-card.pkpass"'})


# Staff

@app.get("/api/kitchen", dependencies=STAFF)
def kitchen():
    with transaction() as con:
        orders = con.execute(
            f"SELECT o.id, t.label AS 'table', g.name AS by, {STATUS} AS status, {ISO_TIME} AS created_at"
            " FROM orders o JOIN guests g ON g.id = o.guest_id JOIN sessions s ON s.id = o.session_id"
            " JOIN tables t ON t.id = s.table_id WHERE o.status != 'served' AND o.cancel_reason IS NULL ORDER BY o.id").fetchall()
        calls = con.execute(
            "SELECT c.id, t.label AS 'table' FROM calls c JOIN sessions s ON s.id = c.session_id"
            " JOIN tables t ON t.id = s.table_id WHERE NOT c.done ORDER BY c.id").fetchall()
        return {"orders": [dict(o) | {"items": order_items(con, o["id"])} for o in orders],
                "calls": [dict(call) for call in calls], "turnaround_min": get_settings(con)["turnaround_min"],
                "now": con.execute("SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now')").fetchone()[0]}


@app.patch("/api/orders/{order_id}", dependencies=STAFF)
def move_order(order_id: int, body: StatusChange):
    with transaction() as con:
        status = order_status(con, order_id)
        if NEXT_STATUS.get(status) != body.status:
            raise ApiError(409, "bad_status", f"This order is {status}, so it cannot become {body.status}")
        con.execute("UPDATE orders SET status = ?, held = 0 WHERE id = ?", (body.status, order_id))
    return {"ok": True}


@app.post("/api/orders/{order_id}/back", dependencies=STAFF)
def undo_order(order_id: int):
    """One step back, for a wrong tap. Not once the bill is being paid."""
    with transaction() as con:
        status = order_status(con, order_id)
        payable = con.execute("SELECT 1 FROM orders o JOIN sessions s ON s.id = o.session_id WHERE o.id = ?"
                              " AND s.closed_at IS NULL AND s.split_n IS NULL", (order_id,)).fetchone()
        if status not in LAST_STATUS or not payable:
            raise ApiError(409, "bad_status", f"This order is {status}, so it cannot go back")
        con.execute("UPDATE orders SET status = ? WHERE id = ?", (LAST_STATUS[status], order_id))
    return {"ok": True}


def order_status(con, order_id):
    order = con.execute(f"SELECT {STATUS} AS status FROM orders o WHERE o.id = ?", (order_id,)).fetchone()
    if not order:
        raise ApiError(404, "not_found", "There is no such order")
    return order["status"]


@app.post("/api/orders/{order_id}/cancel", dependencies=STAFF)
def cancel_order(order_id: int, body: Cancel):
    """Also rejects a big order. The portions go back in stock and the guest sees the reason."""
    with transaction() as con:
        status = order_status(con, order_id)
        if status in ("served", "cancelled"):
            raise ApiError(409, "bad_status", f"This order is already {status}")
        con.execute("UPDATE orders SET cancel_reason = ? WHERE id = ?", (body.reason, order_id))
        for item in con.execute("SELECT menu_item_id, qty FROM order_items WHERE order_id = ?", (order_id,)).fetchall():
            con.execute("UPDATE menu_items SET stock = stock + ? WHERE id = ?", (item["qty"], item["menu_item_id"]))
    return {"ok": True}


@app.post("/api/calls/{call_id}/done", dependencies=STAFF)
def finish_call(call_id: int):
    with transaction() as con:
        if not con.execute("UPDATE calls SET done = 1 WHERE id = ?", (call_id,)).rowcount:
            raise ApiError(404, "not_found", "There is no such call")
    return {"ok": True}


@app.get("/api/tables", dependencies=STAFF)
def tables():
    with transaction() as con:
        ids = [row["id"] for row in con.execute("SELECT table_id AS id FROM places ORDER BY table_id")]
        found = [find_table(con, table_id) for table_id in ids]
    return [{"id": t["id"], "label": t["label"], "open": t["session_id"] is not None} for t in found]


@app.get("/api/visits", dependencies=STAFF)
def visits():
    """Every open table with its orders and how much of the bill is paid."""
    with transaction() as con:
        reopen_tables(con)
        found = []
        for session in con.execute("SELECT * FROM sessions WHERE closed_at IS NULL ORDER BY table_id").fetchall():
            bill = make_bill(con, session)
            found.append({"table_id": session["table_id"], "guests": guest_names(con, session["id"]),
                          "orders": session_orders(con, session["id"]), "total_paise": bill["total_paise"],
                          "paid_paise": sum(share["amount_paise"] for share in bill["shares"] if share["paid"])})
        return found


@app.post("/api/tables/{table_id}/open", dependencies=STAFF)
def open_table(table_id: int):
    """Start a new visit. A table that is already open keeps its guests and orders."""
    with transaction() as con:
        if find_table(con, table_id)["session_id"] is None:
            con.execute("INSERT INTO sessions (table_id) VALUES (?)", (table_id,))
            con.execute("UPDATE tables SET reopen_at = NULL WHERE id = ?", (table_id,))
    return {"ok": True}


@app.post("/api/tables/{table_id}/close", dependencies=STAFF)
def close_table(table_id: int):
    """Close a table where nobody has ordered, or keep a paid one from opening by itself. Other tables close when they are paid."""
    with transaction() as con:
        session_id = find_table(con, table_id)["session_id"]
        if con.execute("SELECT 1 FROM orders WHERE session_id = ? AND cancel_reason IS NULL", (session_id,)).fetchone():
            raise ApiError(409, "table_busy", "This table has orders, so it closes once the bill is paid")
        con.execute("UPDATE sessions SET closed_at = CURRENT_TIMESTAMP WHERE id = ?", (session_id,))
        con.execute("UPDATE tables SET reopen_at = NULL WHERE id = ?", (table_id,))
    return {"ok": True}


@app.get("/api/tables/{table_id}/qr.png")
def table_qr(table_id: int, pay: bool = False):
    """With `pay` the code opens the table's bill instead of the menu."""
    with transaction() as con:
        find_table(con, table_id)
    return qr_image(f"{config.PUBLIC_URL}/order/?t={table_id}{'&pay=1' if pay else ''}")


def qr_image(link):
    image = io.BytesIO()
    segno.make(link, micro=False).save(image, kind="png", scale=10)
    return Response(image.getvalue(), media_type="image/png")


# Floor plan, for the owner

def floor_json(con):
    reopen_tables(con)
    room = con.execute("SELECT style, width, height, fixtures, version FROM floor").fetchone()
    placed = con.execute(
        "SELECT t.id, t.label, p.x, p.y, p.seats, p.shape, p.seating, p.angle, s.id IS NOT NULL AS open, t.reopen_at IS NOT NULL AS opening"
        " FROM places p JOIN tables t ON t.id = p.table_id"
        " LEFT JOIN sessions s ON s.table_id = t.id AND s.closed_at IS NULL ORDER BY t.id")
    return dict(room) | {"fixtures": json.loads(room["fixtures"]),
                         "tables": [dict(table) | {"open": bool(table["open"]), "opening": bool(table["opening"])} for table in placed]}


@app.get("/api/floor", dependencies=STAFF)
def read_floor():
    with transaction() as con:
        return floor_json(con)


@app.put("/api/floor", dependencies=STAFF)
def save_floor(body: Floor):
    """Replace the floor plan. A table that is left out loses its place, but its old visits stay."""
    with transaction() as con:
        if not con.execute("UPDATE floor SET version = version + 1 WHERE version = ?", (body.version,)).rowcount:
            raise ApiError(409, "floor_changed", "Somebody else has changed the layout. Cancel, then make your changes again.")
        check_tables(floor_json(con)["tables"], body.tables)
        con.execute("DELETE FROM places")
        for table in body.tables:
            table_id = table.id
            if table_id is None:
                table_id = con.execute("INSERT INTO tables (label) VALUES (?)", (table.label,)).lastrowid
            elif not con.execute("UPDATE tables SET label = ? WHERE id = ?", (table.label, table_id)).rowcount:
                raise ApiError(404, "not_found", "There is no such table")
            con.execute(
                "INSERT INTO places (table_id, x, y, seats, shape, seating, angle) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (table_id, table.x, table.y, table.seats, table.shape, table.seating, table.angle))
        con.execute("UPDATE floor SET style = ?, width = ?, height = ?, fixtures = ?",
                    (body.style, body.width, body.height, json.dumps([f.model_dump() for f in body.fixtures])))
        return floor_json(con)


def check_tables(before, after):
    names = Counter(table.label.casefold() for table in after)
    for table in after:
        if names[table.label.casefold()] > 1:
            raise ApiError(409, "same_name", f"Two tables are called {table.label}. Give one another name.")
    kept = [table.id for table in after if table.id is not None]
    if len(set(kept)) < len(kept):
        raise ApiError(422, "bad_request", "The same table is on the plan twice")
    for table in before:
        if table["open"] and table["id"] not in kept:
            raise ApiError(409, "table_open", f"{table['label']} is open, so it cannot be removed yet")


# Menu, for the owner

scanning = Lock()


async def read_photo(request: Request):
    """The JPG in the request body. Reading stops as soon as it is too big."""
    photo = b""
    async for chunk in request.stream():
        photo += chunk
        if len(photo) > MAX_PHOTO:
            raise ApiError(413, "photo_too_big", "This photo is too big")
    if not photo.startswith(b"\xff\xd8\xff"):
        raise ApiError(415, "bad_photo", "Please send the photo as a JPG")
    return photo


@app.post("/api/menu/scan", dependencies=STAFF)
def scan_menu(photo: Annotated[bytes, Depends(read_photo)]):
    """Return a draft for the owner to check. Nothing is saved except that a scan was used."""
    if not scanning.acquire(blocking=False):
        raise ApiError(409, "scan_busy", "Another photo is being read. Please wait.")
    try:
        count_scan()
        return read_menu(photo)
    finally:
        scanning.release()


def count_scan():
    with transaction() as con:
        used = con.execute("SELECT COUNT(*) FROM scans WHERE created_at > datetime('now', '-1 day')").fetchone()[0]
        if used >= SCANS_PER_DAY:
            raise ApiError(429, "scan_limit", f"You have used all {SCANS_PER_DAY} scans for today. Try again tomorrow.")
        con.execute("INSERT INTO scans DEFAULT VALUES")


def options_json(name, options):
    """Options as stored. A size that the scan could not read must be filled in first."""
    if any(choice.extra_paise is None for group in options for choice in group.choices):
        raise ApiError(422, "price_missing", f"Fill in the missing price: {name}")
    return json.dumps([group.model_dump() for group in options])


@app.post("/api/menu/publish", dependencies=STAFF)
def publish_menu(body: NewMenu):
    """Replace the active menu. Old dishes are only switched off, because bills refer to them.

    Offers are added. One with the same title is replaced. Without dishes, the menu stays as it is.
    """
    with transaction() as con:
        for offer in body.offers:
            con.execute("DELETE FROM offers WHERE lower(title) = lower(?)", (offer.title,))
            save_offer(con, offer)
        if body.items:
            con.execute("UPDATE menu_items SET active = 0")
            con.execute("DELETE FROM categories WHERE image = ''")  # the new menu brings its own, in its own order
        for dish in body.items:
            save_dish(con, dish)
    return {"count": len(body.items)}


@app.post("/api/menu", dependencies=STAFF)
def add_dish(body: NewDish):
    with transaction() as con:
        return to_staff_item(con.execute("SELECT * FROM menu_items WHERE id = ?", (save_dish(con, body),)).fetchone())


def save_dish(con, dish):
    """Add one dish to the menu and return its id."""
    if dish.price_paise is None:
        raise ApiError(422, "price_missing", f"Fill in the missing price: {dish.name}")
    check_special(dish.model_dump())
    check_picture(con, dish.image)
    return con.execute(
        "INSERT INTO menu_items (name, description, category, price_paise, is_veg, image, stock, options,"
        " recommended, special, special_paise) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (dish.name, dish.description, find_category(con, dish.category), dish.price_paise, dish.is_veg, dish.image, dish.stock,
         options_json(dish.name, dish.options), dish.recommended, dish.special, dish.special_paise)).lastrowid


def to_staff_item(row):
    return to_item(row) | {"active": bool(row["active"])}


@app.get("/api/menu/all", dependencies=STAFF)
def full_menu():
    """Also the dishes that guests cannot see."""
    with transaction() as con:
        return {"items": [to_staff_item(row) for row in con.execute("SELECT * FROM menu_items WHERE NOT removed ORDER BY id")],
                "categories": all_categories(con)}


@app.patch("/api/menu/{dish_id}", dependencies=STAFF)
def change_dish(dish_id: int, body: DishChange):
    with transaction() as con:
        dish = con.execute("SELECT * FROM menu_items WHERE id = ? AND NOT removed", (dish_id,)).fetchone()
        if not dish:
            raise ApiError(404, "not_found", "There is no such dish")
        for name in body.model_fields_set:  # only names from DishChange
            value = options_json(dish["name"], body.options) if name == "options" else getattr(body, name)
            if name == "category":
                value = find_category(con, value)
            if name == "image":
                check_picture(con, value)
            con.execute(f"UPDATE menu_items SET {name} = ? WHERE id = ?", (value, dish_id))
        dish = con.execute("SELECT * FROM menu_items WHERE id = ?", (dish_id,)).fetchone()
        check_special(dish)
        find_category(con, dish["category"])  # a dish that is put back may have lost its category
        return to_staff_item(dish)


@app.delete("/api/menu/off", dependencies=STAFF)
def remove_dishes_off_the_menu():
    """Clear the owner's list of dishes that are off the menu. The rows stay, because bills refer to them."""
    with transaction() as con:
        return {"count": con.execute("UPDATE menu_items SET removed = 1 WHERE NOT active AND NOT removed").rowcount}


# Categories and the owner's own photos

def all_categories(con):
    """In the order of the menu."""
    return [dict(row) for row in con.execute("SELECT id, name, image FROM categories ORDER BY id")]


def find_category(con, name):
    """The category as it is written on the menu. A new one is added at the end."""
    con.execute("INSERT OR IGNORE INTO categories (name) VALUES (?)", (name,))
    return con.execute("SELECT name FROM categories WHERE name = ?", (name,)).fetchone()["name"]


def check_picture(con, image):
    if image.startswith("u-") and not con.execute("SELECT 1 FROM pictures WHERE id = ?", (image[2:],)).fetchone():
        raise ApiError(422, "bad_picture", "This photo is no longer here. Choose it again.")


def check_name(con, name, category_id=None):
    if con.execute("SELECT 1 FROM categories WHERE name = ? AND id IS NOT ?", (name, category_id)).fetchone():
        raise ApiError(409, "same_name", f"There is already a category called {name}")


@app.post("/api/categories", dependencies=STAFF)
def add_category(body: Category):
    """Guests see it once it has a dish."""
    with transaction() as con:
        check_name(con, body.name)
        check_picture(con, body.image)
        con.execute("INSERT INTO categories (name, image) VALUES (?, ?)", (body.name, body.image))
        return all_categories(con)


@app.put("/api/categories/{category_id}", dependencies=STAFF)
def change_category(category_id: int, body: Category):
    """Its dishes and offers get the new name too."""
    with transaction() as con:
        old = con.execute("SELECT name FROM categories WHERE id = ?", (category_id,)).fetchone()
        if not old:
            raise ApiError(404, "not_found", "There is no such category")
        check_name(con, body.name, category_id)
        check_picture(con, body.image)
        con.execute("UPDATE categories SET name = ?, image = ? WHERE id = ?", (body.name, body.image, category_id))
        for table in ("menu_items", "offers"):
            con.execute(f"UPDATE {table} SET category = ? WHERE category = ? COLLATE NOCASE", (body.name, old["name"]))
        return all_categories(con)


@app.delete("/api/categories/{category_id}", dependencies=STAFF)
def remove_category(category_id: int):
    with transaction() as con:
        if con.execute("SELECT 1 FROM menu_items m JOIN categories c ON c.name = m.category WHERE c.id = ? AND m.active",
                       (category_id,)).fetchone():
            raise ApiError(409, "category_used", "This category still has dishes. Move them or take them off the menu first.")
        con.execute("DELETE FROM categories WHERE id = ?", (category_id,))
        return all_categories(con)


@app.post("/api/pictures", dependencies=STAFF)
def add_picture(photo: Annotated[bytes, Depends(read_photo)]):
    """Keep a photo and return the name that a dish or category can use for it."""
    with transaction() as con:
        # A photo nobody uses any more goes after a day. An unpublished draft on the owner's device may still need it until then.
        con.execute("DELETE FROM pictures WHERE created_at < datetime('now', '-1 day') AND 'u-' || id NOT IN"
                    " (SELECT image FROM menu_items UNION SELECT image FROM categories)")
        picture_id = secrets.token_urlsafe(16)
        con.execute("INSERT INTO pictures (id, data) VALUES (?, ?)", (picture_id, photo))
    return {"image": f"u-{picture_id}"}


@app.get("/api/pictures/{picture_id}")
def read_picture(picture_id: str):
    with transaction() as con:
        picture = con.execute("SELECT data FROM pictures WHERE id = ?", (picture_id,)).fetchone()
    if not picture:
        raise ApiError(404, "not_found", "There is no such photo")
    return Response(picture["data"], media_type="image/jpeg")


@lru_cache(maxsize=200)
def small_picture(picture_id, side):
    photo = Image.open(io.BytesIO(read_picture(picture_id).body))
    photo.thumbnail((side, side))
    small = io.BytesIO()
    photo.convert("RGB").save(small, "WEBP", quality=75)
    return small.getvalue()


@app.get("/api/pictures/{picture_id}/{side}.webp")
def read_small_picture(picture_id: str, side: Literal["400", "800"]):
    """The photo for a list (400 pixels) or a full-width place (800). The ending lets Cloudflare keep a copy near the guests."""
    return Response(small_picture(picture_id, int(side)), media_type="image/webp")


# Offers

def to_offer(row):
    return dict(row) | {"active": bool(row["active"])}


def all_offers(con):
    return [to_offer(row) for row in con.execute("SELECT * FROM offers ORDER BY id")]


def save_offer(con, offer, offer_id=None):
    """Add the offer. An id is given only to put a changed offer back in its place."""
    return to_offer(con.execute(
        "INSERT INTO offers (id, title, detail, percent, category, min_paise, active)"
        " VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *",
        (offer_id, offer.title, offer.detail, offer.percent, offer.category, offer.min_paise, offer.active)).fetchone())


def delete_offer(con, offer_id):
    if not con.execute("DELETE FROM offers WHERE id = ?", (offer_id,)).rowcount:
        raise ApiError(404, "not_found", "There is no such offer")


@app.get("/api/offers", dependencies=STAFF)
def read_offers():
    """Also the ones that are switched off."""
    with transaction() as con:
        return all_offers(con)


@app.post("/api/offers", dependencies=STAFF)
def add_offer(body: Offer):
    with transaction() as con:
        return save_offer(con, body)


@app.put("/api/offers/{offer_id}", dependencies=STAFF)
def change_offer(offer_id: int, body: Offer):
    with transaction() as con:
        delete_offer(con, offer_id)
        return save_offer(con, body, offer_id)


@app.delete("/api/offers/{offer_id}", dependencies=STAFF)
def remove_offer(offer_id: int):
    with transaction() as con:
        delete_offer(con, offer_id)
    return {"ok": True}


# Settings and revenue

def settings_json(con):
    settings = dict(get_settings(con))
    del settings["id"]
    return settings | {"gps_on": bool(settings["gps_on"]), "loyalty_on": bool(settings["loyalty_on"]), "wallet": loyalty.wallet_ready()}


@app.get("/api/settings", dependencies=STAFF)
def read_settings():
    with transaction() as con:
        return settings_json(con)


@app.patch("/api/settings", dependencies=STAFF)
def change_settings(body: SettingsChange):
    with transaction() as con:
        for name, value in body.model_dump(exclude_unset=True).items():
            con.execute(f"UPDATE settings SET {name} = ?", (value,))  # name comes from SettingsChange
        return settings_json(con)


@app.get("/api/revenue", dependencies=STAFF)
def revenue():
    with transaction() as con:
        return make_revenue(con) | {"loyalty": loyalty.loyalty_totals(con)}


@app.post("/api/reset-demo", dependencies=STAFF)
def reset_demo():
    """Forget all visits and loyalty cards. The menu, its stock and the settings stay."""
    with transaction() as con:
        for table in ("stamps", "rewards", "cards", "payments", "spins", "calls", "order_items", "orders", "guests", "sessions"):
            con.execute(f"DELETE FROM {table}")
        con.execute("UPDATE tables SET reopen_at = NULL")
    return {"ok": True}


# The built website. Last, so that it never hides an API route.

WEBSITE = config.ROOT / "web" / "dist"
if WEBSITE.exists():
    app.mount("/", StaticFiles(directory=WEBSITE, html=True))
