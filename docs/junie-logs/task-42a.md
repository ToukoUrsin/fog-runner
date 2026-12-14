# Junie CLI log, task-42a

Task 42a. Task text: docs/junie-tasks.md. Colour codes stripped, local paths shortened. Attempts that stopped on the model proxy's "Failed to build" error are kept, in order.

```text
Junie 26.11.4 (4231.3) (pid=1742412): log file: ~/.junie/logs/log-2026-12-14_144934-pid-1742412.log
Authenticated successfully
● Found "^#+ " in docs/junie-tasks.md
docs/junie-tasks.md [1—3]
docs/junie-tasks.md [1—5]
docs/junie-tasks.md [11—15]
docs/junie-tasks.md [14—18]
docs/junie-tasks.md [20—24]
...
38 files more
● Found "^## Task 4[0-9]" in docs/junie-tasks.md
docs/junie-tasks.md [404—408]
docs/junie-tasks.md [424—428]
docs/junie-tasks.md [433—437]
! Running: sed -n '426,500p' docs/junie-tasks.md; git log --oneline | head -15; git status --short | head -20
● sed -n '426,500p' docs/junie-tasks.md; git log --oneline | head -15; git status --short | head -20
| ## Task 41: a stranger gets out on the first try
| ...
| e7ea962 Task 39.4 (counts): web/src/tally.ts, the events team's day: runs, levels got out, median run, phones, calls, pings, peak line, CSV
| dce073f Task 39.3 (pool): level 1's proven route keeps 300 units clear of every sight in its first 8 s
The command succeeded and displayed the Task 41 requirements along with the recent commit history.
! Running: cat .junie/AGENTS.md | head -80; ls scripts web/src tests pipeline; wc -l scripts/* web/src/*.ts pipeline/*.py
● cat .junie/AGENTS.md | head -80; ls scripts web/src tests pipeline; wc -l scripts/* web/src/*.ts pipeline/*.py
| # Fog Runner — guidelines for Junie
| ...
| 133 pipeline/rebot.py
| 9326 total
The command read the project's guidelines file and listed the scripts, web source, tests, and pipeline directories along with their line counts, and it completed successfully.
! Running: cat scripts/arrow.mjs web/src/route.ts; git show 86c8e41 --stat
● cat scripts/arrow.mjs web/src/route.ts; git show 86c8e41 --stat
| // Task 41.1: does the gold arrow lead out? On every shipped level, the arrow follower (scripts/bots.ts arrowRate) plays
| ...
| web/src/route.ts          | 39 +++++++++++++++++++++++--
| 6 files changed, 218 insertions(+), 25 deletions(-)
The command completed successfully, showing part of the requested file contents (output was truncated) and a commit summary of 6 changed files with 218 insertions and 25 deletions.
! Running: cat scripts/bots.ts; cat tests/guide-route.test.ts; node --version
● cat scripts/bots.ts; cat tests/guide-route.test.ts; node --version
| // The pipeline's three bots (pipeline/lib.py sim()), ported to play one fan's level through web/src/engine.ts:
| ...
| });
| v22.23.4
The command printed the contents of the bot script and a route test file, and reported Node version v22.23.4, exiting successfully.
● Opened file
scripts/bots.ts
The file scripts/bots.ts was opened at line 100, showing a header comment that describes the pipeline's three bots and an arrow follower, with the remainder of the file truncated in the output.
● Found "Route|routeAhead|guideTarget|GUIDE_|TRAIL_S|oracle_path|ORACLE_STEP" in web/src
web/src/daily.ts [6—15]
web/src/daily.ts [25—29]
web/src/daily.ts [44—64]
web/src/daily.ts [71—75]
web/src/daily.ts [79—83]
...
39 files more
● Opened file
web/src/engine.ts [510 - 630]
The engine file was opened at a specific line, showing a portion of its code, but the content is not summarized per the rules for open actions.
● Opened file
web/src/engine.ts [430 - 550]
The file engine.ts was opened at line 440 and displayed lines 430 to 550 of its 638 total lines, with the middle section truncated.
● Opened file
web/src/main.ts [655 - 775]
The main.ts file was opened at line 665, showing a section of code related to the intro state and idle timing.
! Running: git show 86c8e41 -- web/src/main.ts; grep -n "guideTarget\|routeAhead\|TRAIL_S\|playRoute\|guideTo\|drawArrow\|arrowTo\|edgeMarker\|goldTrail\|trail" web/src/main.ts web/src/render.ts web/src/guide.ts | head -50
● git show 86c8e41 -- web/src/main.ts; grep -n "guideTarget\|routeAhead\|TRAIL_S\|playRoute\|guideTo\|drawArrow\|arrowTo\|edgeMarker\|goldTrail\|trail" web/src/main.ts web/src/render.ts web/src/guide.ts | head -50
| commit 86c8e4178142366bbd31152d14558322a9273b88
| ...
| web/src/main.ts:1123:  const ahead = playRoute ? guideTarget(playRoute, r.L.goal, r.x, r.y) : downhill(r.field, r.x, r.y);
| web/src/render.ts:447:  // trail
The command succeeded and showed a commit that makes the gold arrow follow the level's route and adds a gold trail on level 1, though the output was truncated.
● Opened file
web/src/main.ts [975 - 1095]
The main.ts file was opened at line 985, showing lines around that location.
● Opened file
web/src/main.ts [1085 - 1205]
The main.ts file was opened at line 1095, showing a section of code related to canvas coordinate conversion and line tag placement, with some lines truncated.
● Found "export function (edgeArrow|drawGoalArrow|drawClose|drawBump)|arrow\b.*EdgeArrow|function drawRunner|opts\.arrow|\.arrow\b" in web/src
web/src/guide.ts [174—178]
web/src/livemap.ts [90—94]
web/src/main.ts [1096—1101]
web/src/render.ts [216—224]
web/src/render.ts [294—298]
...
6 files more
● Opened file
web/src/guide.ts [155 - 249]
The file was opened at line 165 and displayed its contents, which total 249 lines.
● Opened file
web/src/render.ts [319 - 439]
The file was opened at line 329, showing lines around that point, with the middle section truncated and the file being 600 lines long.
● Found "export function placeGoal\b" in web/src/labels.ts
web/src/labels.ts [63—67]
● Opened file
tests/guide-route.test.ts
The file tests/guide-route.test.ts was opened and its 74 lines were returned, with the middle section truncated.
● Found "shownArrow|guideTarget|routeAhead|GUIDE_AHEAD_S|export const (SPEED|FPS)\b" 
scripts/bots.ts [7—11]
scripts/bots.ts [64—72]
tests/guide-route.test.ts [1—3]
tests/guide-route.test.ts [5—9]
tests/guide-route.test.ts [16—25]
...
13 files more
● Opened file
web/src/main.ts [1390 - 1438]
The file was opened at line 1400, showing the end of its 1,438 lines, which include a test-only section and the game boot code.
● Found "goalWay|gold trail|guide" in tests
tests/card.test.ts [3—7]
tests/e2e/ground.spec.ts [1—4]
tests/e2e/ground.spec.ts [31—35]
tests/guide-route.test.ts [1—3]
tests/guide-route.test.ts [5—9]
...
4 files more
● Opened file
tests/e2e/ground.spec.ts
The test file for the ground-play end-to-end check was opened, showing its header comments and the test body, which checks that a player following the gold goal arrow reaches the goal or a sight dome without standing still too long.
● Edited files
Updated web/src/route.ts
The route file was updated with multiple edits, including a new import for FPS and a new time-based guide function with supporting helpers.
● Edited files
Updated web/src/route.ts
The route file was edited to extract the frame index calculation into a shared helper, and the file now has 84 lines.
● Edited files
Updated scripts/bots.ts
The arrow-follower logic in the bots file now respects WAIT signals, with the import switched to the new guide function and its Guide type. The multi-edit applied all three replacements, and the file was updated to 172 lines.
● Edited files
Updated web/src/main.ts
The multi-edit to the web main file was applied across several locations, updating the route guide, trail, goal arrow, and close-effect drawing logic.
● Found "drawClose.*from './render'|from './render'" in web/src/main.ts
web/src/main.ts [1—4]
! Running: sed -i '2s/drawClose, drawPing,/drawClose, drawWait, drawPing,/' web/src/main.ts && sed -n '2p' web/src/main.ts | cut -c1-200
● sed -i '2s/drawClose, drawPing,/drawClose, drawWait, drawPing,/' web/src/main.ts && sed -n '2p' web/src/main.ts | cut -c1-200
| import { W, H, COL, FONT, Cam, Box, Seg, Project, EdgeArrow, Warning, RUNNER_Z, RUNNER_HALO, drawMap, drawWorld, drawBump, drawClose, drawWait, drawPing, drawSlabOverlay, drawGoalArrow, arrowFootprint
The import list in the main TypeScript file now includes drawWait, and the edit command completed with exit code 0.
● Edited files
Updated web/src/render.ts
The render file was edited to add a new `drawWait` function that draws a pulsing gold ring and a "WAIT" label beside the runner.
● Found "guideTarget|routeAhead|arrowSteer|playByArrow" 
scripts/bots.ts [65—69]
scripts/bots.ts [80—86]
scripts/bots.ts [105—109]
tests/guide-route.test.ts [1—3]
tests/guide-route.test.ts [5—9]
...
8 files more
● Found "^#+ .*Task 42|^## Task 4[23]" in docs/junie-tasks.md
docs/junie-tasks.md [433—437]
! Running: sed -n '435,470p' docs/junie-tasks.md | fold -w 220
● sed -n '435,470p' docs/junie-tasks.md | fold -w 220
| ## Task 42: the guide keeps the route's time
| ...
| Fix code or test, whichever is wrong, and say which.
| Keep sight radii, speed and scoring as they are; keep every other test passing.
The command succeeded and displayed Task 42's requirements, which cover a time-based arrow guide, a level-1 selection threshold, and four failing end-to-end tests plus two failing unit tests. This output was read to check the edits against items 1 and 2.
! Running: cat scripts/arrow.mjs; node --version; git log --oneline | head -5; git status --short | head -20
● cat scripts/arrow.mjs; node --version; git log --oneline | head -5; git status --short | head -20
| // Task 41.1: does the gold arrow lead out? On every shipped level, the arrow follower (scripts/bots.ts arrowRate) plays
| ...
| M web/src/render.ts
| M web/src/route.ts
The command printed the contents of a script, the Node version (v22.23.4), the five most recent commits, and a list of four modified files, and exited successfully.
! Running: time node scripts/arrow.mjs 2>&1 | tail -40
● time node scripts/arrow.mjs 2>&1 | tail -40
| the arrow follower from 50 jittered starts; * level 1's pool, which needs 80%
| ...
| user	0m3.938s
| sys	0m0.198s
The arrow script finished successfully in about 3.6 seconds, reporting that level 1's pool contains 3 levels, with the lowest at 2%.
● Found "ORACLE_STEP|export function replayRoute|export type Route|export interface Route" in web/src/engine.ts
web/src/engine.ts [554—558]
web/src/engine.ts [556—560]
web/src/engine.ts [557—561]
web/src/engine.ts [561—565]
web/src/engine.ts [566—570]
...
2 files more
● Found "export const (SPEED|FPS)\b" in web/src/engine.ts
web/src/engine.ts [4—8]
web/src/engine.ts [9—13]
● Edited files
Updated tests/guide-route.test.ts
The test file tests/guide-route.test.ts was updated with new tests covering timed route guidance, WAIT signals, and the level-1 trail.
● Found "function onSlab|const onSlab|export function toScreen" in web/src
web/src/main.ts [837—841]
web/src/render.ts [48—52]
● Found "export type Project" in web/src/render.ts
web/src/render.ts [302—306]
● Edited files
Created /tmp/junie-session-261214-144937-ynk5/msg1.txt
The file msg1.txt was created with notes on Task 42.1, covering the gold arrow's route-timed guidance, WAIT indicators, and re-measured success rates across 29 levels.
● Found "drawClose|drawWait|routeAhead|guideTarget" in web/src/main.ts
web/src/main.ts [1—4]
web/src/main.ts [1005—1009]
web/src/main.ts [1007—1011]
! Running: grep -n "RUNNER_R\b" web/src/render.ts | head -3; git add web/src/route.ts web/src/main.ts web/src/render.ts scripts/bots.ts tests/guide-route.test.ts && git commit -q -F /tmp/junie-session-261214-144937-ynk5/msg1.txt --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline | head -1
● grep -n "RUNNER_R\b" web/src/render.ts | head -3; git add web/src/route.ts web/src/main.ts web/src/render.ts scripts/bots.ts tests/guide-route.test.ts && git commit -q -F /tmp/junie-session-261214-144937-ynk5/msg1.txt --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline | head -1
| 336:  if (light) drawnDots.push({ s: 'YOU', box: dotBox(light[0], light[1], RUNNER_R), enemy: false });
| ...
| 371:const RUNNER_R = 17;          // 34 px across at 1080p
| 2000175 Task 42.1 (route time): the gold arrow keeps the proven route's time and shows WAIT where it waits
The command staged and committed several web and test files, and the commit succeeded with the message "Task 42.1 (route time): the gold arrow keeps the proven route's time and shows WAIT where it waits."
● Found "firstPool|relax|export (const|function|interface|type)" in web/src/daily.ts
web/src/daily.ts [4—8]
web/src/daily.ts [10—14]
web/src/daily.ts [18—22]
web/src/daily.ts [19—23]
web/src/daily.ts [21—25]
...
29 files more
● Opened file
web/src/daily.ts
The file opened at line 1 and shows a 146-line module that selects three daily levels for a shared race, with truncated content in the middle.
● Found "ARROW_RATE_MIN|ARROW_STARTS|arrow_rate|arrow\.mjs|start_gap_5s" 
README.md [23—27]
docs/junie-logs/task-28.md [1008—1012]
docs/junie-logs/task-28.md [1081—1089]
docs/junie-logs/task-28.md [1104—1112]
docs/junie-logs/task-28.md [1198—1203]
...
29 files more
! Running: sed -n 90,130p pipeline/publish.py; echo ----; sed -n 95,115p scripts/bots.ts; echo ----; sed -n 115,132p tests/guide-route.test.ts
● sed -n 90,130p pipeline/publish.py; echo ----; sed -n 95,115p scripts/bots.ts; echo ----; sed -n 115,132p tests/guide-route.test.ts
| return dict(id=L['id'], tier=tier_of(L['stats']['casual']['rate']), title='%s G%d %s' % (L['teams'], L['game'], L['clock_start']),
| ...
| }
| });
The bash command printed three excerpts from the publish, bots, and guide-route test files, but part of the output was truncated, so the full contents are not visible.
● Found "def refresh_index|def main|index\.json|argv|argparse|def write_index|publish\.py" in pipeline
pipeline/extract.py [79—88]
pipeline/footprints.py [43—48]
pipeline/levels.py [299—303]
pipeline/publish.py [1—6]
pipeline/publish.py [156—163]
...
12 files more
! Running: sed -n 140,192p pipeline/publish.py; echo ----; sed -n 360,385p pipeline/publish.py; echo ----; cat pipeline/run_data.sh | head -20
● sed -n 140,192p pipeline/publish.py; echo ----; sed -n 360,385p pipeline/publish.py; echo ----; cat pipeline/run_data.sh | head -20
| continue
| ...
| C9FILES=$(cut -d, -f6 c9_series.csv | sed 's#^#/tmp/g/#')
| python3 extract.py /tmp/g/meta/games.csv $C9FILES
The command printed selected sections of two pipeline scripts and exited successfully, though part of the output was truncated.
● Found "^OUT\b|^TENSION|firstPool|isFairStart" 
pipeline/levels.py [9—13]
pipeline/publish.py [7—11]
pipeline/publish.py [209—213]
pipeline/rebot.py [4—8]
scripts/arrow.mjs [8—12]
...
18 files more
● Edited files
Updated web/src/daily.ts
The multi-edit to the daily level file was applied successfully, adding an arrow-rate field and guided-start filtering to the level selection logic.
● Edited files
Updated scripts/bots.ts
The multi-edit to the bots script succeeded, moving the arrow rate minimum constant into a shared import and re-exporting it, and removing its original declaration.
● Edited files
Updated scripts/arrow.mjs
The file scripts/arrow.mjs was created to measure the gold arrow's rates on each level and write them to a rates file.
! Running: node scripts/arrow.mjs 2>&1 | grep -E '^\*|pool|wrote'; git check-ignore -v pipeline/out/arrow_rates.json; node -e 'const i=require("./web/public/data/index.json");for(const l of i.levels.filter(l=>l.tier===1&&(l.casual??0)>=0.6&&l.start_gap_5s>=400))console.log(l.id,l.arrival,l.route_min_gap_8s)'
● node scripts/arrow.mjs 2>&1 | grep -E '^\*|pool|wrote'; git check-ignore -v pipeline/out/arrow_rates.json; node -e 'const i=require("./web/public/data/index.json");for(const l of i.levels.filter(l=>l.tier===1&&(l.casual??0)>=0.6&&l.start_gap_5s>=400))console.log(l.id,l.arrival,l.route_min_gap_8s)'
| the arrow follower from 50 jittered starts; * level 1's pool, which needs 80%
| ...
| 2911104-g2-2325-blaber-pit 22.2 988
| 2796218-g1-3351-thanatos-home 17.467 136
The arrow rate script finished successfully, with the 2 levels in level 1's pool both reaching 100% against the 80% requirement, and it listed 6 filtered levels with their arrival and route gap values.
● Opened file
tests/daily.test.ts [130 - 250]
The tests/daily.test.ts file was opened at line 140, showing test cases for the near-miss and route-gap logic.
● Opened file
tests/daily.test.ts [239 - 322]
The test file was opened at line 249 and displayed a portion of its contents, with some lines truncated in the output.
● Edited files
Updated web/src/daily.ts
The multi-edit to the daily levels file succeeded after the earlier attempt failed to match a partial line, applying four edits that refactor the clear-gap and fair-start selection logic.
● Edited files
Updated tests/daily.test.ts
The test file was edited in two places to update the fair-start expectations, and the edit completed successfully.
● Opened file
tests/daily.test.ts [1 - 111]
The file tests/daily.test.ts was opened at line 1, showing its 332 lines, with the top comments and imports visible and the rest truncated.
● Edited files
Updated tests/daily.test.ts
The multi-edit to the daily test file succeeded, adding a new test block for the first-level selection rules and updating the imports.
! Running: node scripts/arrow.mjs 2>&1 | grep -E '^\*|pool'
● node scripts/arrow.mjs 2>&1 | grep -E '^\*|pool'
| the arrow follower from 50 jittered starts; * level 1's pool, which needs 80%
| ...
| * 2911104-g2-2325-blaber-pit               100%
| level 1's pool: 3 levels, lowest 100%
The script finished successfully, showing that all three levels in level 1's pool are at 100%, the lowest of them also at 100%.
● Opened file
pipeline/tests/test_publish.py
The test file for the publish tier rules and featured pick was opened, showing 184 lines of tests built on made-up level summaries.
● Edited files
Updated pipeline/publish.py
The publish.py file was edited to also refresh each index level's arrow_rate from the arrow rates output, when that output exists.
● Edited files
Updated pipeline/tests/test_publish.py
The test file was edited to add two new tests for index refresh and arrow rates, and the edit was applied successfully.
● Edited files
Updated pipeline/run_data.sh
The shell script pipeline/run_data.sh was edited to add two comment lines and a Node command that runs scripts/arrow.mjs on the web data, followed by a publish step to index the data.
● Found "level 1|arrow follower|gold arrow" in README.md
README.md [23—27]
README.md [30—34]
README.md [64—68]
README.md [76—80]
! Running: sed -n 25p README.md | fold -w 200 | grep -n -i -E "level 1|fair|clear" 
● sed -n 25p README.md | fold -w 200 | grep -n -i -E "level 1|fair|clear" 
| 2:it shipped 130; the chase gate dropped the levels a held arrow could clear or where the bot's wins never came near a sight, and Task 24 the levels that could catch a fan in the first seconds (36 to 29
| ...
| 9:113-blaber-pit (4,808) and 2911104-g2-2325-blaber-pit (988); 2796218-g1-3351-thanatos-home, whose route passes 136 units from a sight, is no longer a level 1. Only an index without `start_gap_5s` (an
| 11: bot wins at least half the time, and whose route and casual wins pass within 400 and 350 units of a sight edge (`route_min_gap_8s`, `close_median`). Level 1 changes every day; level 2 is a tier-2 lev
The search completed successfully and found README lines stating that level 1 is chosen daily from three fair-start levels, with one previously eligible level no longer qualifying.
! Running: perl -0pi -e 's/On the shipped index 4 fair starts arrive within 30 s and 3 of them keep 300 units clear, so level 1 cycles through those 3: 2825044-g4-2404-thanatos-pit \(2,940\), 2825047-g3-2113-blaber-pit \(4,808\) and 2911104-g2-2325-blaber-pit \(988\); 2796218-g1-3351-thanatos-home, whose route passes 136 units from a sight, is no longer a level 1\./It is also a level the gold arrow leads out of: the arrow follower gets out from at least 80% of 50 jittered starts (`isGuided`, `arrow_rate`, from `scripts\/arrow.mjs` via `publish.py --index`, Task 42; never relaxed): the two limits relax counting only those, and while fewer than 3 remain the arrival limit goes. On the shipped index 2 such fair starts arrive within 30 s and keep 300 units clear, so a slow one joins them and level 1 cycles through 3: 2764759-g3-2820-thanatos-pit (45 s), 2825044-g4-2404-thanatos-pit (2,940) and 2911104-g2-2325-blaber-pit (988); 2825047-g3-2113-blaber-pit (the arrow gets out 2% of the time) and 2796218-g1-3351-thanatos-home, whose route passes 136 units from a sight, are not level 1s./' README.md && git diff --stat
● perl -0pi -e 's/On the shipped index 4 fair starts arrive within 30 s and 3 of them keep 300 units clear, so level 1 cycles through those 3: 2825044-g4-2404-thanatos-pit \(2,940\), 2825047-g3-2113-blaber-pit \(4,808\) and 2911104-g2-2325-blaber-pit \(988\); 2796218-g1-3351-thanatos-home, whose route passes 136 units from a sight, is no longer a level 1\./It is also a level the gold arrow leads out of: the arrow follower gets out from at least 80% of 50 jittered starts (`isGuided`, `arrow_rate`, from `scripts\/arrow.mjs` via `publish.py --index`, Task 42; never relaxed): the two limits relax counting only those, and while fewer than 3 remain the arrival limit goes. On the shipped index 2 such fair starts arrive within 30 s and keep 300 units clear, so a slow one joins them and level 1 cycles through 3: 2764759-g3-2820-thanatos-pit (45 s), 2825044-g4-2404-thanatos-pit (2,940) and 2911104-g2-2325-blaber-pit (988); 2825047-g3-2113-blaber-pit (the arrow gets out 2% of the time) and 2796218-g1-3351-thanatos-home, whose route passes 136 units from a sight, are not level 1s./' README.md && git diff --stat
| README.md                      |  2 +-
| ...
| web/src/daily.ts               | 55 +++++++++++++++++++++++-------
| 8 files changed, 164 insertions(+), 30 deletions(-)
The README.md text was rewritten to describe the level 1 selection criteria, and the git diff shows changes across eight files, with 164 insertions and 30 deletions.
● Edited files
Created /tmp/junie-session-261214-144937-ynk5/msg2.txt
A notes file describing Task 42.2 was created at the session's message file, recording the guided level 1 selection rules and the associated test and README updates.
! Running: git add README.md pipeline/publish.py pipeline/run_data.sh pipeline/tests/test_publish.py scripts/arrow.mjs scripts/bots.ts tests/daily.test.ts web/src/daily.ts && git commit -q -F /tmp/junie-session-261214-144937-ynk5/msg2.txt --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline | head -3 && git status --short | head
● git add README.md pipeline/publish.py pipeline/run_data.sh pipeline/tests/test_publish.py scripts/arrow.mjs scripts/bots.ts tests/daily.test.ts web/src/daily.ts && git commit -q -F /tmp/junie-session-261214-144937-ynk5/msg2.txt --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline | head -3 && git status --short | head
| 1665cb4 Task 42.2 (guided level 1): level 1 is drawn only from levels the arrow follower gets out of 80% of the time
| 2000175 Task 42.1 (route time): the gold arrow keeps the proven route's time and shows WAIT where it waits
| 1c982d7 docs/junie-tasks.md: Task 42 as given to Junie
The changes were committed successfully, with the two most recent commits being Task 42.1 and Task 42.2.
● TASK RESULT
I did items 1 and 2 of Task 42 and committed each one separately: 2000175 (guide) and 1665cb4 (level 1). I ran no tests, builds or installs here; I only ran `node scripts/arrow.mjs` to take the measurements.
### Changes
- **Item 1, the arrow keeps the route's time (2000175):**
  - The arrow now points where the proven route is 1 s after the level clock.
  - It shows a pulsing gold "WAIT" ring on the light when that point is within a quarter second of walking, or while the route is standing still on the light. It holds until the route moves on.
  - More than 600 units from where the route is now, it goes back to Task 41's nearest-point rule. Within 600 of the goal, it points at the goal.
  - The level-1 trail and the minimap line follow the route by time.
  - The arrow follower in the bot script stops pressing on WAIT.
  - Rates after the change: 22 of 29 levels are at 100% (15 after Task 41). The per-level rates are in the commit message. 2825047-g3-2113 is still at 2%.
- **Item 2, level 1 only from levels the arrow leads out of (1665cb4):**
  - Level 1 now needs an arrow rate of at least 80%.
  - The arrival and route-gap limits still relax in their existing order, but count only levels that meet the 80% rule.
  - **Your call:** `arrow.mjs` writes `pipeline/out/arrow_rates.json`, and `publish.py --index` copies it into the index as `arrow_rate`. I didn't commit a list, because level ids with rates count as GRID-derived data. `pipeline/run_data.sh` now runs both steps and needs Node 22.18+ on the remote machine.
  - **Your call, to keep at least 3:** if fewer than 3 remain even with both limits relaxed, the arrival limit is dropped for the qualifying levels. The 80% rule and the 150-unit gap floor never relax. Lowering the floor would bring back 2796218-g1-3351, which was removed after it caught a fan.
  - On the local data, level 1's pool is now 2764759-g3-2820 (a slow 45 s level), 2825044-g4-2404 and 2911104-g2-2325, all at 100%.
### Verification
- Not run here (guidelines). Commands to run on the remote sandbox:
  - `node scripts/arrow.mjs && (cd pipeline && python3 publish.py --index)` — puts `arrow_rate` into `web/public/data/index.json`. Without it the new shipped-index test fails and the guide-route data test still finds the 2% level in the pool.
  - `cd pipeline && python3 -m pytest -q`
  - `npx vitest run`, then `npx playwright test`
### Notes
- I changed one existing test on purpose in `tests/daily.test.ts`: with two quick levels and one at 35.5 s, the slow one now joins the pool to keep 3. The shipped-index arrival test now allows slow levels only for that top-up.
- New tests are in `tests/guide-route.test.ts`, `tests/daily.test.ts` and `pipeline/tests/test_publish.py`. No Playwright test checks the WAIT mark yet; `__fog.guideWait()` is exposed for one. I also updated the README's level-1 sentence.
# FILES
Updated web/src/route.ts
Updated scripts/bots.ts
Updated web/src/main.ts
Updated web/src/render.ts
Updated tests/guide-route.test.ts
Created /tmp/junie-session-261214-144937-ynk5/msg1.txt
Updated web/src/daily.ts
Updated scripts/arrow.mjs
Updated tests/daily.test.ts
Updated pipeline/publish.py
Updated pipeline/tests/test_publish.py
Updated pipeline/run_data.sh
Created /tmp/junie-session-261214-144937-ynk5/msg2.txt
exit done
```
