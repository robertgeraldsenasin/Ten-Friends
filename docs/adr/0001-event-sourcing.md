# 1. Store runs as events

**Status:** accepted

A run is an append-only list of events (`start`, `day`, `choice`) with a SHA-256 hash chain. State is a pure fold over them.

**Why.** The game needs saves, the X-ray needs a log, the stats screen needs counts across players, and a future leaderboard needs runs that can be checked. One log gives all four. Folding about ten events takes microseconds, so there is no snapshot table yet.

**Cost.** Every read re-folds and re-derives. A small in-process cache keyed by `(run, seq)` covers repeat reads. With more traffic, derived views would be stored next to the events.

**Concurrency.** Appends carry the sequence number the client expects. A mismatch is a 409, so two tabs can't interleave choices in one run.
