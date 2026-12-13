# Junie CLI log, task-31

Task 31. Task text: docs/junie-tasks.md. Colour codes stripped, local paths shortened. Attempts that stopped on the model proxy's "Failed to build" error are kept, in order.

```text
Junie 26.11.4 (4231.3) (pid=2623474): log file: ~/.junie/logs/log-2026-12-13_065655-pid-2623474.log
Authenticated successfully
● Found "close|random|TOL|median|export function" in scripts/checks.ts
scripts/checks.ts [3—7]
scripts/checks.ts [4—8]
scripts/checks.ts [5—9]
scripts/checks.ts [12—16]
scripts/checks.ts [18—22]
...
35 files more
! Running: wc -l scripts/checks.ts scripts/verify.mjs tests/verify.test.ts README.md .junie/AGENTS.md scripts/bots.ts; git status --short | head; git log --oneline | head -5
● wc -l scripts/checks.ts scripts/verify.mjs tests/verify.test.ts README.md .junie/AGENTS.md scripts/bots.ts; git status --short | head; git log --oneline | head -5
| 149 scripts/checks.ts
| ...
| 1f85383 Task 30.1: casual win-rate check uses a binomial tolerance
| 41f05c4 Task 29: tests/lesson.test.ts word-budget tests fixed; the test was wrong, not web/src/lesson.ts
The line counts for the listed files and the repository's recent commit history and status were displayed.
● Opened file
scripts/checks.ts
The file scripts/checks.ts was opened at line 30, showing the start of a 150-line file that describes a public check of level numbers, with the rest of the content truncated.
● Opened file
scripts/verify.mjs
The file scripts/verify.mjs was opened, showing a header comment describing a script that checks level results against the site's published data.
● Opened file
tests/verify.test.ts
The test file tests/verify.test.ts was opened and displayed in full, showing its test setup and assertions.
● Opened file
.junie/AGENTS.md
The guidelines file for the Fog Runner project was opened and read, listing its layout and rules for contributors.
● Found "random|Check the numbers|tolerance|close" 
README.md [5—9]
README.md [20—27]
README.md [36—40]
README.md [47—53]
! Running: sed -n 38,52p README.md; grep -n "random" scripts/bots.ts | head
● sed -n 38,52p README.md; grep -n "random" scripts/bots.ts | head
| ## Check the numbers yourself
| ...
| 54:  if (kind === 'random') return f % FPS === 0 ? randomHeading(run, rand) : h;
| 59:function randomHeading(run: Run, rand: () => number): Vec {
The README's "Check the numbers yourself" section was read, which describes the verify script's checks and tolerances, and a grep of the bots script returned its random-related lines.
● Found "checkLevel|casualBot|close_median|\bCheck\b" 
scripts/checks.ts [1—3]
scripts/checks.ts [31—39]
scripts/checks.ts [52—58]
scripts/checks.ts [67—72]
scripts/checks.ts [116—127]
...
24 files more
● Edited files
Updated scripts/checks.ts
The close-distance check in scripts/checks.ts now accepts a claimed median when it falls within a new bootstrap interval, with the interval computed and stored for each bot.
● Edited files
Updated scripts/checks.ts
The bootstrap interval message in the close-distance check now rounds the confidence level to a whole percentage, and the file was updated.
● Edited files
Updated tests/verify.test.ts
The test file was updated so that the test's `good` check object now includes a `closeBand` field set to null.
! Running: git add scripts/checks.ts tests/verify.test.ts && git commit -q -m "Task 31.1: close-distance check passes inside the bot's 99% bootstrap interval of its median" -m "The casual bot's wins' closest distances can be bimodal (the two ways round), so the median of ~90 wins jumps between clusters by seed. A claim now passes within TOL.close (50) of the bot's median or inside the bot's own 99% percentile-bootstrap interval of that median (2,000 resamples, a fresh random(CASUAL_SEED), so identical on every machine). Decision: interval ends are the 10th and 1990th sorted resampled medians, widened to whole units (floor/ceil); the failure text names the interval." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1
● git add scripts/checks.ts tests/verify.test.ts && git commit -q -m "Task 31.1: close-distance check passes inside the bot's 99% bootstrap interval of its median" -m "The casual bot's wins' closest distances can be bimodal (the two ways round), so the median of ~90 wins jumps between clusters by seed. A claim now passes within TOL.close (50) of the bot's median or inside the bot's own 99% percentile-bootstrap interval of that median (2,000 resamples, a fresh random(CASUAL_SEED), so identical on every machine). Decision: interval ends are the 10th and 1990th sorted resampled medians, widened to whole units (floor/ceil); the failure text names the interval." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1
| b6725e5 Task 31.1: close-distance check passes inside the bot's 99% bootstrap interval of its median
The changes to the checks script and verification tests were committed as "Task 31.1" (commit b6725e5), with the close-distance check now passing within the bot's 99% bootstrap interval of its median.
● Edited files
Updated scripts/verify.mjs
The verify script's tolerance reporting was updated to import a bootstrap setting and replace the close-median rule with a new rule that also accepts values inside the bot's bootstrap interval, and the file was edited successfully.
● Edited files
Updated README.md
The README's verification checklist was updated so the bot's win-rate and sight-distance checks are described with explicit tolerances and reasoning.
● Edited files
Updated tests/verify.test.ts
The test file was edited to import two new helpers and add a new test group covering the close-distance median and its bootstrap interval, and the edit applied successfully, bringing the file to 94 lines.
● Found "within 50 units|close median \d|TOL\.close" 
README.md [48—52]
scripts/checks.ts [6—10]
scripts/checks.ts [155—162]
scripts/verify.mjs [70—74]
tests/verify.test.ts [28—32]
...
1 files more
! Running: git add scripts/verify.mjs README.md tests/verify.test.ts && git commit -q -m "Task 31.2: verify prints the close-median rule; README states it; bootstrap unit tests" -m "verify.mjs's tolerance line names the rule (within 50 units or inside the bot's 99% bootstrap interval, 2000 resamples). README gives it its own bullet in one sentence. tests/verify.test.ts: a made-up bimodal sample (45 wins at 150-450, 45 at 1,400-1,900) passes claims at 450 and 1,400 and fails 100 and 2,100; a tight sample (190-210) fails claims 200 units off and names the interval. Decision: 'either cluster's edge' read as the inner edges, where a seed's median lands when it jumps." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git status --short | head && git log --oneline -2
● git add scripts/verify.mjs README.md tests/verify.test.ts && git commit -q -m "Task 31.2: verify prints the close-median rule; README states it; bootstrap unit tests" -m "verify.mjs's tolerance line names the rule (within 50 units or inside the bot's 99% bootstrap interval, 2000 resamples). README gives it its own bullet in one sentence. tests/verify.test.ts: a made-up bimodal sample (45 wins at 150-450, 45 at 1,400-1,900) passes claims at 450 and 1,400 and fails 100 and 2,100; a tight sample (190-210) fails claims 200 units off and names the interval. Decision: 'either cluster's edge' read as the inner edges, where a seed's median lands when it jumps." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git status --short | head && git log --oneline -2
| dbebb75 Task 31.2: verify prints the close-median rule; README states it; bootstrap unit tests
| b6725e5 Task 31.1: close-distance check passes inside the bot's 99% bootstrap interval of its median
The changes to the verification script, README, and bootstrap unit tests were committed as "Task 31.2," and the working tree shows no remaining uncommitted changes.
● TASK RESULT
I replaced the close-distance check in `scripts/checks.ts` with a sampling check, but I haven't run anything here, so nothing is tested yet. I also haven't checked that `3000374-g2-2539-tactical-home` now passes; its 212 is inside the range of seed medians in the issue (209 to 424), so it should, but run `npm run verify` to confirm.
### Changes
- **The check (`scripts/checks.ts`):** a site's claim now passes if it is within 50 units of the bot's median, or inside the bot's own 99% bootstrap interval of that median. The interval comes from 2,000 resamples drawn with a fresh `random(CASUAL_SEED)`, so every machine gets the same result. A claim far outside the interval still fails, and the failure message now ends with `, outside the bot's 99% bootstrap interval <lo> to <hi>`.
- **Supporting code:** new exports `BOOT`, `closeStats` and `closeBand`, used by `casualBot`. `Check` has a new `closeBand` field.
- **`scripts/verify.mjs`:** the tolerance line now reads "close median within 50 units or inside the bot's 99% bootstrap interval of its median (2000 resamples)".
- **README "Check the numbers yourself":** the rule is now its own bullet, in one sentence.
- **`tests/verify.test.ts`:**
  - A made-up two-cluster sample (wins at 150–450 and 1,400–1,900; median 925) passes claims at 450 and 1,400 and fails 100 and 2,100.
  - A tight sample (190–210) fails claims 200 units off, and the test checks the exact failure message.
  - Also covered: the same input gives the same interval every time, and the "no finite distances" case.
- Two commits: Task 31.1 (the check) and Task 31.2 (`verify.mjs`, README, tests). Nothing under `shots/` or the level data was committed.
### Verification
- Commands to run on the remote sandbox:
  - `npm ci`
  - `npx vitest run tests/verify.test.ts` (the level-data part needs `web/public/data`)
  - `npm run verify -- <site URL>`
  - `./ci.sh`
### Notes
- Decisions, also in the commit messages:
  - The interval runs from the 10th to the 1,990th of the 2,000 sorted resampled medians, rounded outward to whole units.
  - I read "either cluster's edge" as the two edges facing each other (450 and 1,400), since that is where a run's median lands when it jumps between clusters.
# FILES
Updated scripts/checks.ts
Updated tests/verify.test.ts
Updated scripts/verify.mjs
Updated README.md
exit done
```
