import json
import urllib.error
import urllib.request


def call(base: str, path: str, body: dict | None = None) -> tuple[int, dict]:
    req = urllib.request.Request(
        base + path,
        data=json.dumps(body).encode() if body is not None else None,
        method="POST" if body is not None else "GET",
        headers={"content-type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read())


def test_full_run_over_http(base: str) -> None:
    code, run = call(base, "/api/runs", {"seed": 3})
    assert code == 201 and run["seq"] == 0
    rid, seq = run["run_id"], 0
    for cid in ["mon.josh", "mon.bea", "mon.barkada", "wed.bea", "wed.marco", "wed.ria", "wed.josh", "fri.barkada"]:
        seq += 1
        code, r = call(
            base, f"/api/runs/{rid}/events", {"seq": seq, "type": "choice", "data": {"id": cid, "option": 0}}
        )
        assert code == 200 and r["seq"] == seq
    assert r["derived"]["fade"] == 100 and r["derived"]["story"]["stood_up"]
    assert call(base, f"/api/runs/{rid}/verify")[1]["ok"]
    code, ln = call(base, f"/api/runs/{rid}/line?npc=bea")
    assert code == 200 and "report" in ln["text"].lower()


def test_conflicts_and_bad_input(base: str) -> None:
    rid = call(base, "/api/runs", {})[1]["run_id"]
    assert (
        call(base, f"/api/runs/{rid}/events", {"seq": 1, "type": "choice", "data": {"id": "mon.bea", "option": 0}})[0]
        == 200
    )
    assert call(base, f"/api/runs/{rid}/events", {"seq": 1, "type": "day", "data": {"day": "Wed"}})[0] == 409
    assert (
        call(base, f"/api/runs/{rid}/events", {"seq": 2, "type": "choice", "data": {"id": "mon.bea", "option": 1}})[0]
        == 422
    )
    assert call(base, f"/api/runs/{rid}/events", {"seq": 2, "type": "nope", "data": {}})[0] == 422
    assert call(base, "/api/runs/doesnotexist")[0] == 404


def test_hostile_input_is_refused_cleanly(base: str) -> None:
    rid = call(base, "/api/runs", {})[1]["run_id"]
    big = {"seq": 1, "type": "choice", "data": {"id": "mon.bea", "option": 0, "pad": "x" * 20000}}
    assert call(base, f"/api/runs/{rid}/events", big)[0] == 413
    assert (
        call(
            base,
            f"/api/runs/{rid}/events",
            {"seq": 1, "type": "choice", "data": {"id": "mon.bea", "option": 0, "x": 1}},
        )[0]
        == 422
    )
    for at in ["soon", "nan", "1e99"]:
        assert call(base, f"/api/runs/{rid}/line?npc=bea&at={at}")[0] == 422


def test_stats_and_metrics(base: str) -> None:
    assert "mon.bea" in call(base, "/api/stats")[1]
    with urllib.request.urlopen(base + "/metrics") as r:
        assert b"sige_requests_total" in r.read()
