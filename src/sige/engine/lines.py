"""Reactive NPC lines, and the check that keeps them true to the game.

Lines written in the script are canon. On top of that an NPC can get one reactive line that
remembers what happened this run ("you did the report too?"). That line can come from Claude or
from a template, and it is only shown if it passes `validate`:

* every structured claim the generator makes must hold in the run's state, and
* a keyword guard reads the text itself, because a model can leave a false fact out of its
  claims and still say it. Mentioning the report when Nico never did it fails, unless the
  mention is negated ("you didn't even do the report").

If Claude's line fails, it gets one retry with the reasons; then the template line is used.
"""

from __future__ import annotations

import json
import re
import urllib.request
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any

NEG = {
    "didn't",
    "didnt",
    "not",
    "never",
    "wasn't",
    "wasnt",
    "won't",
    "without",
    "hindi",
    "di",
}  # "no" left out: "no way you did..." is surprise, not denial
BANNED = re.compile(r"\b(as an ai|language model|claude|chatgpt)\b", re.I)


@dataclass
class Facts:
    speaker: str
    favors: set[str] = field(default_factory=set)  # favors Nico actually did this run
    knows: set[str] = field(default_factory=set)  # who has heard Josh's secret by now
    stood_up: bool = False


@dataclass
class Candidate:
    text: str
    claims: list[dict[str, Any]] = field(default_factory=list)
    source: str = "template"


@dataclass
class Verdict:
    ok: bool
    reasons: list[str]


Rule = tuple[re.Pattern[str], Callable[[Facts], bool], str]
RULES: list[Rule] = [
    (re.compile(r"\bslides?\b", re.I), lambda f: "bea_slides" in f.favors, "Nico didn't make Bea's slides this run"),
    (re.compile(r"\breport\b", re.I), lambda f: "bea_report" in f.favors, "Nico didn't write the report this run"),
    (
        re.compile(r"milk ?teas?|\blibre\b|\btaro\b", re.I),
        lambda f: "libre_run" in f.favors,
        "Nico never bought the milk tea",
    ),
    (
        re.compile(r"festival eve|\bhappi\b|\bshirts?\b|logistics", re.I),
        lambda f: "org_night" in f.favors,
        "Nico never signed up for Festival Eve",
    ),
    (
        re.compile(r"\bcalc\b|\bcalc boy\b", re.I),
        lambda f: f.speaker in f.knows,
        "this person hasn't heard the Calc secret yet",
    ),
    (
        re.compile(r"stood (him|josh|you) up|didn't show|no-show", re.I),
        lambda f: f.stood_up,
        "Nico didn't stand Josh up",
    ),
]


def _negated(text: str, start: int) -> bool:
    """A negation word within the same clause, up to five words before the keyword."""
    clause = re.split(r"[.!?;,]", text[:start].lower())[-1]
    return any(w in NEG for w in re.findall(r"[\w']+", clause)[-5:])


def check_claim(c: Mapping[str, Any], f: Facts) -> str | None:
    kind, value = c.get("fact"), bool(c.get("value", True))
    if kind == "favor":
        truth = c.get("id") in f.favors
    elif kind == "knows":
        truth = c.get("who") in f.knows
    elif kind == "stood_up":
        truth = f.stood_up
    else:
        return f"unknown claim {kind!r}"
    return None if truth == value else f"claim {kind}:{c.get('id') or c.get('who') or ''} is {truth}, line says {value}"


def validate(cand: Candidate, f: Facts) -> Verdict:
    reasons: list[str] = []
    text = cand.text.strip()
    if not text or len(text) > 140 or "\n" in text:
        reasons.append("line must be one short sentence or two (max 140 chars)")
    if BANNED.search(text):
        reasons.append("breaks character")
    for c in cand.claims:
        r = check_claim(c, f)
        if r:
            reasons.append(r)
    for pat, holds, why in RULES:
        for m in pat.finditer(text):
            if _negated(text, m.start()):
                if holds(f):
                    reasons.append(f"denies something that happened: {m.group(0)!r}")
            elif not holds(f):
                reasons.append(f"{why} ({m.group(0)!r})")
            break
    return Verdict(not reasons, reasons)


T = Candidate
TEMPLATES: dict[str, list[tuple[list[dict[str, Any]], str]]] = {
    "bea": [
        (
            [{"fact": "favor", "id": "bea_slides"}, {"fact": "favor", "id": "bea_report"}],
            "Slides AND the report? I should be paying you. Seriously, what do you want?",
        ),
        ([{"fact": "favor", "id": "bea_slides"}], "Sensei showed your slides to the other classes. Just so you know."),
        ([], "Next time we group up, I'm calling dibs on you. For real work, not favors."),
    ],
    "marco": [
        ([{"fact": "knows", "who": "marco"}], "Calc boy hasn't said a word in the class chat. Did he leave?"),
        ([{"fact": "favor", "id": "libre_run"}], "Milk tea Monday again next week? Joke. ...Unless."),
        ([], "Sit with us at lunch, pre. No libre needed."),
    ],
    "kat": [
        ([{"fact": "knows", "who": "kat"}], "So... Calc 1, huh. I didn't tell anyone. Much."),
        ([{"fact": "favor", "id": "libre_run"}], "The taro was perfect, by the way. Good instincts."),
        ([], "You're quieter than the other two. I like that."),
    ],
    "paolo": [
        ([{"fact": "favor", "id": "libre_run"}], "Next libre's on me. Probably. Maybe."),
        ([], "You play rhythm games, pre? Kanto Arcade, sometime."),
    ],
    "ria": [
        ([{"fact": "favor", "id": "org_night"}], "Your happi came in! Medium, right? Otsukare in advance!"),
        ([], "The committee needs help again next month. No pressure!"),
    ],
    "ben": [([], "Head home early tonight, hijo. Get some rest.")],
}


