"""Restaurant Bundals API. Run from this folder: uvicorn app:app --host 0.0.0.0"""
import io
import json
import secrets
from collections import Counter
from contextlib import asynccontextmanager
from typing import Annotated, Literal

import segno
from fastapi import Depends, FastAPI, Header, Query, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, StringConstraints
from starlette.exceptions import HTTPException

import config
import db
from db import transaction
from rules import (ApiError, all_served, best_reward, check_location, location_check_on, make_bill,
                   make_revenue, price_portion, take_stock)

PRIZES = (0, 5, 10)
NEXT_STATUS = {"new": "cooking", "cooking": "ready", "ready": "served"}
ISO_TIME = "strftime('%Y-%m-%dT%H:%M:%SZ', o.created_at)"


@asynccontextmanager
async def lifespan(app):
    db.init()
    yield


app = FastAPI(title="Restaurant Bundals", lifespan=lifespan)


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


class Choice(BaseModel):
    group: str
    choice: str


class OrderLine(BaseModel):
    menu_item_id: int
    qty: int = Field(ge=1, le=20)
    choices: list[Choice] = []
    note: text(100, shortest=0) = ""


class NewOrder(BaseModel):
    items: list[OrderLine] = Field(min_length=1, max_length=50)


class Payment(BaseModel):
    n: int = Field(ge=1, le=20)
    method: Literal["upi_demo", "cash"]


class StatusChange(BaseModel):
    status: Literal["cooking", "ready", "served"]


# Shared lookups

def staff_only(x_pin: Annotated[str, Header()] = ""):
    if not secrets.compare_digest(x_pin.encode(), config.STAFF_PIN.encode()):
        raise ApiError(401, "bad_pin", "Wrong staff PIN")


STAFF = [Depends(staff_only)]
GuestId = Annotated[str, Header(alias="X-Guest")]


def get_settings(con):
    return con.execute("SELECT * FROM settings").fetchone()


