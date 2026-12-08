"""Benchmarks and quality numbers. Writes results/results.json and docs/RESULTS.md.

    python bench/run.py            # full run (about a minute)
    python bench/run.py --quick    # smaller samples, used by CI
    python bench/run.py --gate     # exit 1 if a quality bar is missed
"""

from __future__ import annotations

import json
import platform
import random
import signal
import socket
import statistics
import sys
import tempfile
import threading
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from sige.engine import schedule  # noqa: E402
from sige.engine.gossip import Tie, estimate, exact_reach  # noqa: E402
from sige.engine.lines import Candidate, Facts, validate  # noqa: E402
from sige.engine.schedule import STN, Activity, Solver, brute_force_fits, floyd_warshall_consistent, plan_week, travel_table  # noqa: E402
from sige.engine.state import activities, derive, fold  # noqa: E402
from sige.engine.story import MAX_TRAVEL, TIES, TRAVEL  # noqa: E402

QUICK = "--quick" in sys.argv
T = travel_table({("a", "b"): 20, ("a", "c"): 35, ("b", "c"): 15})


def pct(xs: list[float], p: float) -> float:
    xs = sorted(xs)
    return xs[min(len(xs) - 1, int(round(p * (len(xs) - 1))))]


def rand_acts(rng: random.Random, n: int, span: int) -> list[Activity]:
    out = []
    for k in range(n):
        dur = rng.randint(20, 90)
        est = rng.randint(0, span)
        out.append(Activity(f"x{k}", f"x{k}", rng.choice("abc"), dur, est, est + dur + rng.choice([0, 15, 60, 150, 300])))
    return out


def solver_vs_oracle() -> dict:
    rng = random.Random(2026)
    n_cases = 600 if QUICK else 3000
    agree = fit = 0
    for _ in range(n_cases):
        acts = rand_acts(rng, rng.randint(1, 7), 400)
        a = Solver(T, 35).fit(acts) is not None
        b = brute_force_fits(acts, T)
        agree += a == b
        fit += b
    return {"cases": n_cases, "agree": agree, "feasible_share": round(fit / n_cases, 3)}


def tight(rng: random.Random, n: int) -> list[Activity]:
    """Feasible by construction: lay out a hidden valid day, then loosen each window so the order is no longer obvious."""
    t, prev, acts = 0, None, []
    for k in range(n):
        place, dur = rng.choice("abc"), rng.randint(20, 90)
        start = t + (T(prev, place) if prev else 0) + rng.randint(0, 10)
        acts.append(Activity(f"x{k}", f"x{k}", place, dur, max(0, start - rng.choice([0, 30, 90, 180])), start + dur + rng.choice([0, 30, 90, 180])))
        t, prev = start + dur, place
    rng.shuffle(acts)
    return acts


def scaling() -> list[dict]:
    rows = []
    for n in [4, 6, 8, 10, 12, 14, 16]:
        rng = random.Random(n)
        times, nodes, brute = [], [], []
        for _ in range(40 if QUICK else 150):
            acts = tight(rng, n)
            s = Solver(T, 35)
            t0 = time.perf_counter()
            s.fit(acts)
            times.append((time.perf_counter() - t0) * 1000)
            nodes.append(s.stats.nodes)
        if n <= 8:
            for _ in range(3 if n == 8 else 10):
                acts = tight(rng, n)
                t0 = time.perf_counter()
                brute_force_fits(acts, T)
                brute.append((time.perf_counter() - t0) * 1000)
        rows.append({"n": n, "median_ms": round(statistics.median(times), 3), "p95_ms": round(pct(times, 0.95), 3),
                     "median_nodes": statistics.median(nodes), "brute_median_ms": round(statistics.median(brute), 1) if brute else None})
    return rows


