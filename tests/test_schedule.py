import random

from sige.engine.schedule import (
    STN,
    Activity,
    Solver,
    brute_force_fits,
    components,
    floyd_warshall_consistent,
    plan_week,
    quickxplain,
    travel_table,
)
from sige.engine.story import BASE, CHOICES, MAX_TRAVEL, TRAVEL

PLACES = ["a", "b", "c"]
T = travel_table({("a", "b"): 20, ("a", "c"): 35, ("b", "c"): 15})


def random_acts(rng: random.Random, n: int) -> list[Activity]:
    acts = []
    for k in range(n):
        dur = rng.randint(20, 90)
        est = rng.randint(0, 300)
        slack = rng.choice([0, 10, 40, 120, 240])
        acts.append(Activity(f"x{k}", f"x{k}", rng.choice(PLACES), dur, est, est + dur + slack))
    return acts


def test_incremental_stn_matches_floyd_warshall() -> None:
    rng = random.Random(1)
    for _ in range(300):
        n = rng.randint(2, 7)
        stn, edges, ok = STN(n), [], True
        for _ in range(rng.randint(1, 14)):
            u, v = rng.sample(range(n), 2)
            w = float(rng.randint(-30, 40))
            edges.append((u, v, w))
            if ok:
                ok = stn.add(u, v, w)
            assert ok == floyd_warshall_consistent(n, edges)
            if not ok:
                break


def test_undo_restores_matrix_exactly() -> None:
    stn = STN(5)
    stn.add(0, 1, 10)
    snapshot = [row[:] for row in stn.d]
    m = stn.mark()
    stn.add(1, 2, 5)
    stn.add(2, 3, -2)
    stn.undo(m)
    assert stn.d == snapshot


def test_solver_agrees_with_brute_force_oracle() -> None:
    rng = random.Random(7)
    for _ in range(600):
        acts = random_acts(rng, rng.randint(1, 6))
        got = Solver(T, 35).fit(acts)
        assert (got is not None) == brute_force_fits(acts, T)
        if got is not None:  # the schedule it returns really works: windows, durations, no overlap, travel
            order = sorted(acts, key=lambda a: got[a.id])
            for a in acts:
                assert a.est <= got[a.id] and got[a.id] + a.dur <= a.lft
            for p, q in zip(order, order[1:], strict=False):
                assert got[p.id] + p.dur + T(p.place, q.place) <= got[q.id]


def test_quickxplain_is_minimal() -> None:
    rng = random.Random(3)
    found = 0
    for _ in range(300):
        acts = random_acts(rng, 6)
        s = Solver(T, 35)
        if s.fit(acts) is not None:
            continue
        core = quickxplain(acts, lambda xs, s=s: s.fit(xs) is not None)
        assert core and s.fit(core) is None
        for a in core:
            assert s.fit([b for b in core if b is not a]) is not None
        found += 1
    assert found > 20


def test_components_split_only_independent_parts() -> None:
    a = Activity("a", "a", "a", 30, 0, 60)
    b = Activity("b", "b", "b", 30, 500, 600)
    c = Activity("c", "c", "a", 30, 40, 100)
    groups = components([a, b, c], 35)
    assert sorted(len(g) for g in groups) == [1, 2]


def week(choices: dict[str, int]) -> list[Activity]:
    acts = list(BASE)
    for cid, opt in choices.items():
        acts += CHOICES[cid][opt]
    return acts


def test_saying_yes_to_everything_costs_nico_his_own_week() -> None:
    plan = plan_week(
        week({"mon.josh": 0, "mon.bea": 0, "mon.barkada": 0, "wed.bea": 0, "wed.ria": 0}), TRAVEL, MAX_TRAVEL
    )
    assert sorted(plan.dropped_wants) == ["mon_draw", "mon_lunch", "wed_draw"]
    assert [c.ids for c in plan.clashes] == [["fri_arcade", "org_night"]] or [sorted(c.ids) for c in plan.clashes] == [
        ["fri_arcade", "org_night"]
    ]
    assert plan.clashes[0].drop == "fri_arcade" and plan.clashes[0].alt == "org_night"
    assert plan.lost_minutes == 345


def test_honest_week_keeps_everything() -> None:
    plan = plan_week(
        week({"mon.josh": 1, "mon.bea": 1, "mon.barkada": 1, "wed.bea": 1, "wed.ria": 1}), TRAVEL, MAX_TRAVEL
    )
    assert plan.dropped_wants == [] and plan.clashes == [] and plan.lost_minutes == 0
