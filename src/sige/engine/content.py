"""Checks an edited week.json before it ships.

First the structure (unknown places, windows too short for their activity, choices pointing at
commitments that don't exist, ties to nobody). Then the story beats: each beat is a set of
choices and what the writer expects to happen, played through the real solver and cascade. A beat
like "Festival Eve clashes with Josh" fails the build if someone moves Festival Eve to 10pm.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from .gossip import estimate
from .schedule import plan_week
from .story import World, load, when


@dataclass
class Report:
    problems: list[str] = field(default_factory=list)
    beats: list[tuple[str, bool, str]] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not self.problems and all(ok for _, ok, _ in self.beats)


def _time_ok(s: Any) -> bool:
    try:
        when(str(s))
        return True
    except (ValueError, IndexError):
        return False


def structure(c: dict[str, Any]) -> list[str]:
    p: list[str] = []
    places = set(c.get("places", {}))
    pairs = {frozenset((a, b)) for a, b, _ in c.get("travel_minutes", [])}
    for a in sorted(places):
        for b in sorted(places):
            if a < b and frozenset((a, b)) not in pairs:
                p.append(f"no travel time between {a} and {b}")
    seen: set[str] = set()
    for section in ("week", "commitments"):
        for o in c.get(section, []):
            i = str(o.get("id"))
            if i in seen:
                p.append(f"duplicate id {i}")
            seen.add(i)
            if o.get("place") not in places:
                p.append(f"{i}: unknown place {o.get('place')!r}")
            if not (_time_ok(o.get("from")) and _time_ok(o.get("until"))):
                p.append(f"{i}: times must look like 'Fri 19:00'")
            elif when(o["from"]) + int(o.get("minutes", 0)) > when(o["until"]):
                p.append(f"{i}: {o.get('minutes')} min doesn't fit between {o['from']} and {o['until']}")
    commitments = {str(o.get("id")) for o in c.get("commitments", [])}
    people = set(c.get("names", {})) | set(c.get("groups", {}))
    for cid, ch in c.get("choices", {}).items():
        opts = ch.get("options", {})
        if ch.get("asked_by") and set(opts) != {"0", "1"}:
            p.append(f"{cid}: an ask needs exactly option 0 (sige lang) and option 1")
        if ch.get("asked_by") and ch["asked_by"] not in people:
            p.append(f"{cid}: asked_by {ch['asked_by']!r} isn't anyone in names or groups")
        if not _time_ok(ch.get("at")):
            p.append(f"{cid}: 'at' must look like 'Wed 12:40'")
        for k, ids in opts.items():
            for i in ids:
                if i not in commitments:
                    p.append(f"{cid} option {k}: unknown commitment {i!r}")
    nodes = set(c.get("names", {}))
    for a, b, chance, mean in c.get("ties", []):
        if a not in nodes or b not in nodes:
            p.append(f"tie {a}-{b}: someone isn't in names")
        if not 0 < chance <= 1:
            p.append(f"tie {a}-{b}: chance {chance} must be above 0 and at most 1")
        if mean <= 0:
            p.append(f"tie {a}-{b}: mean delay must be positive")
    s = c.get("secret", {})
    if s.get("choice") not in c.get("choices", {}):
        p.append("secret.choice isn't one of the choices")
    p += [f"secret told to {n!r}, who isn't in names" for n in s.get("told_to", []) if n not in nodes]
    return p


def play_beats(world: World, samples: int = 2000) -> list[tuple[str, bool, str]]:
    out = []
    for beat in world.raw.get("beats", []):
        acts = list(world.base)
        for cid, opt in beat["choices"].items():
            acts += world.choices[cid][int(opt)]
        plan = plan_week(acts, world.travel, world.max_travel)
        e, fails = beat["expect"], []
        lost = set(plan.dropped_wants) | set(plan.dropped_hard)
        fails += [f"{i} should be lost, but it still fits" for i in e.get("dropped", []) if i not in lost]
        fails += [f"{i} should fit, but it's lost" for i in e.get("kept", []) if i in lost]
        if "clash" in e and not any(sorted(c.ids) == sorted(e["clash"]) for c in plan.clashes):
            fails.append(f"expected {e['clash']} to clash; clashes were {[c.ids for c in plan.clashes]}")
        if "drop" in e and e["drop"] not in plan.dropped_hard:
            fails.append(f"expected {e['drop']} to be given up; given up: {plan.dropped_hard}")
        if "clashes" in e and len(plan.clashes) != e["clashes"]:
            fails.append(f"expected {e['clashes']} clashes, got {len(plan.clashes)}")
        if "lost_minutes" in e and plan.lost_minutes != e["lost_minutes"]:
            fails.append(f"expected {e['lost_minutes']} min lost, got {plan.lost_minutes}")
        if "lost_at_least" in e and plan.lost_minutes < e["lost_at_least"]:
            fails.append(f"expected at least {e['lost_at_least']} min lost, got {plan.lost_minutes}")
        if "josh_odds_between" in e:
            lo, hi = e["josh_odds_between"]
            t0 = float(world.choice_time[world.secret_choice])
            odds = estimate(
                world.ties,
                dict.fromkeys(world.secret_sources, t0),
                "josh",
                {"d": float(world.deadlines["by_lugaw"])},
                n=samples,
            )
            if not lo <= odds.by_deadline["d"] <= hi:
                fails.append(
                    f"Josh hears by the deadline in {odds.by_deadline['d']:.0%} of weeks, expected {lo:.0%} to {hi:.0%}"
                )
        out.append((str(beat["name"]), not fails, "; ".join(fails) or f"ok, {plan.lost_minutes} min of his own lost"))
    return out


def lint(content: dict[str, Any]) -> Report:
    problems = structure(content)
    if problems:
        return Report(problems=problems)
    return Report(beats=play_beats(load(content)))
