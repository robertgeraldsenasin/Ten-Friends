import json
from pathlib import Path

from sige.engine.lines import Candidate, Facts, claude_generator, line_for, template_line, validate

CASES = json.loads((Path(__file__).parent / "data" / "lines_eval.json").read_text())


def facts(c: dict) -> Facts:
    return Facts(c["speaker"], set(c["favors"]), set(c["knows"]), bool(c.get("stood_up")))


def test_validator_quality_on_the_labelled_set() -> None:
    tp = fp = fn = tn = 0
    for c in CASES:
        ok = validate(Candidate(c["text"], c.get("claims", [])), facts(c)).ok
        bad, flagged = not c["expect"], not ok
        tp += bad and flagged
        fn += bad and not flagged
        fp += flagged and not bad
        tn += not bad and not flagged
    assert tp / (tp + fp) >= 0.9  # when it rejects a line, it is almost always right
    assert tp / (tp + fn) >= 0.8  # it catches most of the bad lines; implied facts still slip past


def test_templates_never_lie() -> None:
    for c in CASES:
        f = facts(c)
        assert validate(template_line(c["speaker"], f), f).ok


def test_claude_line_is_retried_then_accepted() -> None:
    replies = iter(
        [
            {"text": "Thanks for the report, bestie!", "claims": []},
            {"text": "Sensei loved your slides.", "claims": [{"fact": "favor", "id": "bea_slides", "value": True}]},
        ]
    )

    def fake_post(url: str, headers: dict, body: bytes) -> bytes:
        return json.dumps({"content": [{"type": "text", "text": json.dumps(next(replies))}]}).encode()

    cand, log = line_for("bea", Facts("bea", {"bea_slides"}), claude_generator("k", post=fake_post))
    assert cand.source == "claude" and cand.text == "Sensei loved your slides."
    assert [s["ok"] for s in log] == [False, True]


def test_api_failure_falls_back_to_a_template() -> None:
    def broken(url: str, headers: dict, body: bytes) -> bytes:
        raise TimeoutError

    cand, log = line_for("bea", Facts("bea", set()), claude_generator("k", post=broken))
    assert cand.source == "template" and log[0]["ok"] is False
