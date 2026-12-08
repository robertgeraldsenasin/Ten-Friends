# 4. Keep the story in a data file, guarded by story beats

**Status:** accepted

Nico's week, what each choice commits him to, and the social graph moved from `story.py` into `week.json`. `story.py` became a loader that builds the same objects.

**Why.** The person tuning the week (when Festival Eve is, how fast gossip moves) shouldn't have to edit the solver's module, and the game's writer and its programmer are often different people.

**Guard.** A data file can break the story without breaking any code, so the file carries its own beats: choices plus the expected outcome (a clash, a lost activity, odds within a range). `python -m sige lint-content` plays every beat through the real engine; CI fails if one breaks. Moving Festival Eve past the arcade breaks two beats at once, which is the point: the second one is a knock-on effect nobody would have checked by hand.

**Checked by.** Before the move, 40 random runs were snapshotted; after it, all 40 derive byte-identical views.
