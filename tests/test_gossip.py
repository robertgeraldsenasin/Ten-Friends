import random

from sige.engine.gossip import Tie, estimate, exact_reach, sample_cascade
from sige.engine.story import TIES

SMALL = [Tie("s", "a", 0.6, 30), Tie("a", "t", 0.5, 60), Tie("s", "b", 0.4, 20), Tie("b", "t", 0.7, 40)]


def test_same_seed_same_week() -> None:
    a = sample_cascade(TIES, {"marco": 0.0}, random.Random(5))
    b = sample_cascade(TIES, {"marco": 0.0}, random.Random(5))
    assert a.times == b.times and a.parent == b.parent


def test_heard_times_never_go_backwards_along_a_path() -> None:
    for seed in range(200):
        s = sample_cascade(TIES, {"marco": 0.0, "kat": 0.0}, random.Random(seed))
        for node, par in s.parent.items():
            if par is not None:
                assert s.times[node] > s.times[par]


def test_monte_carlo_matches_exact_reach() -> None:
    exact = exact_reach(SMALL, ["s"], "t")
    mc = estimate(SMALL, {"s": 0.0}, "t", {"any": 1e12}, n=6000, seed=11).ever
    sigma = (exact * (1 - exact) / 6000) ** 0.5
    assert abs(mc - exact) < 4 * sigma
