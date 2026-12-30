import sqlite3

import pytest

from test_app import FULL, PIN, api, join, ok, open_table, order, refused  # noqa: F401 (api is a fixture)


def floor(api):
    return ok(api.get("/api/floor", headers=PIN))


def save(api, plan):
    return api.put("/api/floor", json=plan, headers=PIN)


def new_table(label="Terrace 1", **changes):
    return {"id": None, "label": label, "x": 300, "y": 300, "seats": 8, "shape": "long",
            "seating": "booth", "angle": 90} | changes


def test_the_floor_needs_the_pin(api):
    refused(api.get("/api/floor"), "bad_pin")
    refused(api.put("/api/floor", json={}), "bad_pin")


def test_the_demo_floor_has_every_seat_count(api):
    plan = floor(api)
    assert [table["label"] for table in plan["tables"]] == [f"Table {n}" for n in range(1, 7)]
    assert {table["seats"] for table in plan["tables"]} == {2, 4, 6, 8}
    assert plan["fixtures"]


def test_the_floor_shows_open_tables(api):
    open_table(api, 2)
    assert [table["id"] for table in floor(api)["tables"] if table["open"]] == [2]


def test_a_saved_floor_comes_back_the_same(api):
    plan = floor(api)
    plan |= {"style": "checks", "width": 1500, "height": 900,
             "fixtures": [{"kind": "wall", "x": 500, "y": 400, "w": 250, "h": 15, "angle": 45}]}
    plan["tables"][0] |= {"label": "Window seat", "seats": 6, "shape": "round", "x": 210, "angle": 315}
    assert ok(save(api, plan)) == floor(api) == plan | {"version": plan["version"] + 1}


def test_a_new_table_gets_its_own_qr_and_can_be_opened(api):
    plan = floor(api)
    plan["tables"].append(new_table())
    added = ok(save(api, plan))["tables"][-1]
    assert (added["id"], added["label"], added["seats"], added["open"]) == (7, "Terrace 1", 8, False)
    assert api.get("/api/tables/7/qr.png").status_code == 200
    open_table(api, 7)
    assert ok(api.get("/api/tables/7/public"))["table"] == "Terrace 1"


def test_a_removed_table_is_gone_and_its_number_is_not_used_again(api):
    plan = floor(api)
    plan["tables"].pop()
    plan = ok(save(api, plan))
    refused(api.get("/api/tables/6/public"), "not_found")
    refused(api.post("/api/tables/6/open", headers=PIN), "not_found")
    plan["tables"].append(new_table())
    assert ok(save(api, plan))["tables"][-1]["id"] == 7  # an old printed QR must not open another table


def test_an_open_table_cannot_be_removed(api):
    open_table(api, 3)
    before = floor(api)
    refused(save(api, before | {"tables": [t for t in before["tables"] if t["id"] != 3]}), "table_open")
    assert floor(api) == before


def test_moving_an_open_table_keeps_its_guests_and_orders(api):
    open_table(api)
    guest = join(api)
    ok(order(api, guest, FULL))
    plan = floor(api)
    plan["tables"][0] |= {"x": 700, "label": "Corner"}
    ok(save(api, plan))
    me = ok(api.get("/api/me", headers=guest))
    assert (me["table"], me["open"], len(me["orders"])) == ("Corner", True, 1)


def test_two_tables_cannot_share_a_name(api):
    plan = floor(api)
    plan["tables"].append(new_table(label="table 2"))
    refused(save(api, plan), "same_name")
    assert len(floor(api)["tables"]) == 6


@pytest.mark.parametrize("bad", [
    {"seats": 3}, {"shape": "star"}, {"seating": "floor"}, {"angle": 10}, {"label": " "}, {"x": 9000}, {"y": -100}])
def test_bad_tables_are_refused(api, bad):
    refused(save(api, floor(api) | {"tables": [new_table(**bad)]}), "bad_request")


@pytest.mark.parametrize("bad", [{"width": 100}, {"style": "lava"}, {"fixtures": [{"kind": "pool"}]}])
def test_bad_rooms_are_refused(api, bad):
    refused(save(api, floor(api) | bad), "bad_request")


def test_unknown_and_repeated_tables_are_refused(api):
    plan = floor(api)
    refused(save(api, plan | {"tables": [new_table(id=99)]}), "not_found")
    refused(save(api, plan | {"tables": [new_table("A", id=1), new_table("B", id=1)]}), "bad_request")
    assert floor(api) == plan


def test_a_database_from_before_the_floor_plan_gets_one(tmp_path, monkeypatch):
    import db
    monkeypatch.setattr("config.DB_PATH", tmp_path / "old.db")
    db.init()
    with sqlite3.connect(tmp_path / "old.db") as con:
        con.executescript("DROP TABLE places; DROP TABLE floor; INSERT INTO sessions (table_id) VALUES (4)")
    db.init()
    db.init()  # the second start must change nothing
    with sqlite3.connect(tmp_path / "old.db") as con:
        assert con.execute("SELECT COUNT(*) FROM places").fetchone()[0] == 6
        assert con.execute("SELECT COUNT(*) FROM sessions").fetchone()[0] == 1
