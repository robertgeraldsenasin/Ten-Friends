# Architecture

```mermaid
flowchart LR
  subgraph Browser
    G[Game loop<br/>640x360 framebuffer] -->|choice| A[api.js]
    A -->|derived view| G
    X[X-ray overlay] --- A
  end
  A -->|POST /events| S[Starlette app]
  S --> V{check event<br/>against folded state}
  V -->|ok| E[(SQLite event store<br/>hash chain)]
  E --> F[fold events]
  F --> W[Week scheduler<br/>STN + disjunctive search]
  F --> C[Gossip cascade<br/>seeded sample + Monte Carlo]
  W --> D[derived view:<br/>fade, blur, clashes, story flags]
  C --> D
  D --> S
  S -->|GET /line| L[Line generator<br/>Claude or template] --> Q[Validator] --> S
```

## One choice, end to end

1. The player picks "Sige lang!" for Ria. The game posts `{seq: 7, type: "choice", data: {id: "wed.ria", option: 0}}`.
2. The server folds the stored events, checks the new one could really happen (known choice, valid option, not already made), and appends it inside one SQLite transaction. If another write got there first the sequence number is stale and the client gets a 409.
3. The fold turns choices into activities: Festival Eve setup, Friday 7 to 10pm in the circle room.
4. The scheduler finds that Festival Eve and the arcade with Josh (7 to 9pm, 25 minutes away) can't both happen. QuickXplain returns that pair as the minimal clash. A people-pleaser gives up his own plan first, so the arcade goes.
5. The view comes back with the new fade and blur, the clash in two forms (a sentence for the X-ray and a thought in Nico's voice for the story), and the timings.
6. On Friday the game shows the thought and, at night, follows whichever branch the engine's flags pick.

## Why these pieces

- **Exact search, not a heuristic.** The week is small enough to solve exactly, and the story depends on the answer being right. A greedy scheduler would sometimes invent a clash that isn't there, and the player would be told a lie about Nico's week. See [adr/0002](adr/0002-exact-scheduler.md).
- **Event sourcing.** Saves, replay, verification and the "what everyone chose" stats come from the same append-only log. See [adr/0001](adr/0001-event-sourcing.md).
- **Story as data.** `week.json` holds the week, choices and social graph; `lint-content` checks it and plays its beats. See [adr/0004](adr/0004-story-as-data.md).
- **LLM behind a validator.** The written script stays canon; Claude only adds a line, and only if the run's facts back it. See [adr/0003](adr/0003-llm-lines-behind-a-validator.md).

## Two runtimes, one engine

| | served build (`dist/index.html`) | standalone build (`dist/standalone.html`) |
|---|---|---|
| engine runs | on the server, CPython | in the page, CPython on WebAssembly (Pyodide 0.26.4) |
| storage | SQLite event store | in memory for the tab |
| Claude lines | yes, with a key on the server | templates only (no key in the browser) |
| player stats | across everyone | none |
| Monte Carlo samples | 2000 | 1000 |

The page picks its transport at start: a server that answers `/api/healthz`, else Pyodide, else the built-in rules. The choice is made per run, so a run never switches engines halfway.

In tests the CDN is out of reach, so `tests/e2e/standalone_server.py` stands in for Pyodide: its `loadPyodide` forwards each call to the same `bridge.call`. That covers the page's glue and the bridge; only Pyodide's own download is untested.

## Determinism

A run's seed fixes the gossip sample, the scheduler has no randomness, and the derived view is hashed without its timing fields. `/verify` re-derives from scratch and compares digests, which is what a replay-verified leaderboard would build on.
