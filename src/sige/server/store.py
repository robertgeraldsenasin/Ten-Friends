"""Append-only event store. SQLite in WAL mode here; the interface is small enough to back with Postgres."""

from __future__ import annotations

import json
import sqlite3
import threading
import time
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any, Protocol

from ..engine.state import chain


class Conflict(Exception):
    """Someone else appended to this run first (optimistic concurrency)."""


class EventStore(Protocol):
    def create_run(self, seed: int) -> str: ...
    def events(self, run_id: str) -> list[dict[str, Any]]: ...
    def append(self, run_id: str, expected_seq: int, etype: str, data: dict[str, Any]) -> dict[str, Any]: ...
    def choice_stats(self) -> dict[str, dict[str, int]]: ...


SCHEMA = """
CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, seed INTEGER NOT NULL, created REAL NOT NULL);
CREATE TABLE IF NOT EXISTS events (
  run_id TEXT NOT NULL REFERENCES runs(id), seq INTEGER NOT NULL, type TEXT NOT NULL, data TEXT NOT NULL,
  hash TEXT NOT NULL, created REAL NOT NULL, PRIMARY KEY (run_id, seq));
CREATE INDEX IF NOT EXISTS events_type ON events(type);
"""


class SqliteStore:
    def __init__(self, path: str = "sige.db") -> None:
        self.path = path
        self._local = threading.local()
        with self._conn() as c:
            c.executescript(SCHEMA)

    @contextmanager
    def _conn(self) -> Iterator[sqlite3.Connection]:
        conn = getattr(self._local, "conn", None)
        if conn is None:
            conn = sqlite3.connect(self.path, timeout=5, isolation_level=None, check_same_thread=False)
            conn.execute("PRAGMA journal_mode=WAL")
            conn.execute("PRAGMA synchronous=NORMAL")
            self._local.conn = conn
        yield conn

    def create_run(self, seed: int) -> str:
        run_id = uuid.uuid4().hex[:12]
        with self._conn() as c:
            c.execute("BEGIN IMMEDIATE")
            c.execute("INSERT INTO runs VALUES (?,?,?)", (run_id, seed, time.time()))
            ev = {"seq": 0, "type": "start", "data": {"seed": seed}}
            c.execute(
                "INSERT INTO events VALUES (?,?,?,?,?,?)",
                (run_id, 0, "start", json.dumps(ev["data"]), chain(run_id, ev), time.time()),
            )
            c.execute("COMMIT")
        return run_id

    def events(self, run_id: str) -> list[dict[str, Any]]:
        with self._conn() as c:
            rows = c.execute(
                "SELECT seq, type, data, hash FROM events WHERE run_id=? ORDER BY seq", (run_id,)
            ).fetchall()
        return [{"seq": s, "type": t, "data": json.loads(d), "hash": h} for s, t, d, h in rows]

    def append(self, run_id: str, expected_seq: int, etype: str, data: dict[str, Any]) -> dict[str, Any]:
        with self._conn() as c:
            c.execute("BEGIN IMMEDIATE")
            try:
                row = c.execute(
                    "SELECT seq, hash FROM events WHERE run_id=? ORDER BY seq DESC LIMIT 1", (run_id,)
                ).fetchone()
                if row is None:
                    raise KeyError(run_id)
                if row[0] + 1 != expected_seq:
                    raise Conflict(f"expected seq {row[0] + 1}, got {expected_seq}")
                ev = {"seq": expected_seq, "type": etype, "data": data}
                h = chain(row[1], ev)
                c.execute(
                    "INSERT INTO events VALUES (?,?,?,?,?,?)",
                    (run_id, expected_seq, etype, json.dumps(data), h, time.time()),
                )
                c.execute("COMMIT")
            except Exception:
                c.execute("ROLLBACK")
                raise
        return {**ev, "hash": h}

    def choice_stats(self) -> dict[str, dict[str, int]]:
        with self._conn() as c:
            rows = c.execute(
                "SELECT json_extract(data,'$.id'), json_extract(data,'$.option'), COUNT(*) FROM events WHERE type='choice' GROUP BY 1, 2"
            ).fetchall()
        out: dict[str, dict[str, int]] = {}
        for cid, opt, n in rows:
            out.setdefault(str(cid), {})[str(opt)] = int(n)
        return out
