"""How a secret moves through Nico's class.

The model is the continuous-time independent cascade. Each tie between two people carries a
chance that the secret passes along it at all, and a mean delay before it does. One playthrough
samples every tie once from a seeded generator (both directions, in a fixed order, so a seed
always replays the same week). Given the sample, the time each person hears the secret is a
shortest path from the people Nico told, found with Dijkstra.

Monte Carlo over many samples gives the odds the X-ray shows, such as the chance Josh hears
before 2am. For small graphs the exact reach probability can be computed by enumerating every
live/dead combination of ties; the tests use that as an oracle for the sampler.
"""

from __future__ import annotations

import heapq
import random
import statistics
from collections import Counter
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from itertools import product


@dataclass(frozen=True)
class Tie:
    a: str
    b: str
    p: float  # chance it passes along this tie at all (per direction)
    mean_min: float  # mean delay in minutes when it does


@dataclass
class Spread:
    times: dict[str, float]
    parent: dict[str, str | None]

    def path(self, target: str) -> list[str]:
        if target not in self.times:
            return []
        out: list[str] = []
        node: str | None = target
        while node is not None:
            out.append(node)
            node = self.parent.get(node)
        return out[::-1]


def _sample_adjacency(ties: Sequence[Tie], rng: random.Random) -> dict[str, list[tuple[str, float]]]:
    adj: dict[str, list[tuple[str, float]]] = {}
    for t in sorted(ties, key=lambda t: (t.a, t.b)):
        for u, v in ((t.a, t.b), (t.b, t.a)):
            live = rng.random() < t.p
            delay = rng.expovariate(1.0 / t.mean_min)  # always drawn, so the stream stays aligned
            if live:
                adj.setdefault(u, []).append((v, delay))
    return adj


def sample_cascade(ties: Sequence[Tie], sources: dict[str, float], rng: random.Random) -> Spread:
    adj = _sample_adjacency(ties, rng)
    times: dict[str, float] = {}
    parent: dict[str, str | None] = {}
    heap: list[tuple[float, str, str | None]] = [(t0, s, None) for s, t0 in sorted(sources.items())]
    heapq.heapify(heap)
    while heap:
        t, node, par = heapq.heappop(heap)
        if node in times:
            continue
        times[node] = t
        parent[node] = par
        for nxt, delay in adj.get(node, []):
            if nxt not in times:
                heapq.heappush(heap, (t + delay, nxt, node))
    return Spread(times, parent)


@dataclass
class Odds:
    by_deadline: dict[str, float]
    ever: float
    median_min: float | None
    via: list[tuple[str, float]]  # last messenger before the target, with share of runs
    samples: int


def estimate(
    ties: Sequence[Tie],
    sources: dict[str, float],
    target: str,
    deadlines: dict[str, float],
    n: int = 2000,
    seed: int = 7,
) -> Odds:
    rng = random.Random(seed)
    hits = dict.fromkeys(deadlines, 0)
    times: list[float] = []
    via: Counter[str] = Counter()
    for _ in range(n):
        s = sample_cascade(ties, sources, rng)
        t = s.times.get(target)
        if t is None:
            continue
        times.append(t)
        via[s.parent.get(target) or "?"] += 1
        for k, dl in deadlines.items():
            if t <= dl:
                hits[k] += 1
    return Odds(
        by_deadline={k: v / n for k, v in hits.items()},
        ever=len(times) / n,
        median_min=statistics.median(times) if times else None,
        via=[(k, c / n) for k, c in via.most_common(3)],
        samples=n,
    )


def exact_reach(ties: Sequence[Tie], sources: Iterable[str], target: str) -> float:
    """Probability the target hears at all, by enumerating every live/dead pattern of directed ties."""
    directed = [(t.a, t.b, t.p) for t in ties] + [(t.b, t.a, t.p) for t in ties]
    srcs = set(sources)
    total = 0.0
    for pattern in product((False, True), repeat=len(directed)):
        prob = 1.0
        adj: dict[str, list[str]] = {}
        for live, (u, v, p) in zip(pattern, directed, strict=True):
            prob *= p if live else 1 - p
            if live:
                adj.setdefault(u, []).append(v)
        seen = set(srcs)
        stack = list(srcs)
        while stack:
            node = stack.pop()
            for nxt in adj.get(node, []):
                if nxt not in seen:
                    seen.add(nxt)
                    stack.append(nxt)
        if target in seen:
            total += prob
    return total
