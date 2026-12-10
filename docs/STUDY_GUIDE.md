# Study guide: owning this code before an interview

Before this goes on a resume you should be able to rebuild each core piece on a whiteboard and defend every number in the README. Read in this order; each section says what to be able to explain and where it lives.

## 1. The model (`engine/story.py`, 10 minutes)

- Time is minutes since Monday 00:00. `t("Fri", "19:00")` is 6900.
- An `Activity` has a place, a duration, a window `[est, lft]`, an owner, and two flags: `want` (one of Nico's own wishes, kept only if it fits) and `mine` (counts as his time even when it's a hard plan, like the arcade with Josh).
- `CHOICES` maps each choice to the activities it adds. Saying yes to Ria adds Festival Eve setup, Fri 7 to 10pm in the circle room.
- Travel between places is a symmetric table. The biggest trip (50 min) bounds how far apart two activities can be and still interact.

Be able to say: why Bea's slides are due before midnight. (With a 1am deadline, Nico could fit drawing, the slides and sleep, and saying yes to Bea would cost nothing. The story needs the yes to cost something, so the data says so.)

## 2. The STN (`schedule.py`, `STN`, 30 minutes)

A Simple Temporal Network stores constraints of the form `t_v - t_u <= w` as a distance graph, kept as an all-pairs shortest-path matrix `d`.

- **Consistent** means no negative cycle. Adding edge `u -> v` with weight `w` creates one exactly when `d[v][u] + w < 0`.
- **Already implied** when `d[u][v] <= w`; nothing to do.
- **Adding** otherwise: for every `i, j`, `d[i][j] = min(d[i][j], d[i][u] + w + d[v][j])`. That's O(n²) instead of Floyd-Warshall's O(n³), and it's correct because the only new shortest paths are ones that use the new edge once.
- **Undo**: every changed cell goes on a trail `(i, j, old)`. Backtracking pops back to a mark. No copying matrices.
- **A schedule** falls out for free: earliest time of point `p` is `-d[p][0]` (point 0 is the origin), and setting every point to its earliest time satisfies every constraint.

An activity becomes four edges: `e - s <= dur`, `s - e <= -dur`, `0 - s <= -est`, `e - 0 <= lft`. "A, then travel, then B" is `s_B - e_A >= tau`, stored as the edge `s_B -> e_A` with weight `-tau`.

Numbers to know: 22x faster than recomputing Floyd-Warshall at 21 points, 57x at 81 (docs/RESULTS.md).

## 3. The search (`solve_component`, 30 minutes)

Two activities either go A-then-B or B-then-A. That's a disjunction per pair, so the problem is a Disjunctive Temporal Problem.

- For every undecided pair: if either order is already implied, skip it. If neither order can be added without a negative cycle, this branch is dead. Otherwise count the orders still possible.
- Branch on the pair with the fewest options (often just one, which is really propagation). Try the order whose first activity starts earlier.
- Recurse; on failure undo to the mark and try the other order.

Why it's fast in practice: forward checking settles most pairs before they're ever branched on. On tight 16-activity days the median is 32 search nodes (about 2 per activity) and 3 ms.

Worst case is still exponential, and you should say so. Deciding feasibility for one machine with release times, deadlines and setup times is NP-hard.

## 4. Components, QuickXplain, branch and bound (`plan_week`, 30 minutes)

- **Components** (`components`): sort by `est`, sweep, start a new group when the next activity starts at or after the furthest `lft + max_travel` seen so far. Why that's safe: everything in the earlier group can finish and travel before anything in the new group may start, so ordering between groups is never a question. The full week: 1.5 ms split, 12 ms unsplit.
- **QuickXplain** (`quickxplain`): when the hard commitments can't all fit, find a minimal subset that still can't. Divide and conquer over the candidate list. It needs about k·log(n/k) consistency checks for a conflict of size k, far fewer than deleting one at a time. Tested: removing any one member of the conflict makes it fit.
- **Breaking the clash**: a people-pleaser gives up his own plan first (`_pleaser_key` sorts `mine` first). The other answer, `alt`, is what he'd give up if he chose himself. The story uses `drop`; the X-ray shows both.
- **Branch and bound** (`_keep_most_of_his_time`): Nico's wishes sorted longest first. Include if it still fits, then also try excluding. Prune when the current minutes plus everything left can't beat the best found.
- **Fade** (`state.py`): `min(100, round(min(1, lost/300) * 55 + 8 * yeses))`. Lost minutes come from the solver; the 8-per-yes term is there because some yeses (covering for Marco) cost no time but still cost Nico something.

## 5. Gossip (`gossip.py`, 20 minutes)

Continuous-time independent cascade:

