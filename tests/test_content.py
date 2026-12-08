import copy
import json

from sige.engine.content import lint
from sige.engine.story import DEFAULT

WEEK = json.loads(DEFAULT.read_text(encoding="utf-8"))


def test_shipped_week_is_clean_and_every_beat_holds() -> None:
    report = lint(WEEK)
    assert report.problems == []
    assert report.beats and all(ok for _, ok, _ in report.beats), report.beats


def test_structural_mistakes_are_named() -> None:
    c = copy.deepcopy(WEEK)
    c["commitments"][0]["place"] = "mall"
    c["week"][0]["minutes"] = 999
    c["choices"]["wed.ria"]["options"]["0"] = ["org_nite"]
    c["ties"][0][2] = 1.5
    problems = " | ".join(lint(c).problems)
    for bit in ["unknown place 'mall'", "999 min doesn't fit", "unknown commitment 'org_nite'", "chance 1.5"]:
        assert bit in problems


def test_moving_festival_eve_later_breaks_the_clash_beat() -> None:
    c = copy.deepcopy(WEEK)
    org = next(o for o in c["commitments"] if o["id"] == "org_night")
    org["from"], org["until"] = "Fri 21:45", "Sat 00:45"  # after the arcade, with time to travel
    failed = [name for name, ok, _ in lint(c).beats if not ok]
    # the clash disappears, and so does two hours of the cost of saying yes to everything: both beats flag it
    assert failed == [
        "Festival Eve clashes with Josh, and a people-pleaser gives up Josh",
        "yes to everything costs him at least five hours of his own",
    ]