def template_line(speaker: str, f: Facts) -> Candidate:
    for claims, text in TEMPLATES.get(speaker, [([], "...")]):
        cand = Candidate(text, [dict(c, value=True) for c in claims], "template")
        if validate(cand, f).ok:
            return cand
    return Candidate("...", [], "template")


Generator = Callable[[str, Facts, Sequence[str]], Candidate]
PERSONAS = {
    "bea": "Bea, Filipina scholarship student and Nico's Thermo groupmate, in three circles, a bit dramatic, calls people bestie once she likes them",
    "marco": "Marco, Japanese-Filipino classmate, loud center of the barkada, jokes a lot, calls Nico 'pre'",
    "kat": "Kat, Japanese-Filipino classmate, dry and observant, says less than she knows",
    "paolo": "Paolo, Filipino classmate who came to Japan for high school, laughs at everything",
    "ria": "Ria, Japanese second-year, logistics lead of the festival committee, upbeat and polite, says 'Otsukare!' and 'Mottainai!'",
    "ben": "Kuya Ben, Filipino clerk at the campus konbini, twenty years in Japan, kind, calls Nico 'hijo'",
}


def claude_generator(
    api_key: str, model: str = "claude-haiku-5-5", post: Callable[[str, dict[str, str], bytes], bytes] | None = None
) -> Generator:
    """Asks Claude for one line plus the claims it rests on. `post` is injectable for tests."""

    def http_post(url: str, headers: dict[str, str], body: bytes) -> bytes:
        req = urllib.request.Request(url, data=body, headers=headers, method="POST")  # noqa: S310 (fixed https URL)
        with urllib.request.urlopen(req, timeout=8) as r:  # noqa: S310 (fixed https URL)
            return bytes(r.read())

    send = post or http_post

    def gen(speaker: str, f: Facts, feedback: Sequence[str]) -> Candidate:
        facts = {
            "favors_nico_did": sorted(f.favors),
            "people_who_know_josh_failed_calc": sorted(f.knows),
            "nico_stood_josh_up": f.stood_up,
        }
        system = (
            "You write one line of dialogue for a character in a short game set at a university in Kitamori, a town north of Tokyo, among Filipino and Japanese-Filipino students. "
            "Write English sentences. Filipino terms are welcome as single words (pre, pare, hijo, Kuya, Manang, barkada, libre, lugaw, uy, grabe, sayang, ingat, baliw), "
            "and so are Japanese terms (sensei, senpai, konbini, okayu, daihen, hai, mottainai, otsukare, itadakimasu). "
            "Tagalog or Japanese grammar inside the sentence is not. "
            "Only mention things that are true in FACTS. Reply with JSON only: "
            '{"text": "...", "claims": [{"fact": "favor", "id": "...", "value": true} | {"fact": "knows", "who": "...", "value": true}]}'
        )
        user = f"CHARACTER: {PERSONAS.get(speaker, speaker)}\nFACTS: {json.dumps(facts)}\nThe character is talking to Nico on Friday. Max 120 characters."
        if feedback:
            user += "\nYour last line was rejected: " + "; ".join(feedback)
        body = json.dumps(
            {"model": model, "max_tokens": 200, "system": system, "messages": [{"role": "user", "content": user}]}
        ).encode()
        raw = send(
            "https://api.anthropic.com/v1/messages",
            {"x-api-key": api_key, "anthropic-version": "2023-06-01", "content-type": "application/json"},
            body,
        )
        msg = json.loads(raw)
        out = "".join(b.get("text", "") for b in msg.get("content", []) if b.get("type") == "text")
        out = re.sub(r"^```(?:json)?|```$", "", out.strip()).strip()
        data = json.loads(out)
        return Candidate(str(data.get("text", "")), list(data.get("claims", [])), "claude")

    return gen


def line_for(speaker: str, f: Facts, gen: Generator | None, tries: int = 2) -> tuple[Candidate, list[dict[str, Any]]]:
    log: list[dict[str, Any]] = []
    feedback: list[str] = []
    if gen is not None:
        for _ in range(tries):
            try:
                cand = gen(speaker, f, feedback)
            except Exception as e:  # network, quota, bad JSON: fall back, never break the game
                log.append({"source": "claude", "text": None, "ok": False, "reasons": [f"error: {type(e).__name__}"]})
                break
            v = validate(cand, f)
            log.append({"source": cand.source, "text": cand.text, "ok": v.ok, "reasons": v.reasons})
            if v.ok:
                return cand, log
            feedback = v.reasons
    cand = template_line(speaker, f)
    log.append({"source": "template", "text": cand.text, "ok": True, "reasons": []})
    return cand, log


def facts_for(speaker: str, derived: Mapping[str, Any], now: float) -> Facts:
    """Build the facts an NPC line is checked against, from a run's derived view at game time `now`."""
    favors = {b["id"] for b in derived["schedule"]["blocks"] if not b["mine"] and b["status"] == "kept"}
    knows = {
        n["id"] for n in derived["gossip"]["nodes"] if n.get("t") is not None and n["t"] <= now and n["id"] != "nico"
    }
    return Facts(speaker=speaker, favors=favors, knows=knows, stood_up=bool(derived["story"]["stood_up"]))
