"""Event-sourced run state.

A run is an append-only list of events. The state is a pure fold over them, and everything the
game shows (how blurry people are, what clashes, who heard the secret) is derived from that state
by the solver and the cascade. Replaying the same events with the same seed always gives the same
derived view, which is what /verify checks.
"""

from __future__ import annotations

import hashlib
import json
import random
import time
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from functools import lru_cache
from typing import Any

from .gossip import estimate, sample_cascade
from .schedule import Activity, Plan, plan_week
from .story import (
    ASKS,
    BASE,
    CHOICE_TIME,
    CHOICES,
    DAYS,
    DEADLINES,
    GROUPS,
    MAX_TRAVEL,
    NAMES,
    PLACES,
    SECRET_CHOICE,
    SECRET_SOURCES,
    TIES,
    TRAVEL,
    clock,
)

Event = Mapping[str, Any]


class EventError(ValueError):
    pass


@dataclass
class RunState:
    seed: int = 0
    choices: dict[str, int] = field(default_factory=dict)
    order: list[str] = field(default_factory=list)
    day: str = "Mon"
    sige: int = 0
    asks: int = 0
    yes_to: dict[str, int] = field(default_factory=dict)


def canonical(obj: Any) -> str:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def chain(prev: str, event: Event) -> str:
    body = {"seq": event["seq"], "type": event["type"], "data": event["data"]}
    return hashlib.sha256((prev + canonical(body)).encode()).hexdigest()


def check(state: RunState, etype: str, data: Mapping[str, Any]) -> None:
    """Reject events that could never happen in the game, before they are stored."""
    allowed = {"start": {"seed"}, "choice": {"id", "option"}, "day": {"day"}}.get(etype)
    if allowed is not None and set(data) != allowed:
        raise EventError(f"{etype} takes exactly {sorted(allowed)}")
    if etype == "start":
        if not isinstance(data.get("seed"), int):
            raise EventError("start needs an integer seed")
    elif etype == "choice":
        cid, opt = data.get("id"), data.get("option")
        if cid not in CHOICES:
            raise EventError(f"unknown choice {cid!r}")
        if not isinstance(opt, int) or isinstance(opt, bool) or opt not in CHOICES[cid]:  # True == 1 in Python
            raise EventError(f"choice {cid} has no option {opt!r}")
        if cid in state.choices:
            raise EventError(f"choice {cid} was already made")
    elif etype == "day":
        if data.get("day") not in DAYS:
            raise EventError("unknown day")
    else:
        raise EventError(f"unknown event type {etype!r}")


def apply(state: RunState, etype: str, data: Mapping[str, Any]) -> RunState:
    if etype == "start":
        state.seed = int(data["seed"])
    elif etype == "day":
        state.day = str(data["day"])
    elif etype == "choice":
        cid, opt = str(data["id"]), int(data["option"])
        state.choices[cid] = opt
        state.order.append(cid)
        if cid in ASKS:
            state.asks += 1
            if opt == 0:
                state.sige += 1
                who = ASKS[cid]
                for npc in GROUPS.get(who, [who]):
                    state.yes_to[npc] = state.yes_to.get(npc, 0) + 1
    return state


def fold(events: Iterable[Event]) -> RunState:
    state = RunState()
    for ev in events:
        apply(state, ev["type"], ev["data"])
    return state


def activities(state: RunState) -> list[Activity]:
    acts = list(BASE)
    for cid in state.order:
        acts.extend(CHOICES[cid][state.choices[cid]])
    return acts


@lru_cache(maxsize=8)
def _odds(t0: int, samples: int) -> dict[str, Any]:
    t1 = time.perf_counter()
    o = estimate(
        TIES, dict.fromkeys(SECRET_SOURCES, float(t0)), "josh", {k: float(v) for k, v in DEADLINES.items()}, n=samples
    )
    return {
        "by_9pm": round(o.by_deadline["by_9pm"], 3),
        "by_lugaw": round(o.by_deadline["by_lugaw"], 3),
        "ever": round(o.ever, 3),
        "median": clock(o.median_min) if o.median_min is not None else None,
        "via": [[NAMES.get(k, k), round(v, 3)] for k, v in o.via],
        "samples": o.samples,
        "ms": round((time.perf_counter() - t1) * 1000, 1),
    }


def gossip_view(state: RunState, samples: int = 2000) -> dict[str, Any]:
    edges = [[t.a, t.b, t.p] for t in TIES]
    if state.choices.get(SECRET_CHOICE) != 0:
        return {
            "told": False,
            "edges": edges,
            "nodes": [{"id": n, "name": NAMES[n], "t": None} for n in NAMES],
            "josh": None,
            "odds": None,
        }
    t0 = CHOICE_TIME[SECRET_CHOICE]
    spread = sample_cascade(TIES, dict.fromkeys(SECRET_SOURCES, float(t0)), random.Random(state.seed))
    nodes = [{"id": "nico", "name": "Nico", "t": t0 - 1, "clock": clock(t0), "via": None}]
    for n in NAMES:
        if n == "nico":
            continue
        tt = spread.times.get(n)
        par = spread.parent.get(n) or ("nico" if n in SECRET_SOURCES else None)
        nodes.append(
            {
                "id": n,
                "name": NAMES[n],
                "t": round(tt, 1) if tt is not None else None,
                "clock": clock(tt) if tt is not None else None,
                "via": par if tt is not None else None,
            }
        )
    josh_t = spread.times.get("josh")
    josh = None
    if josh_t is not None:
        path = ["nico"] + spread.path("josh")
        josh = {
            "t": round(josh_t, 1),
            "clock": clock(josh_t),
            "via": spread.parent.get("josh"),
            "path": path,
            "by_lugaw": josh_t <= DEADLINES["by_lugaw"],
        }
    return {"told": True, "at": t0, "edges": edges, "nodes": nodes, "josh": josh, "odds": _odds(t0, samples)}


