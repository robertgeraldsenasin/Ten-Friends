import json

from sige.engine.bridge import call
from sige.engine.state import derive, digest, fold

YES = ["mon.josh", "mon.bea", "mon.barkada", "wed.bea", "wed.marco", "wed.ria", "wed.josh", "fri.barkada"]


def c(name: str, **kw: object) -> dict:
    return json.loads(call(name, json.dumps(kw)))


def test_browser_engine_plays_a_whole_run_like_the_server() -> None:
    run = c("new_run", seed=42)
    rid = run["run_id"]
    for seq, cid in enumerate(YES, 1):
        run = c("event", run_id=rid, seq=seq, type="choice", data={"id": cid, "option": 0})
    d = run["derived"]
    assert d["fade"] == 100 and d["story"]["bad_night"] and run["seq"] == len(YES)
    assert c("verify", run_id=rid)["ok"]
    assert "report" in c("line", run_id=rid, npc="bea")["text"].lower()


def test_same_answers_as_a_plain_derive() -> None:
    run = c("new_run", seed=7)
    rid = run["run_id"]
    for seq, cid in enumerate(YES[:6], 1):
        run = c("event", run_id=rid, seq=seq, type="choice", data={"id": cid, "option": seq % 2})
    events = [{"seq": 0, "type": "start", "data": {"seed": 7}}] + [
        {"seq": i, "type": "choice", "data": {"id": cid, "option": i % 2}} for i, cid in enumerate(YES[:6], 1)
    ]
    assert digest(run["derived"]) == digest(derive(fold(events), 1000))


def test_errors_come_back_as_data() -> None:
    rid = c("new_run", seed=1)["run_id"]
    assert c("event", run_id=rid, seq=5, type="day", data={"day": "Mon"})["status"] == 409
    assert c("event", run_id=rid, seq=1, type="choice", data={"id": "nope", "option": 0})["status"] == 422
    assert c("view", run_id="missing")["status"] == 404