def incremental_vs_floyd() -> list[dict]:
    rows = []
    for n in [21, 41, 81]:
        rng = random.Random(n)
        edges = []
        for k in range(1, n):  # a consistent chain plus random loose bounds
            edges.append((k - 1, k, float(rng.randint(10, 60))))
        for _ in range(2 * n):
            u, v = rng.sample(range(n), 2)
            edges.append((u, v, float(rng.randint(500, 2000))))
        stn = STN(n)
        t0 = time.perf_counter()
        for e in edges:
            stn.add(*e)
        inc = (time.perf_counter() - t0) * 1000
        t0 = time.perf_counter()
        step = max(1, len(edges) // 12)
        for k in range(step, len(edges) + 1, step):
            floyd_warshall_consistent(n, edges[:k])
        fw = (time.perf_counter() - t0) * 1000 * (len(edges) / (len(edges) // step))
        rows.append({"points": n, "edges": len(edges), "incremental_ms": round(inc, 2), "recompute_ms": round(fw, 1), "speedup": round(fw / inc, 1)})
    return rows


def week_with_and_without_components() -> dict:
    ev = [{"seq": 0, "type": "start", "data": {"seed": 1}}] + [
        {"seq": i + 1, "type": "choice", "data": {"id": c, "option": 0}}
        for i, c in enumerate(["mon.josh", "mon.bea", "mon.barkada", "wed.bea", "wed.marco", "wed.ria"])
    ]
    acts = activities(fold(ev))
    runs = []
    for _ in range(5 if QUICK else 20):
        p = plan_week(acts, TRAVEL, MAX_TRAVEL)
        runs.append(p.ms)
    split = statistics.median(runs)
    original = schedule.components
    schedule.components = lambda a, m: [list(a)] if a else []  # type: ignore[assignment]

    def alarm(*_: object) -> None:
        raise TimeoutError

    signal.signal(signal.SIGALRM, alarm)
    signal.alarm(60)
    try:
        t0 = time.perf_counter()
        plan_week(acts, TRAVEL, MAX_TRAVEL)
        whole: float | str = round((time.perf_counter() - t0) * 1000, 1)
    except TimeoutError:
        whole = ">60000"
    finally:
        signal.alarm(0)
        schedule.components = original
    return {"activities": len(acts), "split_median_ms": round(split, 2), "single_component_ms": whole}


def gossip_numbers() -> dict:
    small = [Tie("s", "a", 0.6, 30), Tie("a", "t", 0.5, 60), Tie("s", "b", 0.4, 20), Tie("b", "t", 0.7, 40)]
    exact = exact_reach(small, ["s"], "t")
    conv = []
    for n in [250, 1000, 4000, 16000]:
        errs = [abs(estimate(small, {"s": 0.0}, "t", {"x": 1e12}, n=n, seed=s).ever - exact) for s in range(5 if QUICK else 10)]
        conv.append({"samples": n, "mean_abs_error": round(statistics.mean(errs), 4)})
    t0 = time.perf_counter()
    o = estimate(TIES, {"marco": 6970.0, "paolo": 6970.0, "kat": 6970.0}, "josh", {"by_lugaw": 7320.0}, n=2000)
    return {"exact_reach_small": round(exact, 4), "convergence": conv, "story_2000_ms": round((time.perf_counter() - t0) * 1000, 1),
            "josh_by_2am": o.by_deadline["by_lugaw"]}


def lines_eval() -> dict:
    cases = json.loads((ROOT / "tests" / "data" / "lines_eval.json").read_text())
    tp = fp = fn = tn = 0
    for c in cases:
        ok = validate(Candidate(c["text"], c.get("claims", [])), Facts(c["speaker"], set(c["favors"]), set(c["knows"]), bool(c.get("stood_up")))).ok
        bad = not c["expect"]
        tp += bad and not ok
        fn += bad and ok
        fp += (not ok) and not bad
        tn += (not bad) and ok
    return {"cases": len(cases), "bad_lines": tp + fn, "caught": tp, "missed": fn, "good_lines": fp + tn, "false_alarms": fp,
            "precision": round(tp / (tp + fp), 3), "recall": round(tp / (tp + fn), 3)}


def api_load() -> dict:
    import uvicorn

    from sige.server.app import create_app
    from sige.server.store import SqliteStore

    sock = socket.socket()
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
    sock.close()
    db = tempfile.mkdtemp() + "/bench.db"
    server = uvicorn.Server(uvicorn.Config(create_app(SqliteStore(db), samples=2000, rate=1e6), host="127.0.0.1", port=port, log_level="warning"))
    th = threading.Thread(target=server.run, daemon=True)
    th.start()
    while not server.started:
        time.sleep(0.05)
    base = f"http://127.0.0.1:{port}"

    def post(path: str, body: dict) -> dict:
        req = urllib.request.Request(base + path, data=json.dumps(body).encode(), method="POST", headers={"content-type": "application/json"})
        with urllib.request.urlopen(req) as r:  # noqa: S310
            return dict(json.loads(r.read()))

    lat: list[float] = []

    def one_run(i: int) -> None:
        rng = random.Random(i)
        rid = post("/api/runs", {"seed": i})["run_id"]
        for seq, cid in enumerate(["mon.josh", "mon.bea", "mon.barkada", "wed.bea", "wed.marco", "wed.ria", "wed.josh", "fri.barkada"], 1):
            t0 = time.perf_counter()
            post(f"/api/runs/{rid}/events", {"seq": seq, "type": "choice", "data": {"id": cid, "option": rng.randint(0, 1)}})
            lat.append((time.perf_counter() - t0) * 1000)

    runs = 30 if QUICK else 120
    t0 = time.perf_counter()
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(one_run, range(runs)))
    wall = time.perf_counter() - t0
    server.should_exit = True
    return {"runs": runs, "requests": len(lat), "workers": 8, "throughput_rps": round(len(lat) / wall, 1),
            "p50_ms": round(pct(lat, 0.5), 1), "p95_ms": round(pct(lat, 0.95), 1), "p99_ms": round(pct(lat, 0.99), 1)}


def main() -> None:
    res = {"machine": f"{platform.python_implementation()} {platform.python_version()} on {platform.machine()}", "quick": QUICK}
    for name, fn in [("solver_vs_oracle", solver_vs_oracle), ("scaling", scaling), ("stn", incremental_vs_floyd),
                     ("week", week_with_and_without_components), ("gossip", gossip_numbers), ("lines", lines_eval), ("api", api_load)]:
        t0 = time.perf_counter()
        res[name] = fn()
        print(f"{name:18} {time.perf_counter() - t0:6.1f}s  {json.dumps(res[name])[:150]}")
    (ROOT / "results").mkdir(exist_ok=True)
    (ROOT / "results" / "results.json").write_text(json.dumps(res, indent=2))
    write_markdown(res)
    if "--gate" in sys.argv:
        o, ln = res["solver_vs_oracle"], res["lines"]
        problems = []
        if o["agree"] != o["cases"]:
            problems.append("solver disagrees with brute force")
        if res["week"]["split_median_ms"] > 50:
            problems.append("full-week solve over 50 ms")
        if ln["precision"] < 0.9 or ln["recall"] < 0.8:
            problems.append("line validator below bar")
        if res["api"]["p95_ms"] > 250:
            problems.append("API p95 over 250 ms")
        if problems:
            print("GATE FAILED:", "; ".join(problems))
            sys.exit(1)
        print("gate passed")


def write_markdown(r: dict) -> None:
    o, w, g, ln, a = r["solver_vs_oracle"], r["week"], r["gossip"], r["lines"], r["api"]
    md = [f"# Results\n\nGenerated by `python bench/run.py` ({r['machine']}{', quick mode' if r['quick'] else ''}). Every number here comes from that script.\n",
          "## Scheduler\n", f"- Agrees with a brute-force oracle (every ordering tried) on **{o['agree']}/{o['cases']}** random instances of 1 to 7 activities ({int(o['feasible_share'] * 100)}% of them feasible).",
          f"- Nico's full yes-route week ({w['activities']} activities): **{w['split_median_ms']} ms** median with the week split into independent components; "
          f"**{w['single_component_ms']} ms** as one big problem.\n",
          "Tight instances (feasible by construction, windows loosened around a hidden valid day, all activities in one component):\n", "| activities | median | p95 | median search nodes | brute force median |", "|---:|---:|---:|---:|---:|"]
    for row in r["scaling"]:
        md.append(f"| {row['n']} | {row['median_ms']} ms | {row['p95_ms']} ms | {row['median_nodes']} | {str(row['brute_median_ms']) + ' ms' if row['brute_median_ms'] is not None else 'n/a'} |")
    md += ["", "Incremental STN tightening against recomputing Floyd-Warshall after every new constraint:\n", "| time points | constraints | incremental | recompute | speedup |", "|---:|---:|---:|---:|---:|"]
    for row in r["stn"]:
        md.append(f"| {row['points']} | {row['edges']} | {row['incremental_ms']} ms | {row['recompute_ms']} ms | {row['speedup']}x |")
    md += ["", "## Gossip\n", f"- Exact reach probability on a 4-tie test graph: {g['exact_reach_small']}. Monte Carlo error by sample count:\n",
           "| samples | mean absolute error |", "|---:|---:|"] + [f"| {c['samples']} | {c['mean_abs_error']} |" for c in g["convergence"]]
    md += ["", f"- Story graph, 2000 sampled weeks: {g['story_2000_ms']} ms (computed once, then cached). Josh hears by 2am in {round(g['josh_by_2am'] * 100)}% of weeks.\n",
           "## NPC line validator\n", f"Hand-labelled set of {ln['cases']} candidate lines ({ln['bad_lines']} wrong, {ln['good_lines']} fine), written to include the cases a keyword guard should miss.\n",
           f"- Caught {ln['caught']}/{ln['bad_lines']} wrong lines (recall {ln['recall']}); {ln['false_alarms']} false alarm in {ln['good_lines']} good lines (precision {ln['precision']}).",
           "- The misses are lines that imply a favor without naming it (\"thanks for writing everything\"). That is the known limit of a keyword guard, and the reason Claude also has to state its claims.\n",
           "## API\n", f"{a['runs']} full runs ({a['requests']} choice requests) from {a['workers']} concurrent clients against one uvicorn worker with SQLite:\n",
           f"- throughput {a['throughput_rps']} req/s; latency p50 {a['p50_ms']} ms, p95 {a['p95_ms']} ms, p99 {a['p99_ms']} ms."]
    (ROOT / "docs" / "RESULTS.md").write_text("\n".join(md) + "\n")


if __name__ == "__main__":
    main()
