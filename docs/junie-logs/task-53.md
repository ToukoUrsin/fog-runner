# Junie CLI log, task-53

Task 53. Task text: docs/junie-tasks.md. Colour codes stripped, local paths shortened. Attempts that stopped on the model proxy's "Failed to build" error are kept, in order.

```text
Junie 26.11.4 (4231.3) (pid=863178): log file: ~/.junie/logs/log-2026-12-15_220156-pid-863178.log
Authenticated successfully
! Running: git log --oneline -8 && git status --short | head -30
● git log --oneline -8 && git status --short | head -30
| 062ed82 docs: ghostcatch/ghosttune measured at 0a6f509 on a remote machine; Task 53 as given to Junie
| ...
| cca85ad Task 51.4: tests for the ghost rule of level 1
| deee59f Task 51.3: ghost_rate in the index, like arrow_rate
The git log command returned the last eight commits, with the most recent being a docs update recording ghostcatch/ghosttune output measured on a remote machine for Task 53. The git status check reported no uncommitted changes.
! Running: git show --stat HEAD | head -20; git show --stat HEAD~1 | head -20; wc -l .junie/AGENTS.md README.md web/src/*.ts pipeline/*.py tests/*.ts 2>/dev/null
● git show --stat HEAD | head -20; git show --stat HEAD~1 | head -20; wc -l .junie/AGENTS.md README.md web/src/*.ts pipeline/*.py tests/*.ts 2>/dev/null
| commit 062ed822558c90d15414419ea643fd6ab5d0ed9c
| ...
| 181 tests/walls.test.ts
| 16669 total
The command completed successfully, showing change statistics for the two latest commits and line counts for project files totaling 16,669 lines, though part of the output was truncated.
! Running: cat .junie/AGENTS.md; git show HEAD -- docs/junie-tasks.md | tail -15; git show --stat HEAD~2 HEAD~3 | grep -v "^ *$"
● cat .junie/AGENTS.md; git show HEAD -- docs/junie-tasks.md | tail -15; git show --stat HEAD~2 HEAD~3 | grep -v "^ *$"
| # Fog Runner — guidelines for Junie
| ...
| web/src/route.ts          | 58 ++++++++++++++++++++++++++++++++++++++++++-----
| 4 files changed, 126 insertions(+), 29 deletions(-)
The command succeeded, showing the project guidelines, the end of a recent task-doc change, and a commit summary of 4 files changed with 126 insertions and 29 deletions.
● Opened file
web/src/route.ts
The file route.ts was opened and read, showing 163 lines of route and guidance code, though part of the output was truncated.
! Running: cat web/src/ghostTune.ts; grep -n "export const SPEED\|export const FPS\|export const SIGHT\|ORACLE_STEP =" web/src/engine.ts; wc -l scripts/bots.ts; grep -n "ghost\|GHOST\|holdToward\|RELEASE" scripts/bots.ts
● cat web/src/ghostTune.ts; grep -n "export const SPEED\|export const FPS\|export const SIGHT\|ORACLE_STEP =" web/src/engine.ts; wc -l scripts/bots.ts; grep -n "ghost\|GHOST\|holdToward\|RELEASE" scripts/bots.ts
| // Task 51.2: level 1's gold ghost as a person can follow it (route.ts ghostAt, ghostWaits). scripts/ghosttune.mjs
| ...
| 148:export function playByGhost(L: LevelData, walk: Walk, route: Route, start: Vec, rewinds = 0, tune: GhostTune = GHOST_TUNE, saw?: (g: Ghost | null) => void): Run {
| 149:  return playBy(L, walk, ghostSteer(route, tune, saw), start, rewinds, route);
The bash command printed the contents of a ghost-tuning file, located the ghost-related constants and functions in the engine and bot scripts, and exited successfully.
● Opened file
scripts/bots.ts [1 - 111]
The file scripts/bots.ts was opened at line 1, showing its header comments and imports, with the rest of the file truncated in the output.
● Opened file
scripts/bots.ts [102 - 214]
The file scripts/bots.ts was opened at line 112, displaying lines 94 through 214 with a truncated middle section.
! Running: cat scripts/ghostcatch.mjs | head -80; head -40 docs/ghostcatch.txt; cat docs/ghosttune.txt | head -50
● cat scripts/ghostcatch.mjs | head -80; head -40 docs/ghostcatch.txt; cat docs/ghosttune.txt | head -50
| // Task 51.1: why the ghost follower is caught. On every shipped level (* level 1's pool) the ghost follower
| ...
| fewer than 3 levels reach 80%: level 1 falls back to Task 48's rookie rule, never under the rookies' best 3 (daily.ts firstRule)
| web/src/ghostTune.ts has it
The bash command printed the start of a ghost-catch script, the first lines of two docs, and a table of level results, but the output was truncated and the command exited with code 0.
● Found "replayRoute|export type Route" in web/src/engine.ts
web/src/engine.ts [533—537]
web/src/engine.ts [654—658]
web/src/engine.ts [673—677]
● Opened file
web/src/engine.ts [630 - 731]
The file was opened at line 640, showing a portion of its contents with the middle section truncated.
● The task was stopped due to an error. Try again.
Junie failed with the message: Failed to build 'issue.md.junie_standalone'
exit done

----- next attempt -----
Junie 26.11.4 (4231.3) (pid=902413): log file: ~/.junie/logs/log-2026-12-15_220434-pid-902413.log
Authenticated successfully
! Running: git status --short | head -30; git log --oneline | head -8; git diff --stat
● git status --short | head -30; git log --oneline | head -8; git diff --stat
| 062ed82 docs: ghostcatch/ghosttune measured at 0a6f509 on a remote machine; Task 53 as given to Junie
| ...
| cca85ad Task 51.4: tests for the ghost rule of level 1
| deee59f Task 51.3: ghost_rate in the index, like arrow_rate
The command ran successfully and showed no uncommitted changes, listing the eight most recent commits, which include task and documentation updates.
! Running: cat .junie/AGENTS.md | head -80; git show --stat HEAD | head -20
● cat .junie/AGENTS.md | head -80; git show --stat HEAD | head -20
| # Fog Runner — guidelines for Junie
| ...
| docs/junie-tasks.md |  6 ++++
| 3 files changed, 75 insertions(+), 73 deletions(-)
The command succeeded, showing the start of the project guidelines and the latest commit, which changed three documentation files.
! Running: git show --stat 7c41677 b10e1b0 0a6f509 | grep -v "^ *$"; head -40 docs/ghostcatch.txt; cat docs/ghosttune.txt | head -60
● git show --stat 7c41677 b10e1b0 0a6f509 | grep -v "^ *$"; head -40 docs/ghostcatch.txt; cat docs/ghosttune.txt | head -60
| commit 7c4167723d032baa063e0e3dd8565e88a39d3fc7
| ...
| fewer than 3 levels reach 80%: level 1 falls back to Task 48's rookie rule, never under the rookies' best 3 (daily.ts firstRule)
| web/src/ghostTune.ts has it
The command completed successfully, showing commit details for Task 52.1 about the gold ghost being keyed to the level clock and waiting for a light that fell behind, with the remaining output truncated.
● Found "GHOST_|ghostWaitPoint|ghostKeeper|fanLag|ghostAt|ghostWaits|export (function|const)" in web/src/route.ts
web/src/route.ts [4—8]
web/src/route.ts [6—10]
web/src/route.ts [12—16]
web/src/route.ts [13—17]
web/src/route.ts [14—18]
...
35 files more
● Opened file
web/src/route.ts
The route file was opened at line 78, showing its first lines and last lines, with the middle portion truncated from view.
● Found "GHOST_RELEASE|ghostSteer|holdToward|playByGhost|SEEN_S|thisWay" in scripts
scripts/bots.ts [119—123]
scripts/bots.ts [125—131]
scripts/bots.ts [133—151]
scripts/ghostcatch.mjs [1—4]
scripts/ghostcatch.mjs [10—14]
...
1 files more
● Found "export const (SPEED|FPS)|GHOST_LEAD_S|GHOST_WAIT_EARLY_S =" in web/src
web/src/engine.ts [4—13]
web/src/ghostTune.ts [6—10]
web/src/route.ts [4—10]
web/src/route.ts [89—93]
● Opened file
scripts/ghostcatch.mjs
The file scripts/ghostcatch.mjs was opened and displayed, showing its header comments and code, with part of its middle lines truncated.
● Found "export function replayRoute|ORACLE_STEP =|export type Route" in web/src/engine.ts
web/src/engine.ts [649—653]
web/src/engine.ts [654—658]
web/src/engine.ts [673—677]
● Found "ghostWaitPoint|GHOST_RELEASE|holdToward|ghostShown|fanLag|^import|describe\(" in tests
tests/bump.test.ts [1—6]
tests/bump.test.ts [14—18]
tests/bump.test.ts [26—30]
tests/bump.test.ts [49—53]
tests/card.test.ts [1—7]
...
95 files more
● Found "ghostWaitPoint|GHOST_RELEASE|holdToward|lead's walk" in tests
tests/guide-route.test.ts [14—20]
tests/guide-route.test.ts [192—196]
tests/guide-route.test.ts [214—229]
● Opened file
tests/guide-route.test.ts [140 - 260]
The test file tests/guide-route.test.ts was opened at line 150, showing its contents around the ghost-wait timing assertions.
● Opened file
tests/guide-route.test.ts [90 - 210]
The test file was opened at line 100, showing a section of test cases for the guide route, with additional lines above and below not displayed.
● Opened file
tests/guide-route.test.ts [10 - 130]
The test file for the guide route was opened at line 20, showing imports and the start of a test suite for the gold ghost, with most of the content truncated.
● Found "SQRT1_2|diagonal|function nearestArrow" 
scripts/bots.ts [78—82]
scripts/stalls.ts [42—46]
tests/e2e/booth.spec.ts [923—927]
tests/e2e/booth.spec.ts [931—935]
tests/e2e/booth.spec.ts [940—944]
...
28 files more
● Edited files
Updated web/src/route.ts
The multi-edit to the route file was applied successfully, adding a minimum wait distance constant and rewriting the ghost wait point calculation to walk further along the route.
● Edited files
Updated web/src/route.ts
The search-and-replace edit in the route file's ghost wait point function succeeded, shortening the long loop condition by moving the distance check into a helper called `near`. The file now has 170 lines.
● Opened file
scripts/bots.ts [107 - 214]
The file scripts/bots.ts was opened at line 117 and displayed, with its contents truncated in the middle.
● Edited files
Updated scripts/bots.ts
The GHOST_RELEASE constant in scripts/bots.ts was changed from 40 to 12, with an added comment explaining the new value and the reason for it.
● Edited files
Updated tests/guide-route.test.ts
The test file was updated with multiple edits adding wait-distance tests and changing the expected release threshold, and the edit completed successfully.
● Opened file
tests/guide-route.test.ts [232 - 290]
The test file was opened at line 242 and displayed its section containing tests for the gold ghost's waiting behavior and related ghost-follower checks.
● Edited files
Updated tests/guide-route.test.ts
The test file was updated with a new describe block containing two tests for the ghost follower walking along the route.
● Edited files
Updated tests/guide-route.test.ts
The search-and-replace edit updated a test in the guide route test file, changing its description and tolerance and adding a new assertion about the ghost's lag at a specific frame.
● Found "40 units|GHOST_RELEASE|lead's walk" 
docs/junie-logs/task-14b.md [151—155]
docs/junie-logs/task-28.md [2099—2103]
docs/junie-tasks.md [70—74]
docs/junie-tasks.md [212—216]
docs/junie-tasks.md [573—577]
...
8 files more
! Running: git status --short && git add web/src/route.ts scripts/bots.ts tests/guide-route.test.ts && git commit -q -F - --trailer "Co-authored-by: Junie <junie@jetbrains.com>" <<'EOF'
Task 53.1: the ghost follower walks to the ghost and on along the route

Before (docs/ghostcatch.txt at 0a6f509): 0% on every level; the follower released its keys within GHOST_RELEASE = 40
units of the ghost, and the waiting ghost stood close to the light, so it stood still beside a ghost that waited for
it until a sight came ("ghost 33 ahead", up to 20.87 s behind).
Now: bots.ts GHOST_RELEASE = 12 (about one frame's walk): it holds the arrow toward the ghost until within 12 units,
THIS WAY or not. route.ts ghostWaitPoint: the waiting ghost stands on the first route point on from the one nearest
the light that is both the lead's walk along the route and GHOST_WAIT_MIN = 120 units straight from the light (or the
route's end), so following it always moves the light on along the route: the ghost the follower sees 0.3 s late was
at least 120 from where the light was, and in 0.3 s the light walks at most 103.5, so it is still more than 12 away.
Reasoning, a follower 0.3 s late with nothing stopping it (no WAIT): on the clock the ghost is where the route is at
frame f + lead (0.6 s); seen 0.3 s late it is where the route is 0.3 s after now. A light on the route 0.3 s behind
it heads for a point 0.6 s of route ahead, at SPEED, the route's own speed (the route is the replay of 8-arrow moves
at SPEED, and diagonals move at SPEED too), so on a straight it stays exactly 0.3 s behind and never comes within 12
units of the ghost, so it never releases; at a bend it cuts the corner, never longer than the route. So it keeps the
route's time, 0.3 s late, far under GHOST_BEHIND_S (1.5 s): the ghost never has to wait for it.
Tests (tests/guide-route.test.ts): the wait point is at least 120 from the light for a short lead and beside the
route; release at 12; on a bent route without a wait, a kinematic follower 0.3 s late never stands while the ghost
walks and stays within 0.45 s of the route's time (0.3 s on the straight; the nearest-point measure adds under 0.1 s
while it cuts the corner); left 2 s behind, it walks on east every frame toward the ghost saying THIS WAY.
Decision: '120 units on along the route from the light' is read as both along the route (from the nearest point) and
straight from the light, so a route that bends back near the light cannot put the ghost within reach of it.
EOF
git log --oneline | head -2
● git status --short && git add web/src/route.ts scripts/bots.ts tests/guide-route.test.ts && git commit -q -F - --trailer "Co-authored-by: Junie <junie@jetbrains.com>" <<'EOF'
Task 53.1: the ghost follower walks to the ghost and on along the route

Before (docs/ghostcatch.txt at 0a6f509): 0% on every level; the follower released its keys within GHOST_RELEASE = 40
units of the ghost, and the waiting ghost stood close to the light, so it stood still beside a ghost that waited for
it until a sight came ("ghost 33 ahead", up to 20.87 s behind).
Now: bots.ts GHOST_RELEASE = 12 (about one frame's walk): it holds the arrow toward the ghost until within 12 units,
THIS WAY or not. route.ts ghostWaitPoint: the waiting ghost stands on the first route point on from the one nearest
the light that is both the lead's walk along the route and GHOST_WAIT_MIN = 120 units straight from the light (or the
route's end), so following it always moves the light on along the route: the ghost the follower sees 0.3 s late was
at least 120 from where the light was, and in 0.3 s the light walks at most 103.5, so it is still more than 12 away.
Reasoning, a follower 0.3 s late with nothing stopping it (no WAIT): on the clock the ghost is where the route is at
frame f + lead (0.6 s); seen 0.3 s late it is where the route is 0.3 s after now. A light on the route 0.3 s behind
it heads for a point 0.6 s of route ahead, at SPEED, the route's own speed (the route is the replay of 8-arrow moves
at SPEED, and diagonals move at SPEED too), so on a straight it stays exactly 0.3 s behind and never comes within 12
units of the ghost, so it never releases; at a bend it cuts the corner, never longer than the route. So it keeps the
route's time, 0.3 s late, far under GHOST_BEHIND_S (1.5 s): the ghost never has to wait for it.
Tests (tests/guide-route.test.ts): the wait point is at least 120 from the light for a short lead and beside the
route; release at 12; on a bent route without a wait, a kinematic follower 0.3 s late never stands while the ghost
walks and stays within 0.45 s of the route's time (0.3 s on the straight; the nearest-point measure adds under 0.1 s
while it cuts the corner); left 2 s behind, it walks on east every frame toward the ghost saying THIS WAY.
Decision: '120 units on along the route from the light' is read as both along the route (from the nearest point) and
straight from the light, so a route that bends back near the light cannot put the ghost within reach of it.
EOF
git log --oneline | head -2
| M scripts/bots.ts
| ...
| 832d700 Task 53.1: the ghost follower walks to the ghost and on along the route
| 062ed82 docs: ghostcatch/ghosttune measured at 0a6f509 on a remote machine; Task 53 as given to Junie
The commit "Task 53.1" was created with changes to the ghost follower's route and release logic, its tests, and the bot script, and the repository's recent log now shows it at the top.
● Found "(?i)ghost" in README.md
README.md [23—27]
! Running: sed -n 25p README.md | fold -w 200; git show 45d4420 --stat | head -12; git show 45d4420 -- README.md | head -40 | cut -c1-400
● sed -n 25p README.md | fold -w 200; git show 45d4420 --stat | head -12; git show 45d4420 -- README.md | head -40 | cut -c1-400
| The game ships 29 levels from 16 real series, each with its proven route: the featured real moment, which is always level 3, and a daily pool of 28 (tier 1: 10, tier 2: 11, tier 3: 7). Before Task 23
| ...
| +The game ships 29 levels from 16 real series, each with its proven route: the featured real moment, which is always level 3, and a daily pool of 28 (tier 1: 10, tier 2: 11, tier 3: 7). Before Task 23 it shipped 130; the chase gate dropped the levels a held arrow could clear or where the bot's wins never came near a sight, and Task 24 the levels that could catch a fan in the first seconds (36 to 2
| ## Proof that it works
The command succeeded and showed the README's description of the game's 29 levels, plus a truncated view of a commit that modified that line.
● Found "(?i)(follow|gold ghost|leads you|ghost)['"` ]" in web/src
web/src/card.ts [21—25]
web/src/daily.ts [10—14]
web/src/daily.ts [36—50]
web/src/daily.ts [57—61]
web/src/daily.ts [67—71]
...
28 files more
● Found "(?i)follow the|gold (ghost|trail|arrow)|ghost\.? (lead|show)" in web/src
web/src/card.ts [21—25]
web/src/daily.ts [27—31]
web/src/daily.ts [36—40]
web/src/engine.ts [500—506]
web/src/ghostTune.ts [1—3]
...
19 files more
● Opened file
web/src/main.ts [1108 - 1228]
The `open` action displayed part of the main TypeScript file around line 1118, which is a file-viewing action, so no contents are summarized.
! Running: sed -n '1005,1030p;1548,1560p' web/src/main.ts
● sed -n '1005,1030p;1548,1560p' web/src/main.ts
| g.font = `${l.weight} ${l.size}px ${FONT.ui}`;
| ...
| intro: () => (run && state === 'intro' ? {
| runner: onScreen(run.x, run.y),
The command to print selected lines from a source file finished successfully, though part of the output was truncated.
● Found "Follow the gold|FIRST_LINE" 
AI_SHOWCASE.md [44—48]
docs/junie-logs/task-41a.md [273—277]
docs/junie-logs/task-41a.md [294—298]
docs/junie-logs/task-41a.md [302—306]
docs/junie-logs/task-41a.md [316—320]
...
27 files more
! Running: sed -n '500,525p' tests/e2e/booth.spec.ts; sed -n '40,50p' tests/card.test.ts
● sed -n '500,525p' tests/e2e/booth.spec.ts; sed -n '40,50p' tests/card.test.ts
| expect(made.view.lines[0]).toBe('You got Loki out.');
| ...
| const FULL = [36, 44, 40, 36, 34, 26, 26];
| it('the full level 1 card does not fit at its sizes (the case this fixes)', () => {
The command exited successfully and printed excerpts from two test files, with part of the output truncated.
! Running: head -c 2500 docs/ghosttune.txt; echo ----; head -c 1500 docs/ghostcatch.txt
● head -c 2500 docs/ghosttune.txt; echo ----; head -c 1500 docs/ghostcatch.txt
| the ghost follower from 50 jittered starts, no rewind; * could be level 1 (3 levels)
| ...
| by Isles: 50x at 8.7 s, behind 2.83 s, off 278, ghost 35 ahead, WAIT shown 0/50
| first: 8.7 s at (4
The command to display the start of two documentation files completed successfully with exit code 0, though part of the output was truncated.
● Edited files
Updated web/src/main.ts
The multi-edit to the main web source file updated two on-screen messages to say the gold ghost shows a way out instead of telling players to follow it.
● Edited files
Updated tests/e2e/booth.spec.ts
The test file was updated so the level 1 intro card now reads "The gold ghost shows a way out. Get out unseen." instead of the earlier "Follow the gold ghost" wording.
! Running: python3 - <<'EOF'
p='README.md'; s=open(p).read()
a=s.index('Since Task 51 it is also a level a fan who follows the gold ghost gets out of:')
b=s.index('level 1 is drawn from the best 3 (`firstRule`).')+len('level 1 is drawn from the best 3 (`firstRule`).')
new=("The ghost rule (Tasks 51 and 52) would also need a level a fan who follows level 1's gold ghost gets out of: the ghost "
"follower (a person's 0.3 s reaction, holding the arrow toward the ghost, without the rewind) getting out from at least "
"80% of the same starts (`isFollowable`, `ghost_rate`, also from `scripts/arrow.mjs` via `publish.py --index`), with a "
"tier-2 level allowed as level 1 to keep 3. Until a remote measurement shows at least 3 levels that could be level 1 "
"reach that, level 1 falls back to Task 48's rule (`firstRule`): rookie, fair, moving, clear and guided by the arrow "
"follower, never a level whose ghost rate is under the best 3's. Why: measured remotely at 0a6f509 "
"(`docs/ghosttune.txt`, `docs/ghostcatch.txt`), the ghost follower got out from 0% of the starts on every level at "
"every lead and early WAIT tried; it stood still within 40 units of a ghost that was waiting about 35 units ahead of "
"it, until a sight came. Task 53 makes it walk on to the waiting ghost (it lets go of the keys only within 12 units, "
"and the ghost waits at least 120 units along the route from the light). Its rate has not been measured again yet, "
"so the ghost still shows level 1's route but the README does not claim it leads anyone out.")
s=s[:a]+new+s[b:]
open(p,'w').write(s)
EOF
git diff --stat
● python3 - <<'EOF'
p='README.md'; s=open(p).read()
a=s.index('Since Task 51 it is also a level a fan who follows the gold ghost gets out of:')
b=s.index('level 1 is drawn from the best 3 (`firstRule`).')+len('level 1 is drawn from the best 3 (`firstRule`).')
new=("The ghost rule (Tasks 51 and 52) would also need a level a fan who follows level 1's gold ghost gets out of: the ghost "
"follower (a person's 0.3 s reaction, holding the arrow toward the ghost, without the rewind) getting out from at least "
"80% of the same starts (`isFollowable`, `ghost_rate`, also from `scripts/arrow.mjs` via `publish.py --index`), with a "
"tier-2 level allowed as level 1 to keep 3. Until a remote measurement shows at least 3 levels that could be level 1 "
"reach that, level 1 falls back to Task 48's rule (`firstRule`): rookie, fair, moving, clear and guided by the arrow "
"follower, never a level whose ghost rate is under the best 3's. Why: measured remotely at 0a6f509 "
"(`docs/ghosttune.txt`, `docs/ghostcatch.txt`), the ghost follower got out from 0% of the starts on every level at "
"every lead and early WAIT tried; it stood still within 40 units of a ghost that was waiting about 35 units ahead of "
"it, until a sight came. Task 53 makes it walk on to the waiting ghost (it lets go of the keys only within 12 units, "
"and the ghost waits at least 120 units along the route from the light). Its rate has not been measured again yet, "
"so the ghost still shows level 1's route but the README does not claim it leads anyone out.")
s=s[:a]+new+s[b:]
open(p,'w').write(s)
EOF
git diff --stat
| README.md               | 2 +-
| ...
| web/src/main.ts         | 6 ++++--
| 3 files changed, 8 insertions(+), 5 deletions(-)
The README.md section about the ghost rule was rewritten, and the diff stat shows three files changed overall (README.md, a Playwright test file, and web/src/main.ts).
! Running: git add README.md web/src/main.ts tests/e2e/booth.spec.ts && git commit -q -F - --trailer "Co-authored-by: Junie <junie@jetbrains.com>" <<'EOF'
Task 53.2: README and level 1's card say only what the re-measure supports

docs/ghosttune.txt and docs/ghostcatch.txt (remote, 0a6f509): the ghost follower gets out from 0% of starts on every
level at every lead and early WAIT, so no 3 levels that could be level 1 reach the ghost rule's 80%, and daily.ts
firstRule already falls back to Task 48's rule. README now says that level 1 falls back to Task 48's rule (rookie,
fair, moving, clear, arrow-guided, never under the best 3's ghost rate), and why (0%; the follower stood within 40
units of a ghost waiting ~35 ahead until a sight came), and that Task 53's fix is not re-measured yet.
Level 1's intro card: "Follow the gold ghost. Get out unseen." promised that following it gets you out; it now says
"The gold ghost shows a way out. Get out unseen." (the ghost walks the proven route, which did get out). The level-1
line of the full card (featured level played first) says "The gold ghost shows a way out." The e2e test follows.
Decision: the ghost stays drawn on level 1 (it walks a proven route, a true hint); only the claims change. Once the
re-measure shows the ghost rule keeps three level-1 levels, a later job may restore "Follow the gold ghost".
EOF
git log --oneline | head -3; git status --short | head
● git add README.md web/src/main.ts tests/e2e/booth.spec.ts && git commit -q -F - --trailer "Co-authored-by: Junie <junie@jetbrains.com>" <<'EOF'
Task 53.2: README and level 1's card say only what the re-measure supports

docs/ghosttune.txt and docs/ghostcatch.txt (remote, 0a6f509): the ghost follower gets out from 0% of starts on every
level at every lead and early WAIT, so no 3 levels that could be level 1 reach the ghost rule's 80%, and daily.ts
firstRule already falls back to Task 48's rule. README now says that level 1 falls back to Task 48's rule (rookie,
fair, moving, clear, arrow-guided, never under the best 3's ghost rate), and why (0%; the follower stood within 40
units of a ghost waiting ~35 ahead until a sight came), and that Task 53's fix is not re-measured yet.
Level 1's intro card: "Follow the gold ghost. Get out unseen." promised that following it gets you out; it now says
"The gold ghost shows a way out. Get out unseen." (the ghost walks the proven route, which did get out). The level-1
line of the full card (featured level played first) says "The gold ghost shows a way out." The e2e test follows.
Decision: the ghost stays drawn on level 1 (it walks a proven route, a true hint); only the claims change. Once the
re-measure shows the ghost rule keeps three level-1 levels, a later job may restore "Follow the gold ghost".
EOF
git log --oneline | head -3; git status --short | head
| 2a844ed Task 53.2: README and level 1's card say only what the re-measure supports
| 832d700 Task 53.1: the ghost follower walks to the ghost and on along the route
| 062ed82 docs: ghostcatch/ghosttune measured at 0a6f509 on a remote machine; Task 53 as given to Junie
The README and level 1 intro card were revised to claim only what the re-measure supports, and the commit succeeded with a clean working tree.
● Found "export const (FPS|SPEED)\b|function nearestArrow|function ghostFrame|function frameIndex|function nearestIndex" 
scripts/bots.ts [78—82]
web/src/engine.ts [4—13]
web/src/route.ts [29—33]
● Edited files
Updated tests/guide-route.test.ts
The test file's comment and assertion for the ghost-lag test were updated to check against a new GHOST_BACK_S bound instead of GHOST_REACT_S + 0.15.
! Running: git add tests/guide-route.test.ts && git commit -q -m "Task 53.1: the bent-route follower test bounds its lag by GHOST_BACK_S" -m "Worked by hand: the follower turns diagonal about 103 units before the corner (nearestArrow rounds at 22.5 degrees), so the route point nearest it stays on the east leg about 0.09 s longer than its walk: at most about 0.39 s behind. Decision: bound it by GHOST_BACK_S (0.5 s, back on the clock) rather than a hand-tuned 0.45; nothing was run here." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline | head -1
● git add tests/guide-route.test.ts && git commit -q -m "Task 53.1: the bent-route follower test bounds its lag by GHOST_BACK_S" -m "Worked by hand: the follower turns diagonal about 103 units before the corner (nearestArrow rounds at 22.5 degrees), so the route point nearest it stays on the east leg about 0.09 s longer than its walk: at most about 0.39 s behind. Decision: bound it by GHOST_BACK_S (0.5 s, back on the clock) rather than a hand-tuned 0.45; nothing was run here." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline | head -1
| c80cd82 Task 53.1: the bent-route follower test bounds its lag by GHOST_BACK_S
The test file change was committed as "Task 53.1: the bent-route follower test bounds its lag by GHOST_BACK_S," and the commit completed successfully.
● TASK RESULT
I fixed the ghost follower's deadlock in three commits and changed the level-1 card and README wording to match the 0% measurement. Nothing was run on this machine (no typecheck, tests or re-measure), so whether the follower now gets out of any level is still unknown.
### Changes
- **The follower walks on (832d700):** in `scripts/bots.ts` the follower now lets go of the keys only within 12 units of the ghost (was 40), including while it shows THIS WAY. In `web/src/route.ts`, the waiting ghost now stands at least 120 units from the light (`GHOST_WAIT_MIN`). It stands on the first route point that is both the lead's walk along the route and 120 units straight from the light, so walking toward it always moves the light along the route. The commit message also explains why a follower 0.3 s late keeps the route's time when nothing stops it.
- **Decision on 120 units:** I read "at least 120 units on along the route" as both along the route and in a straight line. A route that bends back near the light then still can't put the ghost within the 12-unit release distance; this is noted in the commit.
- **New tests (`tests/guide-route.test.ts`):** they cover the 120-unit wait point, the 12-unit release, a follower 0.3 s late on a bent route with no WAIT, and a follower left 2 s behind. The late follower never stands while the ghost walks, is exactly 0.3 s behind on the straight, and stays within 0.5 s at the corner (c80cd82). The one left behind holds the arrow toward the THIS WAY ghost every frame.
- **README and level-1 card (2a844ed):**
  - The README now says level 1 falls back to Task 48's rule, because the re-measure at 0a6f509 got 0% on every level at every setting tried. It adds that the Task 53 change has not been measured yet.
  - The card said "Follow the gold ghost. Get out unseen.", which promises more than the measurement supports. It now says "The gold ghost shows a way out. Get out unseen." The e2e test is updated to match.
### Verification
- The 0.5 s corner bound and the "never stands" check come from working the corner through by hand: I estimate about 0.39 s at worst. If either fails remotely, the test or the reasoning needs another look.
- Commands to run on the remote sandbox:
  - `npx tsc --noEmit`
  - `npx vitest run tests/guide-route.test.ts`
  - `npx vitest run`
  - `npx playwright test tests/e2e/booth.spec.ts`
  - With the level data: `node scripts/ghosttune.mjs > docs/ghosttune.txt`, `node scripts/ghostcatch.mjs > docs/ghostcatch.txt`, then `node scripts/arrow.mjs` and `python3 pipeline/publish.py --index`
### Notes
- The ghost is still drawn on level 1, since it walks a proven route. Once the re-measure shows three level-1 candidates at 80% or better, the README and card can go back to saying the ghost leads you out.
# FILES
Updated web/src/route.ts
Updated scripts/bots.ts
Updated tests/guide-route.test.ts
Updated web/src/main.ts
Updated tests/e2e/booth.spec.ts
exit done
```
