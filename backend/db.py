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


def init():
    with transaction() as con:
        for statement in SCHEMA.read_text().split(";"):
            con.execute(statement)
        if not con.execute("SELECT 1 FROM settings").fetchone():
            seed(con)
        if not con.execute("SELECT 1 FROM floor").fetchone():  # also a database from before the floor plan
            seed_floor(con)
