# Ten Friends by Friday

*Originally "Sige Lang" (Tagalog for "sure, go ahead"). The game is set in Kitamori, a made-up commuter town on a train line north of Tokyo, during the week before the university festival. Nico is a Filipino first-year who moved to Japan at 14. Dialogue is English so anyone can follow it. Filipino and Japanese words for people, food and places (Kuya, pre, barkada, lugaw, sensei, konbini) stay in; Tagalog and Japanese grammar don't. Nico's catchphrase is still "Sige lang!", explained in the prologue. The Python package keeps `sige` as its codename.*

A short pixel game about a college kid who says yes to everyone, running on a backend that works out what all those yeses cost him.

**Play it in your browser: [robertgeraldsenasin.github.io/Ten-Friends](https://robertgeraldsenasin.github.io/Ten-Friends/)** (about 20 minutes; arrows or WASD to walk, Space to talk, hold Space when it's hard to say, X for the X-ray). The Python engine runs in the page, so the first load takes a few seconds while the runtime downloads.

Nico wants ten friends by Friday, so he agrees to everything: Bea's slides, a milk tea run for his new group, setting up for Festival Eve. Every time he says yes against himself, the person in front of him gets blurrier and the campus loses color. In this version none of that is scripted. Each choice goes to an engine that schedules Nico's whole week, and the blur is what falls out of the schedule: the minutes of his own life that no longer fit.

![X-ray mode](docs/img/xray.png)

Press **X** in the game to open the X-ray and see the engine at work, one page at a time: the week as the solver laid it out and the clash it found, the secret moving through his class, and the event log. Left and right change the page.

## What the engine does

| Part | What it decides in the game | How |
|---|---|---|
| Week scheduler (`schedule.py`) | Which of Nico's own plans (lunch, drawing, sleep, Josh) still fit, and what clashes | Exact disjunctive temporal search over a Simple Temporal Network with incremental O(n²) tightening and an undo trail; QuickXplain for a minimal clash; branch and bound to keep the most of his own time |
| Gossip cascade (`gossip.py`) | Whether Josh hears the secret, when, and through whom | Continuous-time independent cascade on the class's social graph, seeded per run; Monte Carlo for the odds, checked against exact enumeration |
| Bridge (`bridge.py`) | Lets the same engine run without the server | JSON in, JSON out; the server and the in-browser build share `make_view`, and a test checks both give identical digests |
| Event store (`state.py`, `store.py`) | The run itself | Append-only events with a SHA-256 hash chain; state is a pure fold, so any run can be replayed and verified |
| NPC lines (`lines.py`) | One extra line per NPC that remembers your run | Claude (if a key is set) or a template, and either way it has to pass a validator that checks its claims and its wording against the run |

The story branches on the engine's output. If the scheduler has to drop Josh's Friday plan to fit Festival Eve, Nico stands him up. If the cascade carries the secret to Josh before 2am, Josh knows, and his first text names whoever told him. If you told the secret but it never reached him, you get a quieter ending where he still doesn't know.

## The story is data

Nico's week, every choice, and the social graph live in [`src/sige/engine/week.json`](src/sige/engine/week.json), not in code. A writer can move Festival Eve or make Kat gossip less, then run:

```bash
python -m sige lint-content            # or: python -m sige lint-content my_week.json
```

It checks the file (unknown places, windows too short for their activity, choices pointing at commitments that don't exist), then plays the **story beats** in the same file through the real solver and cascade. A beat is a set of choices plus what the writer expects, for example *"Festival Eve clashes with Josh, and a people-pleaser gives up Josh"*. Move Festival Eve to 9:45pm and that beat fails, along with *"yes to everything costs him at least five hours"*, because the clash was two of those hours. CI runs it on every push.

## Run it

```bash
pip install -e ".[dev]"        # starlette, uvicorn, pydantic (+ pytest, mypy, ruff)
python web/build.py            # bundles the game into web/dist/index.html
python -m sige serve           # http://127.0.0.1:8000
```

**No server at all:** `web/dist/standalone.html` carries the engine's Python source and runs it in the page through [Pyodide](https://pyodide.org) (Python compiled to WebAssembly, loaded from jsDelivr). Same code, same answers: the server and the page both build their responses with `engine/bridge.py`. The title screen says where the engine is running. If Pyodide can't load, the game falls back to its built-in rules and still plays.

Optional: `ANTHROPIC_API_KEY=...` turns on Claude-written NPC lines (`SIGE_MODEL` picks the model). Without it, lines come from templates that pass through the same validator.

Press **R** (or set reduce-motion in your system) to calm the glitch, shake and flashes; people still blur, just without strobing.

## Numbers

All from `python bench/run.py`; the full tables are in [docs/RESULTS.md](docs/RESULTS.md).

- Scheduler agrees with a brute-force oracle on **3000/3000** random instances.
- Nico's whole week (22 activities) solves in **1.5 ms**; the same week as one unsplit problem takes 12 ms.
- Incremental STN updates are **22x to 57x** faster than recomputing Floyd-Warshall, growing with size.
- On tight 16-activity days the search needs about 2 nodes per activity (3 ms); brute force already takes 13 ms at 8.
- Line validator, 32 hand-labelled lines: catches **12/14** wrong lines with 1 false alarm. The two it misses imply a favor without naming it.
- 1500 random and malformed requests (fuzz test): no 5xx, and the run that survived them still verifies.
- API: about **275 req/s**, p50 16 ms, p95 **71 ms**, with 8 concurrent clients on one uvicorn worker and SQLite.

## API

| Method | Path | |
|---|---|---|
| POST | `/api/runs` | new run (optional `seed`) |
| POST | `/api/runs/{id}/events` | `{seq, type: "choice" \| "day", data}`; 409 if `seq` is stale, 422 if the event is impossible |
| GET | `/api/runs/{id}` | current derived view |
| GET | `/api/runs/{id}/verify` | replays the run: hash chain plus deterministic re-derivation |
| GET | `/api/runs/{id}/line?npc=bea` | a validated reactive line and the log of any rejected attempts |
| GET | `/api/stats` | what share of players said yes to each ask |
| GET | `/healthz`, `/metrics` | health, Prometheus metrics |

## Layout

```
src/sige/engine/   schedule.py  gossip.py  state.py  lines.py  story.py  bridge.py  content.py  week.json
src/sige/server/   app.py (Starlette)  store.py (SQLite event store)
web/src/           the game: 640x360 framebuffer, font, sprites, effects, mini games, api.js, xray.js, story.js
tests/             unit + property tests, HTTP tests, tests/e2e/play.py (headless playthrough)
bench/run.py       benchmarks, quality gate, writes docs/RESULTS.md
docs/              ARCHITECTURE.md, adr/, RESULTS.md, STUDY_GUIDE.md (walkthrough + interview questions)
```

## CI/CD

`.github/workflows/ci.yml` runs ruff, the formatter check and strict mypy, then pytest on Python 3.11 to 3.13. It also runs the benchmark quality gate (oracle agreement, full-week solve under 50 ms, validator precision and recall, API p95), builds the game, plays it end to end in headless Chromium against a live server and again as the standalone page, and smoke-tests the Docker image. When all of that passes on `main`, the `demo` job publishes the standalone page to GitHub Pages. `deploy.yml` pushes the image to GHCR on a version tag.

## Known limits

- Activities have fixed lengths; "sleep less" isn't modelled, only "sleep or not".
- The keyword guard can't catch a line that implies a fact without naming it; Claude's stated claims cover some of that, not all.
- SQLite is fine for a demo. The store is a small interface, so Postgres is a swap rather than a rewrite.
- Gossip odds come from 2000 samples, about ±1 point.

## Credits

Story, characters and the people-pleaser concept: Gerald Senasin. The pixel effects are hand-coded in the spirit of patch-gg's pixelfx.