def _span(a: Activity) -> str:
    def hour(m: int) -> str:
        h, mm = divmod(m % 1440, 60)
        return f"{h % 12 or 12}" + (f":{mm:02d}" if mm else "")

    return f"{hour(a.est)} to {hour(a.lft)}"


def explain(plan: Plan) -> list[dict[str, Any]]:
    out = []
    for c in plan.clashes:
        acts = [plan.by_id[i] for i in c.ids]
        if len(acts) == 2:
            a, b = sorted(acts, key=lambda x: (x.est, x.id))
            tau = TRAVEL(a.place, b.place)
            overlap = a.lft > b.est and b.lft > a.est
            gap = b.est - a.lft
            why = "They overlap" if overlap else f"There's {gap} min between them"
            text = (
                f"{a.label} is {clock(a.est)}-{clock(a.lft).split(' ')[1]} at {PLACES[a.place]}. {b.label} is {clock(b.est)}-{clock(b.lft).split(' ')[1]} "
                f"at {PLACES[b.place]}. {why}, and the trip takes {tau} min."
            )
            thought = f"{a.label[0].upper() + a.label[1:]}, {_span(a)}. {b.label[0].upper() + b.label[1:]}, {_span(b)}. {tau} minutes apart. Something has to give."
        else:
            text = "These can't all fit: " + ", ".join(f"{x.label} ({clock(x.est)})" for x in acts) + "."
            thought = "I said yes to too much. Something has to give."
        out.append(
            {
                "ids": c.ids,
                "labels": [x.label for x in acts],
                "drop": c.drop,
                "alt": c.alt,
                "text": text,
                "thought": thought,
            }
        )
    return out


def derive(state: RunState, samples: int = 2000) -> dict[str, Any]:
    t0 = time.perf_counter()
    acts = activities(state)
    plan = plan_week(acts, TRAVEL, MAX_TRAVEL)
    clash_ids = {i for c in plan.clashes for i in c.ids}
    blocks = []
    for a in acts:
        if a.id in plan.starts:
            status, start = "kept", plan.starts[a.id]
        elif a.want:
            status, start = "dropped", a.est
        else:
            status, start = "given_up", a.est
        blocks.append(
            {
                "id": a.id,
                "label": a.label,
                "owner": a.owner,
                "place": a.place,
                "start": start,
                "end": start + a.dur,
                "est": a.est,
                "lft": a.lft,
                "want": a.want,
                "mine": a.mine,
                "status": status,
                "clash": a.id in clash_ids,
            }
        )
    favor_min: dict[str, int] = {}
    for a in acts:
        if not a.mine and a.id in plan.starts:
            for npc in GROUPS.get(a.owner, [a.owner]):
                favor_min[npc] = favor_min.get(npc, 0) + a.dur
    fade = min(100, round(min(1.0, plan.lost_minutes / 300) * 55 + 8 * state.sige))
    blur = {npc: round(min(0.9, 0.18 * n + favor_min.get(npc, 0) / 600), 3) for npc, n in state.yes_to.items()}
    g0 = time.perf_counter()
    gossip = gossip_view(state, samples)
    gossip_ms = (time.perf_counter() - g0) * 1000
    stood_up = "fri_arcade" in plan.dropped_hard
    heard = bool(gossip["josh"] and gossip["josh"]["by_lugaw"])
    return {
        "fade": fade,
        "blur": blur,
        "sige": state.sige,
        "asks": state.asks,
        "lost_minutes": plan.lost_minutes,
        "schedule": {
            "blocks": blocks,
            "clashes": explain(plan),
            "dropped_wants": plan.dropped_wants,
            "given_up": plan.dropped_hard,
        },
        "gossip": gossip,
        "story": {"stood_up": stood_up, "josh_heard": heard, "bad_night": stood_up or heard},
        "perf": {
            "solve_ms": round(plan.ms, 2),
            "gossip_ms": round(gossip_ms, 2),
            "total_ms": round((time.perf_counter() - t0) * 1000, 2),
            **plan.stats.as_dict(),
        },
    }


def digest(derived: Mapping[str, Any]) -> str:
    """Hash of everything the game shows, without the timing numbers that change run to run."""
    g = dict(derived["gossip"])
    if g.get("odds"):
        g["odds"] = {k: v for k, v in g["odds"].items() if k != "ms"}
    body = {
        "fade": derived["fade"],
        "blur": derived["blur"],
        "schedule": derived["schedule"],
        "gossip": g,
        "story": derived["story"],
    }
    return hashlib.sha256(canonical(body).encode()).hexdigest()
