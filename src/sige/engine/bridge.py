"""Run the engine without the HTTP server: JSON in, JSON out.

The browser build loads this through Pyodide, so the same Python that runs on the server runs in
the page. The server builds its responses with `make_view` too, so the two can't drift apart.
"""

from __future__ import annotations

import json
import os
from typing import Any

from .lines import facts_for, line_for
from .state import EventError, chain, check, derive, digest, fold
from .story import t as at


def make_view(run_id: str, events: list[dict[str, Any]], derived: dict[str, Any]) -> dict[str, Any]:
    return {
        "run_id": run_id,
        "seq": events[-1]["seq"],
        "hash": events[-1]["hash"],
        "derived": derived,
        "log": [{"seq": e["seq"], "type": e["type"], "data": e["data"], "hash": e["hash"][:8]} for e in events[-6:]],
    }


class StaleSeq(Exception):
    pass


class LocalRun:
    """An in-memory run that follows the same rules as the server's event store."""

    def __init__(self, run_id: str, seed: int) -> None:
        self.run_id = run_id
        self.events: list[dict[str, Any]] = []
        self._append("start", {"seed": seed})

    def _append(self, etype: str, data: dict[str, Any]) -> None:
        ev: dict[str, Any] = {"seq": len(self.events), "type": etype, "data": data}
        ev["hash"] = chain(self.events[-1]["hash"] if self.events else self.run_id, ev)
        self.events.append(ev)

    def append(self, seq: int, etype: str, data: dict[str, Any]) -> None:
        if seq != len(self.events):
            raise StaleSeq(f"expected seq {len(self.events)}, got {seq}")
        check(fold(self.events), etype, data)
        self._append(etype, data)


RUNS: dict[str, LocalRun] = {}
SAMPLES = 1000  # fewer Monte Carlo samples in the browser: about +-1.5 points instead of +-1


def _view(run: LocalRun) -> dict[str, Any]:
    return make_view(run.run_id, run.events, derive(fold(run.events), SAMPLES))


def call(name: str, args_json: str) -> str:
    """Single entry point for JavaScript. Errors come back as {"error", "status"} instead of exceptions."""
    a = json.loads(args_json or "{}")
    try:
        if name == "new_run":
            seed = a.get("seed")
            if not isinstance(seed, int) or seed <= 0:
                seed = int.from_bytes(os.urandom(4), "big") >> 1
            fresh = LocalRun("local-" + os.urandom(4).hex(), seed)
            RUNS[fresh.run_id] = fresh
            return json.dumps(_view(fresh))
        run = RUNS.get(str(a.get("run_id")))
        if run is None:
            return json.dumps({"error": "no such run", "status": 404})
        if name == "event":
            run.append(int(a["seq"]), str(a["type"]), dict(a["data"]))
            return json.dumps(_view(run))
        if name == "view":
            return json.dumps(_view(run))
        if name == "line":
            npc = str(a.get("npc", ""))
            d = derive(fold(run.events), SAMPLES)
            cand, log = line_for(npc, facts_for(npc, d, float(a.get("at", at("Fri", "18:00")))), None)
            return json.dumps({"npc": npc, "text": cand.text, "source": cand.source, "log": log})
        if name == "verify":
            prev, ok = run.run_id, True
            for e in run.events:
                ok = ok and chain(prev, e) == e["hash"]
                prev = e["hash"]
            d1, d2 = digest(derive(fold(run.events), SAMPLES)), digest(derive(fold(run.events), SAMPLES))
            return json.dumps({"ok": ok and d1 == d2, "events": len(run.events), "chain_ok": ok, "digest": d1[:16]})
        return json.dumps({"error": f"unknown call {name}", "status": 400})
    except StaleSeq as e:
        return json.dumps({"error": str(e), "status": 409})
    except (EventError, KeyError, ValueError, TypeError) as e:
        return json.dumps({"error": str(e), "status": 422})
