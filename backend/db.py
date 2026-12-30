"""SQLite connection and first-run setup."""
import sqlite3
from contextlib import closing, contextmanager
from pathlib import Path

import config
from seed import seed, seed_floor

SCHEMA = Path(__file__).with_name("schema.sql")


@contextmanager
def transaction():
    """Commit everything in the block, or nothing if it raises.

    ponytail: every request takes the write lock in turn, which is what makes stock
    and payments safe. Fine for one restaurant; give reads a plain BEGIN if it gets slow.
    """
    with closing(sqlite3.connect(config.DB_PATH, timeout=10, isolation_level=None)) as con, con:
        con.row_factory = sqlite3.Row
        con.execute("PRAGMA foreign_keys = ON")
        con.execute("BEGIN IMMEDIATE")
        yield con


def add_missing_columns(con):
    """Bring a database from an older version up to schema.sql. A new column needs a default or allows NULL."""
    with closing(sqlite3.connect(":memory:")) as fresh:
        fresh.executescript(SCHEMA.read_text())
        for (table,) in fresh.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall():
            have = {row["name"] for row in con.execute(f"PRAGMA table_info({table})")}
            for _, name, kind, not_null, default, _ in fresh.execute(f"PRAGMA table_info({table})").fetchall():
                if name not in have:
                    con.execute(f"ALTER TABLE {table} ADD COLUMN {name} {kind}"
                                + (" NOT NULL" if not_null else "") + (f" DEFAULT {default}" if default else ""))


def init():
    with transaction() as con:
        for statement in SCHEMA.read_text().split(";"):
            con.execute(statement)
        add_missing_columns(con)
        if not con.execute("SELECT 1 FROM settings").fetchone():
            seed(con)
        con.execute("INSERT OR IGNORE INTO categories (name) SELECT category FROM menu_items WHERE active ORDER BY id")
        con.execute("UPDATE menu_items SET category = (SELECT name FROM categories WHERE name = category) WHERE active")
        if not con.execute("SELECT 1 FROM floor").fetchone():  # also a database from before the floor plan
            seed_floor(con)