- Each tie has a chance the secret passes along it at all and a mean delay. For one week, sample every directed tie once: live or not, plus an exponential delay.
- The time someone hears is the shortest path from the people Nico told: Dijkstra over live ties. The parent pointers give the tellings the X-ray plays back, one at a time, and the path to Josh it leaves lit.
- Both random numbers are drawn for every tie even if it's dead, so the stream stays aligned and a seed always replays the same week.
- Odds come from Monte Carlo: 2000 sampled weeks, error about ±1 point (bench table). Exact is possible on tiny graphs by enumerating every live/dead pattern (`exact_reach`); the story graph has 24 directed ties, so 16.7 million patterns, which is why the sampler exists. The tests check the sampler against the exact answer on a small graph.

## 6. Events, the store, replay (`state.py`, `store.py`, 20 minutes)

- Events: `start`, `day`, `choice`. `check` rejects anything that couldn't happen (unknown choice, bad option, the same choice twice) before it's stored.
- Hash chain: `hash_n = sha256(hash_{n-1} + canonical(event_n))`, starting from the run id. Change one old event and every later hash breaks.
- Appends run inside `BEGIN IMMEDIATE` and carry the sequence number the client expects. A stale number is a 409, so two tabs can't interleave a run.
- `/verify` re-checks the chain and derives the view twice, comparing digests that leave out timings.

## 7. The line validator (`lines.py`, 15 minutes)

Two checks, because one isn't enough:

1. Every claim the generator states (`{"fact": "favor", "id": "bea_report"}`) must hold in the run.
2. A keyword guard reads the text itself, since a model can leave a false fact out of its claims and still say it. Negation counts if a negating word appears earlier in the same clause, within five words.

On 32 hand-labelled lines it catches 12 of 14 bad ones with one false alarm. The eval caught a real bug: negation used to look only three words back, so "You didn't even help with the report" passed. Know the two misses (a favor implied without naming it) and say why: that's the limit of keyword matching, not a bug.

## 7b. Content and beats (`story.py`, `content.py`, 10 minutes)

`week.json` is the story; `load()` turns it into a `World`. `lint()` checks structure, then plays each beat. Be able to explain why beats beat unit tests here: a writer can't read Python tests, but can read "Festival Eve clashes with Josh". And how you proved the move from code to data changed nothing (40 snapshotted runs, identical digests).

## 8. Questions you will get

**Why not a greedy scheduler?** Greedy can report a clash that a different order avoids. Here the story punishes the player for a clash, so a false one would be a lie told to the player. The exact search is affordable: 1.5 ms for the whole week.

**How do you know the solver is right?** It agrees with a brute-force oracle that tries every ordering on 3000 random instances, and the test also checks that each returned schedule really respects windows, durations and travel. The incremental STN is property-tested against Floyd-Warshall.

**What's the complexity?** O(n²) per constraint added; the search is exponential in the worst case. In practice forward checking plus the component split keep it to about 2 nodes per activity on tight days.

**What happens with two writers at once?** One transaction, expected sequence number, 409 for the loser. The client can re-read and retry.

**Why event sourcing?** Saves, replay, verification and the cross-player stats come from one log. The cost is re-deriving on read; a small cache keyed by `(run, seq)` covers it, and at scale you would store derived views.

**How do you stop the LLM from contradicting the game?** It never writes canon, only one extra line, and that line must pass the validator or a template is used instead. Measured, with the misses named.

**How would this scale?** SQLite allows one writer at a time, so more traffic means Postgres. The store is a four-method interface. Derivation is pure, so workers scale horizontally. The Monte Carlo result is cached per process.

**How do you know your API can't be knocked over?** A fuzz test sends 1500 random and malformed requests (wrong types, huge numbers, broken JSON, bad query strings) and fails on any 5xx; the run it hammered still verifies afterwards. Bodies over 16 KB get a 413 before parsing.

**How does it run in the browser?** Pyodide runs CPython on WebAssembly; the page writes the engine's `.py` files into Pyodide's file system and calls `bridge.call`. The server builds responses with the same `make_view`, and a test checks both give identical digests.

## 9. Make it yours

Small enough to do yourself, big enough to talk about:

1. **Flexible durations.** Let sleep be 5 to 7 hours instead of 7 or nothing. In the STN that's just `dmin <= e - s <= dmax`. The hard part is the objective: once the orders are fixed, maximising total own minutes is a linear program over difference constraints, which is the dual of a min-cost flow.
2. **Incremental plans.** Each choice re-plans the whole week. Cache solved components by their activity ids and only re-solve the component a new activity lands in.
3. **Postgres store.** Implement the `EventStore` protocol with `psycopg`. Use a unique `(run_id, seq)` key instead of `BEGIN IMMEDIATE` for the concurrency check.
4. **Live group chat.** Stream the Friday storm over server-sent events, using the sampled cascade's times so the messages arrive in the order the secret actually spread.

Each of these should come with a test and a line in docs/RESULTS.md.
