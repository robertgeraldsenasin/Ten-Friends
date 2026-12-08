"""Nico's week as a scheduling problem.

Every commitment is an activity with a duration, a time window and a place. Nico can be in one
place at a time, and moving between places takes time. Deciding whether a set of commitments fits
is single-machine scheduling with release times, deadlines and sequence-dependent setup times,
which is NP-hard in general, so it is solved exactly:

* A Simple Temporal Network (STN) keeps the hard bounds as an all-pairs shortest-path matrix.
  Each new constraint is folded in incrementally in O(n^2) instead of re-running Floyd-Warshall
  in O(n^3), and every changed cell goes on an undo trail so backtracking is cheap.
* Every pair of activities is a disjunction: "A, travel, then B" or "B, travel, then A".
  A backtracking search with forward checking picks the most constrained pair first.
* Parts of the week that cannot interact are split into components and solved separately.
* When the hard commitments cannot all fit, QuickXplain finds a minimal set that clashes.
* Nico's own wishes (lunch, drawing, sleep) are optional. Branch and bound keeps the set that
  saves the most of his own minutes.
"""

from __future__ import annotations

import time
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from itertools import combinations, permutations

INF = float("inf")
TravelFn = Callable[[str, str], int]


@dataclass(frozen=True)
class Activity:
    id: str
    label: str
    place: str
    dur: int  # minutes
    est: int  # earliest start, minutes since Monday 00:00
    lft: int  # latest finish
    owner: str = "nico"  # whose ask this is
    want: bool = False  # one of Nico's own wishes: kept only if it still fits
    mine: bool = True  # counts as Nico's own time, even when it is a hard plan
    priority: int = 0  # higher is harder to give up when a clash has to be broken


def travel_table(pairs: dict[tuple[str, str], int]) -> TravelFn:
    table = {frozenset(k): v for k, v in pairs.items()}

    def travel(a: str, b: str) -> int:
        return 0 if a == b else table[frozenset((a, b))]

    return travel


class STN:
    """Distance graph of a Simple Temporal Network, kept as all-pairs shortest paths.

    Point 0 is the origin. An edge u -> v with weight w means t_v - t_u <= w.
    """

    __slots__ = ("n", "d", "trail", "adds")

    def __init__(self, n: int) -> None:
        self.n = n
        self.d: list[list[float]] = [[0.0 if i == j else INF for j in range(n)] for i in range(n)]
        self.trail: list[tuple[int, int, float]] = []
        self.adds = 0

    def consistent_with(self, u: int, v: int, w: float) -> bool:
        return self.d[v][u] + w >= 0

    def entails(self, u: int, v: int, w: float) -> bool:
        return self.d[u][v] <= w

    def add(self, u: int, v: int, w: float) -> bool:
        """Tighten t_v - t_u <= w. Returns False (and changes nothing) if that makes a negative cycle."""
        d = self.d
        if d[u][v] <= w:
            return True
        if d[v][u] + w < 0:
            return False
        self.adds += 1
        n, trail = self.n, self.trail
        row_v = d[v][:]
        col_u = [d[i][u] for i in range(n)]
        for i in range(n):
            diu = col_u[i]
            if diu == INF:
                continue
            base = diu + w
            di = d[i]
            for j in range(n):
                rv = row_v[j]
                if rv == INF:
                    continue
                nv = base + rv
                if nv < di[j]:
                    trail.append((i, j, di[j]))
                    di[j] = nv
        return True

    def mark(self) -> int:
        return len(self.trail)

    def undo(self, m: int) -> None:
        d, trail = self.d, self.trail
        while len(trail) > m:
            i, j, old = trail.pop()
            d[i][j] = old

    def earliest(self, p: int) -> float:
        return -self.d[p][0]


def floyd_warshall_consistent(n: int, edges: Sequence[tuple[int, int, float]]) -> bool:
    """Reference check used by the benchmark: rebuild the whole matrix from scratch."""
    d = [[0.0 if i == j else INF for j in range(n)] for i in range(n)]
    for u, v, w in edges:
        d[u][v] = min(d[u][v], w)
    for k in range(n):
        dk = d[k]
        for i in range(n):
            dik = d[i][k]
            if dik == INF:
                continue
            di = d[i]
            for j in range(n):
                if dik + dk[j] < di[j]:
                    di[j] = dik + dk[j]
    return all(d[i][i] >= 0 for i in range(n))


