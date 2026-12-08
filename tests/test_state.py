import pytest

from sige.engine.state import EventError, chain, check, derive, digest, fold

YES = ["mon.josh", "mon.bea", "mon.barkada", "wed.bea", "wed.marco", "wed.ria", "wed.josh", "fri.barkada"]


def events(choices: list[tuple[str, int]], seed: int = 42) -> list[dict]:
    evs = [{"seq": 0, "type": "start", "data": {"seed": seed}}]
    evs += [{"seq": i + 1, "type": "choice", "data": {"id": c, "option": o}} for i, (c, o) in enumerate(choices)]
    return evs


def test_bad_events_are_rejected() -> None:
    st = fold(events([("mon.bea", 0)]))
    for etype, data in [
        ("choice", {"id": "mon.bea", "option": 0}),
        ("choice", {"id": "nope", "option": 0}),
        ("choice", {"id": "wed.ria", "option": 7}),
        ("choice", {"id": "wed.ria", "option": True}),
        ("teleport", {}),
    ]:
        with pytest.raises(EventError):
            check(st, etype, data)


def test_fade_climbs_with_every_sige_and_stays_zero_when_honest() -> None:
    fades = [derive(fold(events([(c, 0) for c in YES[:k]])), samples=200)["fade"] for k in range(1, len(YES) + 1)]
    assert fades == sorted(fades) and fades[-1] == 100
    assert derive(fold(events([(c, 1) for c in YES])), samples=200)["fade"] == 0


def test_replay_is_deterministic() -> None:
    evs = events([(c, 0) for c in YES], seed=9)
    assert digest(derive(fold(evs), samples=300)) == digest(derive(fold(evs), samples=300))


def test_different_seeds_can_send_the_secret_different_ways() -> None:
    paths = {
        tuple(
            (derive(fold(events([(c, 0) for c in YES], seed=s)), samples=100)["gossip"]["josh"] or {}).get("path", [])
        )
        for s in range(40)
    }
    assert len(paths) > 2


def test_hash_chain_detects_tampering() -> None:
    evs = events([("mon.bea", 0), ("mon.barkada", 0)])
    hashes, prev = [], "run1"
    for e in evs:
        prev = chain(prev, e)
        hashes.append(prev)
    evs[1]["data"]["option"] = 1
    assert chain("run1", evs[0]) == hashes[0] and chain(hashes[0], evs[1]) != hashes[1]
