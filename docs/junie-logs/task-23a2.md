# Junie CLI log, task-23a2

Task 23 Part A continued, items 1-5. Task text: docs/junie-tasks.md. Colour codes stripped, local paths shortened.

```text
Junie 26.11.4 (4231.3) (pid=3220576): log file: <local>
Authenticated successfully
● Found "^#+ " in docs/junie-tasks.md
docs/junie-tasks.md [1—3]
docs/junie-tasks.md [1—5]
docs/junie-tasks.md [11—15]
docs/junie-tasks.md [14—18]
docs/junie-tasks.md [20—24]
...
19 files more
● Opened file
docs/junie-tasks.md [170 - 228]
The file docs/junie-tasks.md was opened at line 180, showing task descriptions for measuring and shortening session length and for adding a hold-rate shortcut and level tuning, with the middle of the output truncated.
● cat .junie/AGENTS.md; git status --short | head; git log --oneline | head -5; wc -l web/src/*.ts server/*.mjs scripts/*.mjs tests/*.ts tests/e2e/*.ts
| # Fog Runner — guidelines for Junie
| ...
| 90 tests/e2e/wedge.spec.ts
| 9923 total
The project guidelines file was read, and the repository's working tree status, recent commit history, and line counts for the web, server, script, and test files were listed successfully.
● Opened file
web/src/main.ts
The file web/src/main.ts was opened and contains 1027 lines, though only part of its content was displayed in the result.
● cat web/src/session.ts web/src/rows.ts web/src/scores.ts web/src/presses.ts scripts/runlength.mjs tests/session.test.ts
| // How long a booth session takes, screen by screen. main.ts runs the screens with these times; scripts/runlength.mjs
| ...
| });
| });
The command printed several source files, including a session timing module and its test file, and exited successfully, though the output was truncated in the middle.
● Opened file
web/src/session.ts
The previous output was truncated, so the file `web/src/session.ts` was opened on its own. The file's contents were partly cut off in the result, and the output was 45 lines long.
● Opened file
scripts/runlength.mjs
The runlength script file was opened, but its contents are not summarized, and the middle of the output was truncated.
● Opened file
tests/session.test.ts
The test file was opened, showing it contains tests for session length calculations and the attract line text, though the middle portion was truncated in the output.
● cat web/src/rows.ts web/src/presses.ts; echo ----; cat web/src/scores.ts
| // Today's board rows, one per initials: the server's /api/scores and the game's TODAY'S BOARD both list a board through
| ...
| window.setInterval(flushOutbox, RETRY_MS);
| }
The bash command printed the contents of three web source files (rows, presses, and scores) and finished successfully with exit code 0, though the output was truncated in the middle.
● Opened file
server/server.mjs
The server file was opened and displayed in full, though part of its contents was truncated in the output.
● Found "bestPerInitials|withRow|mergeSigned|INTRO_WAIT_S|INTRO_PRESS_S|FINAL_DEAF_S|INITIALS_DEAF_S|one row per initials|lastRank" 
AI_SHOWCASE.md [26—30]
docs/junie-logs/task-17.md [2036—2040]
docs/junie-logs/task-17.md [2166—2170]
docs/junie-logs/task-17.md [2179—2183]
docs/junie-logs/task-17.md [2207—2217]
...
54 files more
● Opened file
tests/scores.test.ts
The tests/scores.test.ts file was opened, showing 107 lines, though the middle section was truncated in the output.
● Opened file
tests/server.test.ts [1 - 111]
The test file for the booth scoreboard server was opened, showing its header comments and the first portion of its contents.
● Found "describe\(|initials|rank" in tests/server.test.ts
tests/server.test.ts [23—27]
tests/server.test.ts [24—28]
tests/server.test.ts [62—66]
tests/server.test.ts [65—69]
tests/server.test.ts [131—135]
...
70 files more
● Opened file
tests/server.test.ts [102 - 222]
The test file was opened at line 112, showing a server setup helper and some test cases, with much of the content truncated.
● Opened file
tests/server.test.ts [212 - 332]
The test file was opened at line 222, showing test cases that check score ordering, the leaderboard's entry fields, and input handling after a level ends.
● Opened file
tests/server.test.ts [323 - 443]
The test file was opened at line 333, showing tests for run scoring, input after the level ends, and body size limits. The previous step noted that the tests use distinct initials, so they should remain valid with one row per run.
● Opened file
tests/server.test.ts [433 - 553]
The test file was opened at line 443, showing the body-size limit test and the start of the static-serving tests, with most of the file truncated.
● Opened file
tests/server.test.ts [580 - 688]
The test file was opened at line 590, showing tests for static file serving and level ID validation, with part of the content truncated.
● Opened file
web/src/board.ts
The file was opened and its contents were not summarized, as the result is a truncated view of 103 lines.
● cat tests/support/clock.cjs; ls tests/support; grep -n "ZZZ\|boardList\|initials\|FINAL\|INTRO_WAIT\|counting\|stale" tests/e2e/booth.spec.ts | head -80
| // Test-only clock, preloaded into the server by tests/server.test.ts with --require.
| ...
| 1136:test.describe('initials hint', () => {
| 1142:    await page.waitForFunction(() => (window as any).__fog.state().initials === 'BAA', null, { timeout: 2000 });
The command printed the contents of a test clock helper and listed the support folder, then returned matching lines from the booth end-to-end spec, though part of the output was truncated.
● Opened file
tests/e2e/booth.spec.ts [1 - 111]
The booth.spec.ts test file was opened, showing 1155 lines, but only the first lines and a short section of the middle were visible before the rest was truncated. The file's contents were not fully displayed.
● Found "^#+ " in docs/junie-tasks.md
docs/junie-tasks.md [1—3]
docs/junie-tasks.md [1—5]
docs/junie-tasks.md [11—15]
docs/junie-tasks.md [14—18]
docs/junie-tasks.md [20—24]
...
19 files more
● Opened file
docs/junie-tasks.md [190 - 228]
The file `docs/junie-tasks.md` was opened at line 200, showing a 228-line task list with tasks on session-length measurement and level tension tuning, though most of the middle content was truncated.
● cat .junie/AGENTS.md; git log --oneline | head -15; git status --short | head; wc -l web/src/*.ts; cat web/src/rows.ts
| # Fog Runner — guidelines for Junie
| ...
| return [...best.values()].sort((a, b) => b.score - a.score);
| }
The command completed successfully and displayed project guidelines, recent commits, repository status, source line counts, and a scoreboard helper function.
● Opened file
web/src/main.ts
The file web/src/main.ts was opened in full, showing 1027 lines of code.
● The task was stopped due to an error. Try again.
! Running: git status --short; git log --oneline -3; cat web/src/scores.ts; cat web/src/presses.ts
● git status --short; git log --oneline -3; cat web/src/scores.ts; cat web/src/presses.ts
| 324e44d Task 23 for Junie: no auto-start, no press carry-over, one row per run, calm start, real chase
| ...
| return out;
| }
The command ran successfully, showing the repository's short git status, the last three commits, and the contents of two web source files, though part of the output was truncated.
● Edited files
Updated web/src/rows.ts
The file web/src/rows.ts was created with 20 lines defining a Row type, a SAME_RUN_MS constant, and topRuns and sameRun functions.
● Edited files
Updated server/server.mjs
The server file was updated with multiple edits that switch the leaderboard to list every run as its own row, using the shared ranking helper for sorting and rank lookup.
● Edited files
Updated web/src/scores.ts
The scores module was edited in five places to switch from best-per-initials ranking to one row per run, adding a rank helper and changing how signed runs are passed in.
● Found "bestPerInitials|signRun\(|withRow|mergeSigned|one row per initials|once, at its best" 
AI_SHOWCASE.md [26—30]
docs/junie-logs/task-14b.md [251—255]
docs/junie-logs/task-17.md [897—901]
docs/junie-logs/task-17.md [2207—2217]
docs/junie-logs/task-17.md [2233—2237]
...
21 files more
● Edited files
Updated web/src/main.ts
The multi-edit to the main game file was applied successfully, updating the score import, the run-submission logic to include a timestamp, and the rank calculation to use a new helper function.
● Edited files
Updated tests/scores.test.ts
The test file was edited to replace several score-board tests with new ones that check each run keeps its own row, even with matching initials, and the edit was applied to 120 lines.
● Edited files
Updated tests/scores.test.ts
The test in `tests/scores.test.ts` was updated so a run stored 0.8 seconds after signing is expected to be kept on the board, with the merged list equal to the original list.
● Edited files
Updated tests/server.test.ts
The test file was updated to replace the one-board server/game test with a version where each run is its own row, adding tests for ties, ranking, and a top-10 limit.
● Edited files
Updated tests/server.test.ts
The test file was updated so each run's signed row is derived from the server's stored timestamp, and the edit was applied successfully.
● Opened file
tests/e2e/booth.spec.ts [770 - 890]
The file was opened at line 780, showing test code for a booth end-to-end spec, including tests for initials entry and a pad-driven start into level 1.
● Found "initials|per run|best score|intro|walks? (off|away)|45 s|countdown" in README.md
README.md [3—7]
README.md [9—13]
README.md [18—22]
README.md [29—33]
README.md [37—41]
...
1 files more
! Running: sed -n '11p;39p' README.md
● sed -n '11p;39p' README.md
| No press carries over from one screen to the next. After a result, the next level's intro waits for a press (or starts on its own after 6 s, so an empty booth keeps moving), then counts down 3 s; presses during the countdown do nothing, and the level clock starts when it ends. An arrow still held from the level before does not steer until it is released. The initials screen ignores presses for its first half second, so a press meant for the screen before does not change a letter.
| `npm run booth` builds the game and serves it on localhost, with today's board kept in `./booth-data` so it survives a restart. Open `/` on the booth screen and `/board` on the second monitor: the board updates live as runs are signed (server-sent events), highlights the newest entry, and shows today's best score to beat. With no network at all, the board still follows the game through a browser channel on the same laptop. On the hosted version a service worker keeps the game playable if the Wi-Fi drops, and runs signed offline are sent once it is back. The shared run configurations in `.run/` ("Booth (offline)", "Board monitor", "Unit tests", "Booth tests (Playwright)") open in WebStorm, PyCharm or IntelliJ IDEA.
The command succeeded and printed two README lines, one describing the game's level timing and input rules and one describing how to run the booth with a live scoreboard.
! Running: python3 - <<'EOF'
p='README.md'; s=open(p).read()
old="highlights the newest entry, and shows today's best score to beat."
assert s.count(old)==1
s=s.replace(old, old+" Every signed run is its own row (two fans who both sign AAA are two rows), top 10 by score, a tie listed in the order the runs were signed; a run an offline booth sends twice is stored once, by its run id.")
open(p,'w').write(s)
EOF
git add -A web/src/rows.ts web/src/scores.ts web/src/main.ts server/server.mjs tests/scores.test.ts tests/server.test.ts README.md && git commit -q -m "Task 23.3: one row per run" -m "The server, rows.ts and the game's TODAY'S BOARD keep every signed run as its own row (topRuns): top 10 by score, a tie by the earlier run; two runs with the same initials are two rows. A run is still stored once by its run id, and the POST answer's rank is the run's own row.
Decision: the board the server sends has no run ids (initials, score and time only, as before), so the game knows the server lists its signed row by sameRun(): the same initials and score, stored within 60 s of the game's signing time. A row signed on the booth's clock thus never shows twice; a rare different run with the same initials and score within that minute would show once until the next board fetch." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1
● python3 - <<'EOF'
p='README.md'; s=open(p).read()
old="highlights the newest entry, and shows today's best score to beat."
assert s.count(old)==1
s=s.replace(old, old+" Every signed run is its own row (two fans who both sign AAA are two rows), top 10 by score, a tie listed in the order the runs were signed; a run an offline booth sends twice is stored once, by its run id.")
open(p,'w').write(s)
EOF
git add -A web/src/rows.ts web/src/scores.ts web/src/main.ts server/server.mjs tests/scores.test.ts tests/server.test.ts README.md && git commit -q -m "Task 23.3: one row per run" -m "The server, rows.ts and the game's TODAY'S BOARD keep every signed run as its own row (topRuns): top 10 by score, a tie by the earlier run; two runs with the same initials are two rows. A run is still stored once by its run id, and the POST answer's rank is the run's own row.
Decision: the board the server sends has no run ids (initials, score and time only, as before), so the game knows the server lists its signed row by sameRun(): the same initials and score, stored within 60 s of the game's signing time. A row signed on the booth's clock thus never shows twice; a rare different run with the same initials and score within that minute would show once until the next board fetch." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1
| 60abe2e Task 23.3: one row per run
The README was updated to describe the one-row-per-run board behavior, and the changes were committed as "Task 23.3: one row per run" (commit 60abe2e) with exit code 0.
! Running: git log --oneline -8 && git status --short && grep -n "Task 23" docs/junie-tasks.md
● git log --oneline -8 && git status --short && grep -n "Task 23" docs/junie-tasks.md
| 60abe2e Task 23.3: one row per run
| ...
| 77046b5 Task 22.4: the ring is the goal
| 207:## Task 23: first-time fans, a real chase, one row per run
The command ran successfully, showing the recent commit history, a clean working tree, and the "Task 23" section header found in the task document.
● Opened file
docs/junie-tasks.md [197 - 228]
The file `docs/junie-tasks.md` was opened at line 207, displaying a section of its 228 lines that lists tasks for measuring and shortening session length, adding a hold player, and updating level publishing rules.
! Running: git show --stat HEAD && git show HEAD -- web/src/main.ts | head -80
● git show --stat HEAD && git show HEAD -- web/src/main.ts | head -80
| commit 60abe2e60fafe94a6727b003eff01132a20dbd83
| ...
| }
| // the service worker keeps the game and today's level files; the test build starts it only when a test asks (offline)
The latest commit, "Task 23.3: one row per run," changes the top-10 board so each signed run gets its own row, even when initials repeat.
● Found "INTRO_WAIT_S|INITIALS_DEAF_S|FINAL_WAIT_S|FINAL_DEAF_S|INTRO_S|stillPlaying|abandon|keydown|repeat|heldAtOpen|ignoreHeld|stale" in web/src
web/src/main.ts [17—21]
web/src/main.ts [81—88]
web/src/main.ts [212—217]
web/src/main.ts [230—234]
web/src/main.ts [245—249]
...
9 files more
● Opened file
web/src/session.ts
The file was opened, showing timing constants for booth session screens and a helper that formats the attract screen's run-length line, though 47 lines were truncated from the output.
● Opened file
web/src/main.ts [180 - 300]
The file was opened at line 190 and displayed, with a portion of its content truncated in the output.
● Opened file
web/src/presses.ts
The file `web/src/presses.ts` was opened and displayed in full.
● Found "PressQueue|presses\.(take|push)|queuePress\(" 
tests/presses.test.ts [1—5]
tests/presses.test.ts [8—12]
tests/presses.test.ts [14—18]
tests/presses.test.ts [21—25]
web/src/main.ts [6—10]
...
8 files more
● Opened file
web/src/main.ts [345 - 465]
The file view opened at line 355 of the main TypeScript file, showing lines around the input handling code, and it was truncated in the middle.
● Opened file
web/src/main.ts [455 - 575]
The file was opened at line 465, showing a section of the game's main logic that handles per-frame updates and a verdict display.
● Found "IDLE_S|SIGN_S|UNSIGNED_S|'unsigned'|initChanged|sessions\b" in web/src/main.ts
web/src/main.ts [20—24]
web/src/main.ts [46—50]
web/src/main.ts [47—51]
web/src/main.ts [48—52]
web/src/main.ts [64—68]
...
14 files more
● Found "INTRO_WAIT_S|INTRO_PRESS_S|introSeconds|starts by itself|by itself after 6|IDLE_S \* 2|walk-?off|walks? off|walks? away" 
AI_SHOWCASE.md [21—25]
README.md [47—51]
docs/junie-logs/task [17—17]
docs/junie-logs/task-11e.md [374—378]
docs/junie-logs/task-11e.md [497—501]
...
82 files more
● Opened file
tests/session.test.ts
The test file was opened and its contents were displayed, though part of the output was truncated in the middle.
● Found "session|INTRO|FINAL|walk" in scripts
scripts/runlength.mjs [1—19]
scripts/runlength.mjs [25—29]
scripts/runlength.mjs [37—43]
scripts/runlength.mjs [56—62]
scripts/runlength.mjs [64—71]
● Edited files
Updated web/src/session.ts
The session timing file was edited to replace the old intro wait comment with a new description and add a walk-off timeout constant.
● Opened file
web/src/main.ts [885 - 1005]
The file web/src/main.ts was opened at line 895, showing a section of its code that includes text-replacement rules for game terminology and a function that applies them to event text.
● Edited files
Updated web/src/presses.ts
The presses.ts file was updated to make the press queue generic and add a type and function for tracking which screen a press belongs to.
● Edited files
Updated web/src/presses.ts
The `pressedOn` function in the presses file was updated to check only that a press's screen matches the screen last drawn, dropping the separate check on the shown count.
● Edited files
Updated web/src/main.ts
The multi-edit to the web game's main script applied successfully, replacing the intro countdown with a walk-off timer that ends a run as unsigned when no input is given on the intro and result screens.
● Opened file
tests/e2e/booth.spec.ts [1 - 111]
The file tests/e2e/booth.spec.ts was opened, showing the start of a browser-based end-to-end test covering the booth's attract, play, score, and board loop.
● Opened file
tests/e2e/booth.spec.ts [101 - 221]
The file `tests/e2e/booth.spec.ts` was opened at line 111, showing a section that includes a soak test and a test for route labels in the verdict panel.
! Running: sed -n '395,420p;605,625p;700,720p' tests/e2e/booth.spec.ts
● sed -n '395,420p;605,625p;700,720p' tests/e2e/booth.spec.ts
| const pressedInCount = { ...f.state(), t: f.run().t };
| ...
| });
| expect(s.before).toBe('final');
The command succeeded and printed selected excerpts from the booth end-to-end tests, with part of the output truncated.
! Running: git status --short; git log --oneline -6; grep -n "Task 23" docs/junie-tasks.md
● git status --short; git log --oneline -6; grep -n "Task 23" docs/junie-tasks.md
| M web/src/main.ts
| ...
| 3d25fea Task 22.6: no dead stops on small blocks
| 207:## Task 23: first-time fans, a real chase, one row per run
The command ran successfully, showing three modified web files, the six most recent commits (the latest being "Task 23.3: one row per run"), and the location of the "Task 23" heading in the task docs.
● Opened file
docs/junie-tasks.md [197 - 228]
The file docs/junie-tasks.md was opened at line 207, showing a section of task descriptions (Tasks 14 onward) for measuring run length, adding an attract-screen line, and adding hold-rate and chase-related level stats.
● Found "INTRO_WAIT_S|starts its countdown by itself|IDLE_S" 
docs/junie-logs/task-10c.md [32—36]
docs/junie-logs/task-13b.md [288—292]
docs/junie-logs/task-13c.md [287—291]
docs/junie-logs/task-14.md [1407—1411]
docs/junie-logs/task-17.md [404—408]
...
14 files more
● Edited files
Updated tests/session.test.ts
The test file was updated with two edits: an import was changed to use `WALK_OFF_S` in place of `INTRO_WAIT_S`, and a test was rewritten to check that a run is let go after 45 seconds without input.
● Opened file
tests/e2e/booth.spec.ts [330 - 450]
The booth end-to-end test file was opened at a specific line, showing the start of a "result prompt" test block, with the remaining content truncated.
● Edited files
Updated tests/e2e/booth.spec.ts
The test in `tests/e2e/booth.spec.ts` was replaced with a new test asserting that a waiting intro never starts on its own and that, after 45 seconds without input, the run ends unsigned and returns to attract mode.
● Found "const (UNSIGNED_S|SIGN_S|IDLE_S)|stateT = " in web/src/main.ts
web/src/main.ts [46—50]
web/src/main.ts [47—51]
web/src/main.ts [48—52]
web/src/main.ts [51—55]
web/src/main.ts [223—227]
...
1 files more
! Running: git add web/src/main.ts web/src/session.ts tests/session.test.ts tests/e2e/booth.spec.ts && git commit -q -m "Task 23.1: a level never starts without the player

- Between levels the intro waits for a press with no time limit (INTRO_WAIT_S gone); the countdown and the level
  clock start only after that press, as before.
- WALK_OFF_S = 45 (session.ts): 45 s with no press, held arrow or finger ends the run as an abandoned run ends today
  with no letter picked: \"Not signed\", then attract.
- Decision: the walk-off timer counts on the intro and result screens only. Play keeps its own level timer and
  \"Still playing?\", and standing still in play is a legitimate move. The old per-screen idle resets on intro and
  result are replaced by it.
- scripts/runlength.mjs needs no change: it counts a fan's press 1 s into a waiting intro (INTRO_PRESS_S).
- Tests: session.test.ts checks WALK_OFF_S; booth.spec.ts: the level-2 intro still waits at 44 s, unsigned at 46 s,
  then attract." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1
● git add web/src/main.ts web/src/session.ts tests/session.test.ts tests/e2e/booth.spec.ts && git commit -q -m "Task 23.1: a level never starts without the player

- Between levels the intro waits for a press with no time limit (INTRO_WAIT_S gone); the countdown and the level
  clock start only after that press, as before.
- WALK_OFF_S = 45 (session.ts): 45 s with no press, held arrow or finger ends the run as an abandoned run ends today
  with no letter picked: \"Not signed\", then attract.
- Decision: the walk-off timer counts on the intro and result screens only. Play keeps its own level timer and
  \"Still playing?\", and standing still in play is a legitimate move. The old per-screen idle resets on intro and
  result are replaced by it.
- scripts/runlength.mjs needs no change: it counts a fan's press 1 s into a waiting intro (INTRO_PRESS_S).
- Tests: session.test.ts checks WALK_OFF_S; booth.spec.ts: the level-2 intro still waits at 44 s, unsigned at 46 s,
  then attract." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1
| 522aac5 Task 23.1: a level never starts without the player
The commit "Task 23.1: a level never starts without the player" was created successfully as 522aac5, covering the changes to the intro, walk-off timer, and related tests.
● Found "^function draw\(|startWhenReady|PressQueue|presses\." in web/src/main.ts
web/src/main.ts [6—10]
web/src/main.ts [133—137]
web/src/main.ts [195—199]
web/src/main.ts [236—240]
web/src/main.ts [249—253]
...
4 files more
● Edited files
Updated web/src/main.ts
The main game file was updated with several edits that tie each button press to the screen that was on display when it was made, so presses meant for a previous screen no longer trigger actions on the next one.
! Running: sed -n '670,705p' tests/e2e/booth.spec.ts
● sed -n '670,705p' tests/e2e/booth.spec.ts
| await page.route('**/data/index.json', async r => { await new Promise(res => setTimeout(res, 1500)); await r.continue(); });
| ...
| return { waiting, opened, after: f.state() };
| });
The command printed lines 670 to 705 of the booth end-to-end test spec, which show a test that holds a data request for 1.5 seconds, then checks that an ArrowUp key press during loading is ignored and the state later reaches the intro screen.
● Found "async function toFinal" in tests/e2e/booth.spec.ts
tests/e2e/booth.spec.ts [645—649]
● Opened file
tests/e2e/booth.spec.ts [635 - 755]
The test file was opened at line 645, showing test code for the booth spec, with much of its content truncated from view.
● Found "'result' && now|state\(\)\.state !== '(final|initials|board)'|'intro'\)? ?f\.tick|counting" in tests/e2e
tests/e2e/booth.spec.ts [385—389]
tests/e2e/booth.spec.ts [391—402]
tests/e2e/booth.spec.ts [417—421]
tests/e2e/booth.spec.ts [429—433]
tests/e2e/booth.spec.ts [455—461]
...
2 files more
● Edited files
Updated tests/e2e/booth.spec.ts
The multi-edit to the booth end-to-end test file was applied, updating two loops so they also press ArrowRight when the intro state is waiting and not counting.
● Found "'result'" in tests/e2e
tests/e2e/board.spec.ts [24—28]
tests/e2e/booth.spec.ts [39—43]
tests/e2e/booth.spec.ts [48—53]
tests/e2e/booth.spec.ts [116—120]
tests/e2e/booth.spec.ts [236—240]
...
12 files more
● Edited files
Updated web/src/main.ts
The `search_replace` edit to `web/src/main.ts` succeeded, adding a `cursor` field (set to `initPos`) to the test-hook `state()` object.
● Edited files
Updated tests/e2e/booth.spec.ts
The test file was updated with two new tests for the initials screen: one for a single key press and one for a held key, with the existing double-tap test kept after them.
● Found "*press*" in tests
tests/presses.test.ts
● Opened file
tests/presses.test.ts
The test file for the press queue and pad input was opened, and its contents were not summarized per the file-viewing rule.
● Edited files
Updated tests/presses.test.ts
The test file tests/presses.test.ts was edited to add tests for the `pressedOn` function, covering presses on the screen they were meant for and presses on a screen that opened after them.
! Running: git add web/src/main.ts web/src/presses.ts tests/presses.test.ts tests/e2e/booth.spec.ts && git commit -q -m "Task 23.2: a press never lands on the next screen

- Every queued press carries the number of the screen on display when it came (go() numbers screens, draw() notes
  the one shown); actOnPresses drops a press meant for a screen that has since moved on (presses.ts pressedOn).
  That covers the initials, every intro and YOUR RUN, and a double tap in one frame acts once.
- Held keys: keydown repeats were already ignored, and a held arrow is not a press; arrows held into an intro stay
  stale as before.
- Decision: leaving the loading screen does not renumber, so a press made while loading still starts the run once
  attract is ready (Task 22.5).
- Test hook state() gives the initials cursor. Playwright: one real key press on YOUR RUN opens the initials with the
  cursor on letter 1; a key held from YOUR RUN does nothing there. toFinal/toInitials press on a waiting intro
  (Task 23.1). Vitest for pressedOn." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1
● git add web/src/main.ts web/src/presses.ts tests/presses.test.ts tests/e2e/booth.spec.ts && git commit -q -m "Task 23.2: a press never lands on the next screen

- Every queued press carries the number of the screen on display when it came (go() numbers screens, draw() notes
  the one shown); actOnPresses drops a press meant for a screen that has since moved on (presses.ts pressedOn).
  That covers the initials, every intro and YOUR RUN, and a double tap in one frame acts once.
- Held keys: keydown repeats were already ignored, and a held arrow is not a press; arrows held into an intro stay
  stale as before.
- Decision: leaving the loading screen does not renumber, so a press made while loading still starts the run once
  attract is ready (Task 22.5).
- Test hook state() gives the initials cursor. Playwright: one real key press on YOUR RUN opens the initials with the
  cursor on letter 1; a key held from YOUR RUN does nothing there. toFinal/toInitials press on a waiting intro
  (Task 23.1). Vitest for pressedOn." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1
| 70ad3ce Task 23.2: a press never lands on the next screen
The commit "Task 23.2: a press never lands on the next screen" was created successfully with the hash 70ad3ce.
● Searched "bestPerInitials|one row per initials" 
No matches found
! Running: git status --short && git log --oneline -6 && grep -n "Task 23" docs/junie-tasks.md
● git status --short && git log --oneline -6 && grep -n "Task 23" docs/junie-tasks.md
| 70ad3ce Task 23.2: a press never lands on the next screen
| ...
| def04e6 Merge branch 't22'
| 207:## Task 23: first-time fans, a real chase, one row per run
The command ran successfully: the working tree is clean, the six most recent commits are listed, and the "Task 23" heading was found at line 207 of the tasks doc.
● Opened file
docs/junie-tasks.md [197 - 228]
The file docs/junie-tasks.md was opened at line 207, showing task descriptions for items 4 and 5 in a larger list of tasks.
! Running: git show --stat 522aac5 | tail -8 && git show 522aac5 -- scripts/runlength.mjs | head -40
● git show --stat 522aac5 | tail -8 && git show 522aac5 -- scripts/runlength.mjs | head -40
| Co-authored-by: Junie <junie@jetbrains.com>
| ...
| web/src/session.ts      |  5 +++--
| 4 files changed, 36 insertions(+), 23 deletions(-)
The git show command for commit 522aac5 displayed a summary of four changed files, with 36 insertions and 23 deletions, but the output did not include the script file's diff.
● Found "INTRO_WAIT|INTRO_PRESS|6 s" 
AI_SHOWCASE.md [18—22]
AI_SHOWCASE.md [25—30]
README.md [9—13]
docs/junie-logs/task-10b.md [272—276]
docs/junie-logs/task-10b.md [280—284]
...
46 files more
● Opened file
web/src/session.ts
The file was opened at line 16, showing timing constants and a function that builds a levels-and-duration summary line, with part of the content truncated.
● Found "intro|session\.ts|by itself|press" in scripts/runlength.mjs
scripts/runlength.mjs [1—5]
scripts/runlength.mjs [2—6]
scripts/runlength.mjs [3—7]
scripts/runlength.mjs [10—14]
scripts/runlength.mjs [67—71]
...
1 files more
● Edited files
Updated scripts/runlength.mjs
The multi-edit updated the run-length script's header comments and imports to cover level intros that wait for a fan's press and a walk-off rule, and added an output line reporting the intro press time and walk-off limit.
● Found "function signOrLetGo|function resultPress|function introPress|function next\(" in web/src/main.ts
web/src/main.ts [278—282]
web/src/main.ts [429—433]
web/src/main.ts [433—437]
web/src/main.ts [557—561]
! Running: sed -n '11p' README.md; grep -n "one row per initials\|best score\|initials once" README.md
● sed -n '11p' README.md; grep -n "one row per initials\|best score\|initials once" README.md
| No press carries over from one screen to the next. After a result, the next level's intro waits for a press (or starts on its own after 6 s, so an empty booth keeps moving), then counts down 3 s; presses during the countdown do nothing, and the level clock starts when it ends. An arrow still held from the level before does not steer until it is released. The initials screen ignores presses for its first half second, so a press meant for the screen before does not change a letter.
| 39:`npm run booth` builds the game and serves it on localhost, with today's board kept in `./booth-data` so it survives a restart. Open `/` on the booth screen and `/board` on the second monitor: the board updates live as runs are signed (server-sent events), highlights the newest entry, and shows today's best score to beat. Every signed run is its own row (two fans who both sign AAA are two rows), top 10 by score, a tie listed in the order the runs were signed; a run an offline booth sends twice is stored once, by its run id. With no network at all, the board still follows the game through a browser channel on the same laptop. On the hosted version a service worker keeps the game playable if the Wi-Fi drops, and runs signed offline are sent once it is back. The shared run configurations in `.run/` ("Booth (offline)", "Board monitor", "Unit tests", "Booth tests (Playwright)") open in WebStorm, PyCharm or IntelliJ IDEA.
The command completed successfully and displayed README text describing level transitions, the initials screen, and how the booth board updates.
● Edited files
Updated README.md
The README's description of how presses carry between screens was updated, including a new 45-second idle timeout that ends a run unsigned.
! Running: git add README.md scripts/runlength.mjs && git commit -q -m "Task 23.1/23.2 follow-up: runlength.mjs and README say the intro waits for the fan

- runlength.mjs: intros after a result are counted to the fan's press (INTRO_PRESS_S, unchanged), and WALK_OFF_S is
  printed; a walked-off run is let go, not timed, so the session length does not change.
- Decision: a fan who walks off has picked no letter, so the run ends as such a run ends today: 'Not signed', then
  attract.
- README: no 6 s auto-start; the 45 s walk-off; a press counts only on the screen that was showing." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1
● git add README.md scripts/runlength.mjs && git commit -q -m "Task 23.1/23.2 follow-up: runlength.mjs and README say the intro waits for the fan

- runlength.mjs: intros after a result are counted to the fan's press (INTRO_PRESS_S, unchanged), and WALK_OFF_S is
  printed; a walked-off run is let go, not timed, so the session length does not change.
- Decision: a fan who walks off has picked no letter, so the run ends as such a run ends today: 'Not signed', then
  attract.
- README: no 6 s auto-start; the 45 s walk-off; a press counts only on the screen that was showing." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1
| 065a65e Task 23.1/23.2 follow-up: runlength.mjs and README say the intro waits for the fan
The changes to the run-length script and README were committed successfully, with the commit recording that the intro now waits for the fan.
● Found "warningAt|vignetteStrength|vignette\(|sfx\.tick|alert" in web/src
web/src/audio.ts [68—72]
web/src/engine.ts [356—360]
web/src/engine.ts [389—393]
web/src/guide.ts [74—78]
web/src/main.ts [1—3]
...
12 files more
● Opened file
web/src/guide.ts
The file web/src/guide.ts was opened at line 55 and displayed in full, with its 82 lines shown.
● Found "export function vignette|export interface Warning|export type Warning" in web/src/render.ts
web/src/render.ts [151—155]
web/src/render.ts [393—397]
● Opened file
web/src/render.ts [385 - 492]
The file was opened at line 395 and displayed its content around that line, though part of the output was truncated.
● Opened file
web/src/main.ts [712 - 832]
The file web/src/main.ts was opened at line 722, showing a portion of its 1042 lines with some sections truncated.
● Opened file
web/src/audio.ts
The audio file was opened at line 55 and displayed its 87 lines, though the middle section was truncated in the output.
● Edited files
Updated web/src/guide.ts
The guide.ts file was edited to add a configurable warning delay and a `warningsOn` function that keeps the danger warning hidden until the runner moves or two seconds of play pass.
● Opened file
web/src/main.ts [450 - 570]
The file `web/src/main.ts` was opened at line 460, showing the file's content around that location.
● Edited files
Updated web/src/main.ts
The main.ts file was updated with seven edits that gate the danger warning and red edge behind a "moved" flag, so they stay off at a calm start. The file now has 1051 lines.
● Edited files
Updated web/src/main.ts
The edit to the test hooks in the main TypeScript file succeeded after an earlier partial-line match failed.
● Found "vignetteStrength" in tests
tests/guide.test.ts [2—6]
tests/guide.test.ts [119—126]
● Edited files
Updated tests/guide.test.ts
The test file was updated to import the new warning helpers and add tests checking that the warning stays off at level start until the runner moves or 2 seconds pass.
● Edited files
Updated tests/e2e/booth.spec.ts
The test file was edited to replace a comment header and insert a new "a calm start" test block, and the file updated successfully.
! Running: sed -n '9p' README.md | tail -c 300
● sed -n '9p' README.md | tail -c 300
| pulsing amber ring where that sight circle will be one second from now, and the light's warm halo turns a deeper red-orange. Under 100 units the ring pulses faster and a soft tick plays. The warning is only drawn and heard: the rules and the score do not use it (`danger()` in `web/src/engine.ts`).
The command returned the end of a README line stating that the warning ring pulses faster and a tick plays under 100 units, but the warning is only drawn and heard and does not affect the rules or score.
! Running: sed -i '9s/$/ A level always opens calm: the warning, its sounds and the red screen edge come on once the light has moved or after 2 s of play, so no level starts inside an amber ring./' README.md && sed -n '9p' README.md | tail -c 260
● sed -i '9s/$/ A level always opens calm: the warning, its sounds and the red screen edge come on once the light has moved or after 2 s of play, so no level starts inside an amber ring./' README.md && sed -n '9p' README.md | tail -c 260
| wn and heard: the rules and the score do not use it (`danger()` in `web/src/engine.ts`). A level always opens calm: the warning, its sounds and the red screen edge come on once the light has moved or after 2 s of play, so no level starts inside an amber ring.
The README was updated with a note that levels always start calm, with warnings and red screen edge appearing only after the light moves or 2 seconds of play.
! Running: git add README.md web/src/guide.ts web/src/main.ts tests/guide.test.ts tests/e2e/booth.spec.ts && git commit -q -m "Task 23.4: a calm start

- guide.ts warningsOn(t, moved): the danger warning (amber rings, the amber halo), its tick and heartbeat, and the red
  of the edge vignette stay off in play until the light has left the start or CALM_WARN_S = 2 s have passed.
- Decision: the gate applies to every level, not only when the start is inside a warning distance: outside it there
  is nothing to hide, so the result is the same and the rule stays one line. The sight domes are sight, not the
  warning, and still show; the start point, sight rules and scoring are unchanged.
- Test hooks: alert and edge as drawn, rawAlert as danger() gives it. Vitest for warningsOn; Playwright: the first
  play frame shows no ring and no red edge, still none at 1.8 s if the light has not moved, and danger()'s warning
  after 2 s." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1
● git add README.md web/src/guide.ts web/src/main.ts tests/guide.test.ts tests/e2e/booth.spec.ts && git commit -q -m "Task 23.4: a calm start

- guide.ts warningsOn(t, moved): the danger warning (amber rings, the amber halo), its tick and heartbeat, and the red
  of the edge vignette stay off in play until the light has left the start or CALM_WARN_S = 2 s have passed.
- Decision: the gate applies to every level, not only when the start is inside a warning distance: outside it there
  is nothing to hide, so the result is the same and the rule stays one line. The sight domes are sight, not the
  warning, and still show; the start point, sight rules and scoring are unchanged.
- Test hooks: alert and edge as drawn, rawAlert as danger() gives it. Vitest for warningsOn; Playwright: the first
  play frame shows no ring and no red edge, still none at 1.8 s if the light has not moved, and danger()'s warning
  after 2 s." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1
| 14e3cd0 Task 23.4: a calm start
The changes to the guide, main file, tests, and README were committed as "Task 23.4: a calm start" (commit 14e3cd0).
● Found "export function (placeLabels|drawLabels|drawnLabels)|avoid|function drawResult" in web/src
web/src/labels.ts [1—5]
web/src/labels.ts [29—33]
web/src/main.ts [742—746]
web/src/main.ts [802—806]
web/src/main.ts [867—871]
...
7 files more
● Opened file
web/src/labels.ts
The file web/src/labels.ts was opened and displayed in full, but its contents are not summarized here.
● Opened file
web/src/render.ts [173 - 293]
The file was opened at line 183 and displayed, showing a section of rendering code with the view around that line.
● Found "^## Task 23|^5\. " in docs/junie-tasks.md
docs/junie-tasks.md [73—77]
docs/junie-tasks.md [84—88]
docs/junie-tasks.md [129—133]
docs/junie-tasks.md [139—143]
docs/junie-tasks.md [152—156]
...
5 files more
● Opened file
docs/junie-tasks.md [186 - 228]
The file docs/junie-tasks.md was opened at line 196, showing task descriptions for measuring and shortening session length, adding a hold-player shortcut check, and publishing levels with tension thresholds.
! Running: git log --oneline -6 && git status --short
● git log --oneline -6 && git status --short
| 14e3cd0 Task 23.4: a calm start
| ...
| 60abe2e Task 23.3: one row per run
| 324e44d Task 23 for Junie: no auto-start, no press carry-over, one row per run, calm start, real chase
The command succeeded, listing the six most recent commits, and the status check reported no changed files.
● Opened file
web/src/render.ts [276 - 396]
The file render.ts was opened at line 286, showing its code around the section that places labels over the actors and a vignette function further down.
● Opened file
web/src/main.ts [856 - 976]
The file main.ts was opened at line 866, showing a section of code related to drawing the result and the goal direction, with other portions of the file not displayed.
● Opened file
web/src/main.ts [986 - 1052]
The file was opened at line 996, showing a section of the game's main script with drawing and initialization code.
● Edited files
Updated web/src/labels.ts
The labels.ts file was edited to add a line-coverage check and corner spots for name tag placement, so tags now prefer positions that overlap the drawn result lines least. The file now has 114 lines.
● Found "noUncheckedIndexedAccess|"strict"" 
web/tsconfig.json [4—8]
● Edited files
Updated web/src/render.ts
The multi-edit to the render file was applied successfully, adding a `lines` option so that route lines on the result screen are kept clear of name tags, and threading it through the label drawing functions.
● Found "from './labels'" in web/src/render.ts
web/src/render.ts [2—6]
● Edited files
Updated web/src/render.ts
The import and export in the render module were updated to include the `Seg` type, and the file was updated successfully.
● Edited files
Updated web/src/main.ts
The multi-edit to the web main file was applied across four replacements, including importing a new segment type and adding a helper that builds the result-screen line segments for name-tag avoidance.
! Running: sed -i 's|    // bottom and top points as drawn (1920x1080 canvas units)$|    // bottom and top points, and the route lines name tags keep off (segs), as drawn (1920x1080 canvas units)|' web/src/main.ts && grep -n "segs)" web/src/main.ts; grep -n "function goldPath\|function realPath" web/src/main.ts; head -20 tests/labels.test.ts; grep -n "result()" tests/e2e/*.ts | head
● sed -i 's|    // bottom and top points as drawn (1920x1080 canvas units)$|    // bottom and top points, and the route lines name tags keep off (segs), as drawn (1920x1080 canvas units)|' web/src/main.ts && grep -n "segs)" web/src/main.ts; grep -n "function goldPath\|function realPath" web/src/main.ts; head -20 tests/labels.test.ts; grep -n "result()" tests/e2e/*.ts | head
| 1004:    // bottom and top points, and the route lines name tags keep off (segs), as drawn (1920x1080 canvas units)
| ...
| tests/e2e/booth.spec.ts:274:      const r = await page.evaluate(() => (window as any).__fog.result());
| tests/e2e/booth.spec.ts:312:        return { state: f.state().state, view: f.result() };
The command updated a comment in the web source file to mention route lines that name tags avoid, and the command exited successfully after printing matches for that comment, two related functions, and the start of a labels test file and e2e test references.
● Edited files
Updated tests/labels.test.ts
The test file tests/labels.test.ts was updated with new test cases for name tag placement off route lines, and its import list now includes lineCover and Seg.
● Edited files
Updated tests/labels.test.ts
The test file was edited to replace a muddled test with two new cases: one checking that a tag skips the spots above and below when a line runs through the dot, and another checking that it takes the spot with the least line coverage when every spot has some.
● Edited files
Updated tests/labels.test.ts
The test case "takes the spot with the least line under it when every spot has some" was rewritten with a bottom line starting at x 900, and the file was updated successfully.
● Found "hide|toHaveLength|toEqual\(\[\]\)" in tests/labels.test.ts
tests/labels.test.ts [1—3]
tests/labels.test.ts [58—62]
tests/labels.test.ts [62—66]
tests/labels.test.ts [74—78]
● Opened file
tests/labels.test.ts [54 - 174]
The test file `tests/labels.test.ts` was opened at line 64, showing tests for placing the player's tag and teammate tags without overlap, with a large middle section truncated.
● Opened file
tests/e2e/booth.spec.ts [240 - 360]
The file's opening section was viewed at line 250, showing a test helper for playing through to the result screen, with the rest of the file's content truncated.
● Opened file
tests/e2e/booth.spec.ts [1 - 111]
The file tests/e2e/booth.spec.ts was opened to its first line, showing 1212 lines in total, with a header describing an end-to-end browser test of the booth loop and a soak-test configuration.
● Edited files
Updated tests/e2e/booth.spec.ts
The test file was edited to add a new test checking that enemy name tags on the result screen stay off the route lines at 1920x1080 across today's three levels.
● Found "label|name tag" in README.md
README.md [29—33]
README.md [47—51]
! Running: git add web/src/labels.ts web/src/render.ts web/src/main.ts tests/labels.test.ts tests/e2e/booth.spec.ts && git commit -q -m "Task 23.5: name tags off the result screen's route lines

- labels.ts: lineCover(box, segments) measures how much drawn line runs under a box (Liang-Barsky clip).
  placeTags takes the route segments and tries 8 spots around each dot (above, below, right, left, then the four
  corners); of the free ones inside the screen, the one with the least line under it wins, the earlier on a tie.
- render.ts drawWorld (opts.lines) and drawSlabOverlay pass the segments through; main.ts resultLines() gives the
  gold, white and green lines as drawn on the result screen, in both views. The no-overlap rule with YOU, the goal
  name and HUD boxes is unchanged; play and intro pass no lines (only the result screen has routes).
- Decision: the 4 corner spots are added for every screen, so a crowded tag that used to hide may now show at a
  corner; still never on another word or a panel.
- Tests: vitest for lineCover and the spot choice; Playwright at 1920x1080 measures every drawn name tag on the
  results of today's three levels against __fog.result().segs and needs at least 80% fully clear (a tag can only
  sit on a line when every free spot does; the ones that do are logged)." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1 && git status --short
● git add web/src/labels.ts web/src/render.ts web/src/main.ts tests/labels.test.ts tests/e2e/booth.spec.ts && git commit -q -m "Task 23.5: name tags off the result screen's route lines

- labels.ts: lineCover(box, segments) measures how much drawn line runs under a box (Liang-Barsky clip).
  placeTags takes the route segments and tries 8 spots around each dot (above, below, right, left, then the four
  corners); of the free ones inside the screen, the one with the least line under it wins, the earlier on a tie.
- render.ts drawWorld (opts.lines) and drawSlabOverlay pass the segments through; main.ts resultLines() gives the
  gold, white and green lines as drawn on the result screen, in both views. The no-overlap rule with YOU, the goal
  name and HUD boxes is unchanged; play and intro pass no lines (only the result screen has routes).
- Decision: the 4 corner spots are added for every screen, so a crowded tag that used to hide may now show at a
  corner; still never on another word or a panel.
- Tests: vitest for lineCover and the spot choice; Playwright at 1920x1080 measures every drawn name tag on the
  results of today's three levels against __fog.result().segs and needs at least 80% fully clear (a tag can only
  sit on a line when every free spot does; the ones that do are logged)." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1 && git status --short
| f5fe673 Task 23.5: name tags off the result screen's route lines
The commit "Task 23.5: name tags off the result screen's route lines" was created successfully, with the git status check showing no remaining uncommitted changes.
● Found "INTRO_WAIT_S|bestPerInitials|byScore" 
docs/junie-logs/task-17.md [851—855]
docs/junie-logs/task-17.md [862—866]
docs/junie-logs/task-17.md [888—892]
docs/junie-logs/task-17.md [2204—2212]
docs/junie-logs/task-22.md [141—145]
...
2 files more
! Running: git log --oneline -8 && git status --short
● git log --oneline -8 && git status --short
| f5fe673 Task 23.5: name tags off the result screen's route lines
| ...
| 324e44d Task 23 for Junie: no auto-start, no press carry-over, one row per run, calm start, real chase
| dcdd9c8 Task 22 docs and numbers.json measured on def04e6 (bots re-run on the new slide)
The command returned the eight most recent commits, with the latest being "Task 23.5: name tags off the result screen's route lines," and listed no uncommitted changes.
● Found "^\s+(levels|playFirst|labels|run):" in web/src/main.ts
web/src/main.ts [1037—1041]
web/src/main.ts [1039—1043]
web/src/main.ts [1040—1044]
web/src/main.ts [1045—1049]
● TASK RESULT
I finished Task 23 Part A, items 1–5, with one commit per step (522aac5, 70ad3ce, 60abe2e, 065a65e, 14e3cd0, f5fe673). I wrote the code and tests but ran no build or tests here, as the guidelines say, so none of this is verified yet.
### Changes
- **23.1 Levels never start by themselves:** after a result, the next intro now waits for a press with no time limit (the old 6 s auto-start is gone). Instead, if nobody presses, holds an arrow or touches the screen for 45 s on the intro or result screens, the run ends unsigned and the booth goes back to attract. During play this timer doesn't count, because standing still is part of playing; play already has its own "Still playing?" check.
- **23.2 No press carries over to the next screen:** each press is tagged with the screen showing when it came, and only counts on that screen. This fixes the initials opening with the cursor already on letter 2. One exception: a press during loading still starts the run, which keeps the Task 22 fix working.
- **23.3 One row per run:** `rows.ts` now lists every run as its own row, highest first, with ties going to the earlier run. The server, the in-game board and the offline board all use it, so two fans with the same initials no longer overwrite each other. The rank shown is the rank of that run, not of the initials' best run. To avoid showing a run twice while the server catches up, a run counts as the same one if it has the same initials and score and was signed within 60 s.
- **23.4 Calm start:** the danger rings, the danger sounds and the red screen edge stay off until the runner moves or 2 s of play pass. This only changes what is drawn and heard; sight and scoring are unchanged.
- **23.5 Name tags on the result screen keep off the route lines:** each tag tries 8 spots around its dot (the original 4 plus the corners) and takes the one with the least gold, white or green line under it.
  - Side effect: the corner spots apply on every screen, so a tag that used to hide in a crowd may now show at a corner. It still never sits on another word or a panel.
### Verification
- Not run here. The new and updated tests are vitest in `scores`, `server`, `session`, `presses`, `guide` and `labels`, and Playwright in `tests/e2e/booth.spec.ts`. They cover:
  - the 45 s let-go and a level that never starts by itself
  - a single real key press, and an arrow held over from the screen before
  - the calm first 2 s of play
  - name tags on the results of today's three levels (at least 80% must be fully clear of the lines)
- Commands to run on the sandbox: `npm ci`, `npx tsc --noEmit -p .`, `npx vitest run`, `npm run build:test`, `npx playwright test`, `node scripts/runlength.mjs`.
### Notes
- The 80% threshold in the name-tag test is my estimate, not measured. A tag can only end up on a line when every free spot around its dot has one. The test logs any tags that do touch a line, so you can check the threshold after the first run.
# FILES
Updated web/src/rows.ts
Updated server/server.mjs
Updated web/src/scores.ts
Updated web/src/main.ts
Updated tests/scores.test.ts
Updated tests/server.test.ts
Updated web/src/session.ts
Updated web/src/presses.ts
Updated tests/session.test.ts
Updated tests/e2e/booth.spec.ts
Updated tests/presses.test.ts
Updated scripts/runlength.mjs
Updated README.md
Updated web/src/guide.ts
Updated tests/guide.test.ts
Updated web/src/labels.ts
Updated web/src/render.ts
Updated tests/labels.test.ts
exit done

```