def find_table(con, table_id):
    """The table with its open session, if any (session_id is None when closed)."""
    table = con.execute(
        "SELECT t.id, t.label, s.id AS session_id FROM tables t"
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


def order_items(con, order_id):
    rows = con.execute("SELECT name, qty, choices, note FROM order_items WHERE order_id = ? ORDER BY id",
                       (order_id,))
    return [dict(row) | {"choices": json.loads(row["choices"])} for row in rows]


def to_item(row):
    item = dict(row) | {"options": json.loads(row["options"])}
    item["is_veg"] = None if item["is_veg"] is None else bool(item["is_veg"])
    del item["active"]
    return item


# Before joining

@app.get("/api/tables/{table_id}/public")
def table_public(table_id: int):
    with transaction() as con:
        table, settings = find_table(con, table_id), get_settings(con)
    is_open = table["session_id"] is not None
    wifi = {"name": settings["wifi_name"], "password": settings["wifi_password"]}
    return {"restaurant": settings["name"], "table": table["label"], "open": is_open,
            "wifi": wifi if is_open and settings["wifi_name"] else None,
            "location_check": location_check_on(settings)}


@app.get("/api/menu")
def menu():
    with transaction() as con:
        rows = con.execute("SELECT * FROM menu_items WHERE active ORDER BY id").fetchall()
        return {"restaurant": get_settings(con)["name"], "items": [to_item(row) for row in rows]}


@app.post("/api/tables/{table_id}/join")
def join(table_id: int, body: Join):
    """The page calls this by itself. Guests are "Guest 1", "Guest 2" until they give a name."""
    with transaction() as con:
        session_id = find_table(con, table_id)["session_id"]
        if session_id is None:
            raise ApiError(409, "table_closed", "This table is not open yet. Please ask the staff.")
        joined = con.execute("SELECT 1 FROM guests WHERE session_id = ? AND device_id = ?",
                             (session_id, body.device_id)).fetchone()
        if not joined:
            check_location(get_settings(con), body)
        number = con.execute("SELECT COUNT(*) + 1 FROM guests WHERE session_id = ?", (session_id,)).fetchone()[0]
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
        orders = con.execute(
            "SELECT o.id, g.name AS by, o.status FROM orders o JOIN guests g ON g.id = o.guest_id"
            " WHERE o.session_id = ? ORDER BY o.id", (session["id"],)).fetchall()
        names = con.execute("SELECT name FROM guests WHERE session_id = ? ORDER BY rowid", (session["id"],))
        spun = con.execute("SELECT 1 FROM spins WHERE device_id = ?", (guest["device_id"],)).fetchone()
        return {
            "restaurant": settings["name"],
            "table": find_table(con, session["table_id"])["label"],
            "name": guest["name"],
            "open": session["closed_at"] is None,
            "guests": [row["name"] for row in names],
            "spun": spun is not None,
            "reward_percent": best_reward(con, session["id"]),
            "review_url": settings["review_url"],
            "orders": [dict(o) | {"items": order_items(con, o["id"])} for o in orders],
        }


@app.post("/api/orders")
def place_order(body: NewOrder, x_guest: GuestId = ""):
    with transaction() as con:
        guest = find_guest(con, x_guest)
        session = unlocked_session(con, guest)
        dishes = reserve_dishes(con, body.items)
        order_id = con.execute("INSERT INTO orders (session_id, guest_id) VALUES (?, ?)",
                               (session["id"], guest["id"])).lastrowid
        for line in body.items:
            dish = dishes[line.menu_item_id]
            price, names = price_portion(dish, line.choices)
            con.execute(
                "INSERT INTO order_items (order_id, menu_item_id, name, price_paise, qty, choices, note)"
                " VALUES (?, ?, ?, ?, ?, ?, ?)",
                (order_id, dish["id"], dish["name"], price, line.qty, json.dumps(names), line.note))
        return {"order_id": order_id}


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


@app.post("/api/pay")
def pay(body: Payment, x_guest: GuestId = ""):
    """Pay the next unpaid share. The first payment fixes n, the last one closes the table."""
    with transaction() as con:
        guest = find_guest(con, x_guest)
        session = open_session(con, guest)
        if session["split_n"] not in (None, body.n):
            raise ApiError(409, "bill_locked", f"The bill is already split {session['split_n']} ways")
        if not all_served(con, session["id"]):
            raise ApiError(409, "not_served", "You can pay once every order has been served")
        unpaid = [s for s in make_bill(con, session, body.n)["shares"] if not s["paid"]]
        con.execute("INSERT INTO payments (session_id, guest_id, share_no, amount_paise, method)"
                    " VALUES (?, ?, ?, ?, ?)",
                    (session["id"], guest["id"], unpaid[0]["no"], unpaid[0]["amount_paise"], body.method))
        con.execute("UPDATE sessions SET split_n = ? WHERE id = ?", (body.n, session["id"]))
        if len(unpaid) == 1:
            con.execute("UPDATE sessions SET closed_at = CURRENT_TIMESTAMP WHERE id = ?", (session["id"],))
        return make_bill(con, find_session(con, guest))


# Staff

@app.get("/api/kitchen", dependencies=STAFF)
def kitchen():
    with transaction() as con:
        orders = con.execute(
            f"SELECT o.id, t.label AS 'table', g.name AS by, o.status, {ISO_TIME} AS created_at"
            " FROM orders o JOIN guests g ON g.id = o.guest_id JOIN sessions s ON s.id = o.session_id"
            " JOIN tables t ON t.id = s.table_id WHERE o.status != 'served' ORDER BY o.id").fetchall()
        calls = con.execute(
            "SELECT c.id, t.label AS 'table' FROM calls c JOIN sessions s ON s.id = c.session_id"
            " JOIN tables t ON t.id = s.table_id WHERE NOT c.done ORDER BY c.id").fetchall()
        return {"orders": [dict(o) | {"items": order_items(con, o["id"])} for o in orders],
                "calls": [dict(call) for call in calls]}


@app.patch("/api/orders/{order_id}", dependencies=STAFF)
def move_order(order_id: int, body: StatusChange):
    with transaction() as con:
        order = con.execute("SELECT status FROM orders WHERE id = ?", (order_id,)).fetchone()
        if not order:
            raise ApiError(404, "not_found", "There is no such order")
        if NEXT_STATUS.get(order["status"]) != body.status:
            raise ApiError(409, "bad_status", f"This order is {order['status']}, so it cannot become {body.status}")
        con.execute("UPDATE orders SET status = ? WHERE id = ?", (body.status, order_id))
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
        ids = [row["id"] for row in con.execute("SELECT id FROM tables ORDER BY id")]
        found = [find_table(con, table_id) for table_id in ids]
    return [{"id": t["id"], "label": t["label"], "open": t["session_id"] is not None} for t in found]


@app.post("/api/tables/{table_id}/open", dependencies=STAFF)
def open_table(table_id: int):
    """Start a new visit. A table that is already open keeps its guests and orders."""
    with transaction() as con:
        if find_table(con, table_id)["session_id"] is None:
            con.execute("INSERT INTO sessions (table_id) VALUES (?)", (table_id,))
    return {"ok": True}


@app.get("/api/tables/{table_id}/qr.png")
def table_qr(table_id: int):
    with transaction() as con:
        find_table(con, table_id)
    image = io.BytesIO()
    segno.make(f"{config.PUBLIC_URL}/order/?t={table_id}", micro=False).save(image, kind="png", scale=10)
    return Response(image.getvalue(), media_type="image/png")


def settings_json(con):
    settings = dict(get_settings(con))
    del settings["id"]
    return settings | {"gps_on": bool(settings["gps_on"])}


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
        return make_revenue(con)


@app.post("/api/reset-demo", dependencies=STAFF)
def reset_demo():
    """Forget all visits. The menu, its stock and the settings stay."""
    with transaction() as con:
        for table in ("payments", "spins", "calls", "order_items", "orders", "guests", "sessions"):
            con.execute(f"DELETE FROM {table}")
    return {"ok": True}


# The built website. Last, so that it never hides an API route.

WEBSITE = config.ROOT / "web" / "dist"
if WEBSITE.exists():
    app.mount("/", StaticFiles(directory=WEBSITE, html=True))