@dataclass
class Stats:
    nodes: int = 0  # search nodes
    fits: int = 0  # feasibility questions asked
    memo_hits: int = 0
    components: int = 0
    stn_adds: int = 0

    def as_dict(self) -> dict[str, int]:
        return {
            "nodes": self.nodes,
            "fits": self.fits,
            "memo_hits": self.memo_hits,
            "components": self.components,
            "stn_adds": self.stn_adds,
        }


def components(acts: Sequence[Activity], max_travel: int) -> list[list[Activity]]:
    """Sweep line over time windows: activities whose windows (plus a trip) can't touch never interact."""
    groups: list[list[Activity]] = []
    cur: list[Activity] = []
    reach = -INF
    for a in sorted(acts, key=lambda a: (a.est, a.id)):
        if cur and a.est >= reach:
            groups.append(cur)
            cur = []
        cur.append(a)
        reach = max(reach, a.lft + max_travel)
    if cur:
        groups.append(cur)
    return groups


def solve_component(acts: Sequence[Activity], travel: TravelFn, stats: Stats) -> dict[str, int] | None:
    """Exact disjunctive temporal search. Returns earliest start times, or None if nothing fits."""
    n = len(acts)
    stn = STN(1 + 2 * n)

    def S(k: int) -> int:
        return 1 + 2 * k

    def E(k: int) -> int:
        return 2 + 2 * k

    for k, a in enumerate(acts):
        if a.est + a.dur > a.lft:
            return None
        ok = (
            stn.add(S(k), E(k), a.dur)
            and stn.add(E(k), S(k), -a.dur)
            and stn.add(S(k), 0, -a.est)
            and stn.add(0, E(k), a.lft)
        )
        if not ok:
            return None

    Pair = tuple[int, int, int]
    pairs: list[Pair] = [(i, j, travel(acts[i].place, acts[j].place)) for i, j in combinations(range(n), 2)]

    def options(p: Pair) -> tuple[tuple[int, int, float, int], tuple[int, int, float, int]]:
        i, j, tau = p  # first option: i finishes, travels, then j starts (and the reverse)
        return (S(j), E(i), float(-tau), i), (S(i), E(j), float(-tau), j)

    def search(open_pairs: list[Pair]) -> bool:
        stats.nodes += 1
        pick: Pair | None = None
        pick_opts: list[tuple[int, int, float, int]] = []
        rest: list[Pair] = []
        for p in open_pairs:
            o = options(p)
            if stn.entails(*o[0][:3]) or stn.entails(*o[1][:3]):
                continue
            feasible = [x for x in o if stn.consistent_with(*x[:3])]
            if not feasible:
                return False
            rest.append(p)
            if pick is None or len(feasible) < len(pick_opts):
                pick, pick_opts = p, feasible
        if pick is None:
            return True
        others = [p for p in rest if p is not pick]
        for u, v, w, _first in sorted(pick_opts, key=lambda x: acts[x[3]].est):
            m = stn.mark()
            if stn.add(u, v, w) and search(others):
                return True
            stn.undo(m)
        return False

    found = search(pairs)
    stats.stn_adds += stn.adds
    if not found:
        return None
    return {a.id: int(round(stn.earliest(S(k)))) for k, a in enumerate(acts)}


class Solver:
    def __init__(self, travel: TravelFn, max_travel: int) -> None:
        self.travel = travel
        self.max_travel = max_travel
        self.stats = Stats()
        self.memo: dict[frozenset[str], dict[str, int] | None] = {}

    def fit(self, acts: Sequence[Activity]) -> dict[str, int] | None:
        self.stats.fits += 1
        key = frozenset(a.id for a in acts)
        if key in self.memo:
            self.stats.memo_hits += 1
            return self.memo[key]
        starts: dict[str, int] = {}
        result: dict[str, int] | None = starts
        for comp in components(acts, self.max_travel):
            sub = solve_component(comp, self.travel, self.stats)
            if sub is None:
                result = None
                break
            starts.update(sub)
        self.memo[key] = result
        return result


