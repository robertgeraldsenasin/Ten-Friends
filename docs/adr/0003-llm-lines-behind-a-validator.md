# 3. Generated NPC lines go through a validator

**Status:** accepted

Script lines are canon. An NPC may add one reactive line per encounter, from Claude when an API key is set, otherwise from a template.

**Rule.** A line is shown only if (a) every claim the generator states holds in the run, and (b) a keyword guard reading the text finds no reference to something that didn't happen (with negation handled per clause). A rejected Claude line gets one retry with the reasons, then the template line is used. Errors and timeouts also fall back, so the game never waits on the network.

**Measured.** On 32 hand-labelled lines the validator catches 12 of 14 wrong ones with one false alarm. The eval found a real bug on the way (negation only looked three words back) that was fixed before release. The two remaining misses imply a favor without naming it; that is the known limit of a keyword guard and the reason the generator must also state its claims.
