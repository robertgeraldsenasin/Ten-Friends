"""Throws random and malformed requests at every route. Any answer is fine except a 5xx."""

import json
import random
import urllib.error
import urllib.request
from typing import Any

WEIRD: list[Any] = [
    None,
    True,
    False,
    0,
    -1,
    1.5,
    2**63,
    -(2**70),
    float("1e308"),
    "",
    "x" * 300,
    "ñoño",
    "\U0001f600",
    [],
    {},
    [1, [2, [3]]],
    {"a": {"b": None}},
]
IDS = ["mon.josh", "mon.bea", "wed.ria", "fri.barkada", "nope", "", "../etc"]


def rand_value(rng: random.Random, depth: int = 0) -> Any:
    r = rng.random()
    if depth > 2 or r < 0.6:
        return rng.choice(WEIRD + IDS + [rng.randint(-5, 5)])
    if r < 0.8:
        return [rand_value(rng, depth + 1) for _ in range(rng.randint(0, 3))]
    return {
        rng.choice(["seq", "type", "data", "id", "option", "day", "seed", "x"]): rand_value(rng, depth + 1)
        for _ in range(rng.randint(0, 4))
    }


def rand_event(rng: random.Random) -> Any:
    if rng.random() < 0.3:
        return rand_value(rng)
    data = rng.choice(
        [
            {"id": rng.choice(IDS), "option": rand_value(rng)},
            {"day": rng.choice(["Mon", "Fri", "Xyz", 3])},
            rand_value(rng),
        ]
    )
    return {
        "seq": rng.choice([1, 2, 3, 0, -1, 10**12, "1", None, 1.0]),
        "type": rng.choice(["choice", "day", "start", "x", None]),
        "data": data,
    }


def send(base: str, method: str, path: str, body: bytes | None) -> int:
    req = urllib.request.Request(base + path, data=body, method=method, headers={"content-type": "application/json"})
    try:
        with urllib.request.urlopen(req) as r:
            return int(r.status)
    except urllib.error.HTTPError as e:
        return int(e.code)


def test_no_request_makes_the_server_fall_over(base: str) -> None:
    rng = random.Random(1234)
    rid = json.loads(
        urllib.request.urlopen(urllib.request.Request(base + "/api/runs", data=b"{}", method="POST")).read()
    )["run_id"]
    codes: dict[int, int] = {}
    for _ in range(1500):
        kind = rng.random()
        if kind < 0.55:
            path, body = (
                f"/api/runs/{rng.choice([rid, rid, 'zzz', '%00', rid + 'x'])}/events",
                json.dumps(rand_event(rng)).encode(),
            )
        elif kind < 0.65:
            path, body = (
                "/api/runs",
                rng.choice([json.dumps(rand_value(rng)).encode(), b"{not json", b"\xff\xfe", b"null"]),
            )
        elif kind < 0.8:
            q = rng.choice(["npc=bea", "npc=" + "x" * 50, "at=-1", "at=1e400", "at=", "npc=bea&at=6000", "at=%ff"])
            path, body = f"/api/runs/{rng.choice([rid, 'nope'])}/line?{q}", None
        else:
            path, body = (
                rng.choice(
                    [f"/api/runs/{rid}", f"/api/runs/{rid}/verify", "/api/stats", "/metrics", "/api/runs/" + "a" * 500]
                ),
                None,
            )
        method = "POST" if body is not None else rng.choice(["GET", "GET", "DELETE", "PUT"])
        code = send(base, method, path, body)
        codes[code] = codes.get(code, 0) + 1
        assert code < 500, (method, path, body[:200] if body else None)
    assert codes.get(200, 0) > 50 and codes.get(422, 0) > 100  # it did real work, and turned bad input away
    verify = json.loads(urllib.request.urlopen(base + f"/api/runs/{rid}/verify").read())
    assert verify["ok"]  # whatever got accepted still replays