def quickxplain(items: list[Activity], consistent: Callable[[list[Activity]], bool]) -> list[Activity]:
    """Junker's QuickXplain: a minimal subset of `items` that is inconsistent on its own."""

    def qx(base: list[Activity], delta: bool, cands: list[Activity]) -> list[Activity]:
        if delta and not consistent(base):
            return []
        if len(cands) == 1:
            return cands
        k = len(cands) // 2
        c1, c2 = cands[:k], cands[k:]
        d2 = qx(base + c1, True, c2)
        d1 = qx(base + d2, bool(d2), c1)
        return d1 + d2

    if consistent(items):
        return []
    return qx([], False, items)


@dataclass
class Clash:
    ids: list[str]
    drop: str  # what a people-pleaser gives up: his own plan first
    alt: str  # what he'd give up if he chose himself: someone else's ask first


@dataclass
class Plan:
    starts: dict[str, int]
    kept_wants: list[str]
    dropped_wants: list[str]
    dropped_hard: list[str]
    clashes: list[Clash]
    stats: Stats
    ms: float = 0.0
    lost_minutes: int = 0
    by_id: dict[str, Activity] = field(default_factory=dict)


def _keep_most_of_his_time(hard: list[Activity], wants: list[Activity], solver: Solver) -> list[Activity]:
    """Branch and bound over Nico's own wishes: keep the subset that fits and saves the most minutes."""
    w = sorted(wants, key=lambda a: (-a.dur, a.id))
    suffix = [0] * (len(w) + 1)
    for i in range(len(w) - 1, -1, -1):
        suffix[i] = suffix[i + 1] + w[i].dur
    best: list[Activity] = []
    best_val = -1

    def bb(i: int, chosen: list[Activity], val: int) -> None:
        nonlocal best, best_val
        if val + suffix[i] <= best_val:
            return
        if i == len(w):
            best, best_val = list(chosen), val
            return
        if solver.fit(hard + chosen + [w[i]]) is not None:
            chosen.append(w[i])
            bb(i + 1, chosen, val + w[i].dur)
            chosen.pop()
        bb(i + 1, chosen, val)

    bb(0, [], 0)
    return best


def _pleaser_key(a: Activity) -> tuple[bool, int, str]:
    return (not a.mine, a.priority, a.id)


def _self_key(a: Activity) -> tuple[bool, int, str]:
    return (a.mine, a.priority, a.id)


def plan_week(acts: Sequence[Activity], travel: TravelFn, max_travel: int) -> Plan:
    t0 = time.perf_counter()
    solver = Solver(travel, max_travel)
    hard = [a for a in acts if not a.want]
    wants = [a for a in acts if a.want]
    clashes: list[Clash] = []
    dropped_hard: list[Activity] = []
    while solver.fit(hard) is None:
        core = quickxplain(hard, lambda s: solver.fit(s) is not None)
        if not core:  # cannot happen when fit() said no, but never loop forever
            break
        drop = min(core, key=_pleaser_key)
        alt = min(core, key=_self_key)
        clashes.append(Clash([a.id for a in core], drop.id, alt.id))
        hard = [a for a in hard if a.id != drop.id]
        dropped_hard.append(drop)

    kept: list[Activity] = []
    for comp in components(hard + wants, max_travel):
        kept.extend(_keep_most_of_his_time([a for a in comp if not a.want], [a for a in comp if a.want], solver))

    starts = solver.fit(hard + kept) or {}
    kept_ids = {a.id for a in kept}
    dropped_wants = [a for a in wants if a.id not in kept_ids]
    lost = sum(a.dur for a in dropped_wants) + sum(a.dur for a in dropped_hard if a.mine)
    solver.stats.components = len(components(hard + kept, max_travel))
    return Plan(
        starts=starts,
        kept_wants=sorted(kept_ids),
        dropped_wants=[a.id for a in dropped_wants],
        dropped_hard=[a.id for a in dropped_hard],
        clashes=clashes,
        stats=solver.stats,
        ms=(time.perf_counter() - t0) * 1000,
        lost_minutes=lost,
        by_id={a.id: a for a in acts},
    )


def brute_force_fits(acts: Sequence[Activity], travel: TravelFn) -> bool:
    """Oracle for tests: try every order, start each activity as early as that order allows."""
    for order in permutations(acts):
        t = -INF
        prev: Activity | None = None
        ok = True
        for a in order:
            start = a.est if prev is None else max(a.est, t + travel(prev.place, a.place))
            if start + a.dur > a.lft:
                ok = False
                break
            t, prev = start + a.dur, a
        if ok:
            return True
    return not acts
