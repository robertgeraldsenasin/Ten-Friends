# 2. Solve Nico's week exactly

**Status:** accepted

Deciding whether a set of time-windowed activities fits one person, with travel between places, is NP-hard in general. The week is small (about 22 activities, split into components of at most 8), so an exact search is affordable: about 1.5 ms per choice.

**Approach.** Simple Temporal Network as an all-pairs shortest-path matrix; each constraint is folded in incrementally (O(n²)) with an undo trail; pairwise ordering choices are searched with forward checking, most-constrained first. Infeasibility is explained with QuickXplain. Nico's own wishes are kept by branch and bound, maximising his minutes.

**Rejected.** A greedy "earliest deadline first" scheduler. It is fast but can report a clash that a different order avoids, and the story would then punish the player for something that never had to happen.

**Checked by.** A brute-force oracle over every ordering (3000 random instances, all agree) and an incremental-vs-Floyd-Warshall property test.
