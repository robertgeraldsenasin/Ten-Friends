"""The content the engine reasons about, loaded from week.json.

Nico's week, what each choice commits him to, and who talks to whom are data, so a writer can
change the story without touching the solver. `python -m sige lint-content` checks an edited file
and plays its story beats through the engine. Times in the file are "Day HH:MM"; inside the engine
they are minutes since Monday 00:00.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from .gossip import Tie
from .schedule import Activity, TravelFn, travel_table

DAY = 1440
DAYS = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
DEFAULT = Path(__file__).with_name("week.json")


def t(day: str, hhmm: str) -> int:
    h, m = hhmm.split(":")
    return DAYS.index(day) * DAY + int(h) * 60 + int(m)


def when(s: str) -> int:
    day, hhmm = s.split()
    return t(day, hhmm)


def clock(minute: float) -> str:
    m = int(round(minute))
    d, r = divmod(m, DAY)
    h, mm = divmod(r, 60)
    return f"{DAYS[d % 7]} {h % 12 or 12}:{mm:02d}{'am' if h < 12 else 'pm'}"


def activity(o: dict[str, Any]) -> Activity:
    return Activity(
        o["id"], o["label"], o["place"], int(o["minutes"]), when(o["from"]), when(o["until"]),
        owner=o.get("owner", "nico"), want=bool(o.get("want", False)), mine=bool(o.get("mine", True)),
        priority=int(o.get("priority", 0)),
    )  # fmt: skip


@dataclass
class World:
    raw: dict[str, Any]
    places: dict[str, str]
    travel_min: dict[tuple[str, str], int]
    travel: TravelFn
    max_travel: int
    base: list[Activity]
    choices: dict[str, dict[int, list[Activity]]]
    asks: dict[str, str]
    groups: dict[str, list[str]]
    choice_time: dict[str, int]
    secret_choice: str
    secret_sources: list[str]
    ties: list[Tie]
    names: dict[str, str]
    deadlines: dict[str, int]


def load(content: dict[str, Any]) -> World:
    travel_min = {(a, b): int(m) for a, b, m in content["travel_minutes"]}
    commitments = {o["id"]: activity(o) for o in content["commitments"]}
    ch = content["choices"]
    return World(
        raw=content,
        places=dict(content["places"]),
        travel_min=travel_min,
        travel=travel_table(travel_min),
        max_travel=max(travel_min.values()),
        base=[activity(o) for o in content["week"]],
        choices={
            cid: {int(k): [commitments[i] for i in ids] for k, ids in c["options"].items()} for cid, c in ch.items()
        },
        asks={cid: c["asked_by"] for cid, c in ch.items() if c.get("asked_by")},
        groups={k: list(v) for k, v in content["groups"].items()},
        choice_time={cid: when(c["at"]) for cid, c in ch.items()},
        secret_choice=content["secret"]["choice"],
        secret_sources=list(content["secret"]["told_to"]),
        ties=[Tie(a, b, float(p), float(m)) for a, b, p, m in content["ties"]],
        names=dict(content["names"]),
        deadlines={k: when(v) for k, v in content["secret"]["deadlines"].items()},
    )


def load_file(path: Path | str = DEFAULT) -> World:
    return load(json.loads(Path(path).read_text(encoding="utf-8")))


WORLD = load_file()
PLACES, TRAVEL_MIN, TRAVEL, MAX_TRAVEL = WORLD.places, WORLD.travel_min, WORLD.travel, WORLD.max_travel
BASE, CHOICES, ASKS, GROUPS, CHOICE_TIME = WORLD.base, WORLD.choices, WORLD.asks, WORLD.groups, WORLD.choice_time
SECRET_CHOICE, SECRET_SOURCES, TIES, NAMES, DEADLINES = (
    WORLD.secret_choice, WORLD.secret_sources, WORLD.ties, WORLD.names, WORLD.deadlines,
)  # fmt: skip
