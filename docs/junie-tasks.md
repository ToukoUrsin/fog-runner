# Tasks for Junie

## Task 1: scoreboard server tests and hardening
server/server.mjs keeps today's top 10 for the booth. Write tests/server.test.ts (vitest; start the server on a free port in a child process with DATA_DIR set to a temp folder) that prove:
- GET /api/scores returns today's list sorted high to low, at most 10.
- POST accepts exactly three letters A-Z (uppercased) and an integer score 0-6000; anything else is a 400 and is not stored.
- The 31st POST from one IP inside a minute is a 429.
- Scores persist to DATA_DIR/scores-YYYY-MM-DD.json and survive a server restart; a new UTC day starts an empty board.
- A body over 1 KB or invalid JSON is a 400, never a crash; /healthz answers 200.
- Static files: /, a missing file (404), and a path with ".." cannot leave WEB_ROOT.
Fix whatever the tests find in server.mjs. Keep it dependency-free.

## Task 2: booth operator keys
At a booth the staff need two things without a mouse or a reload: a hidden key combo (hold Shift and press R twice within a second) that returns to the attract loop from any screen, and the same combo held for three seconds on the attract screen to clear today's board on this device only (localStorage fallback board; the server board is never cleared from the browser). Add it to web/src/main.ts, show a small on-screen confirmation, and add a Playwright check in tests/e2e/booth.spec.ts.

## Task 3: a gamepad and a colour-safe sight cue
Booths often have a pad on the table instead of a keyboard, and about one in twelve men cannot tell the red sight zones from the teal map.
- Gamepad: poll navigator.getGamepads() once per frame in main.ts and feed the d-pad and the left stick (dead zone 0.4) into the same input path the arrow keys use, so every screen (attract, intro, play, result, initials, board) works with a pad alone. Button A acts like "any arrow" where a screen only needs a press. Keyboard behaviour must not change.
- Colour-safe sight: draw a thin dashed ring at the edge of each enemy sight circle and tower range in render.ts, so the zones read by shape as well as colour. When the runner is inside 1.5x a sight radius, the near edge thickens. Keep the current look otherwise.
- Tests: a vitest unit test for the stick/d-pad to direction mapping (pure function, no DOM), and a Playwright test in tests/e2e/booth.spec.ts that fakes a gamepad (override navigator.getGamepads in an init script) and plays from attract into level 1.

## Task 4: pipeline tests and a Python/TypeScript parity check
The level pipeline (pipeline/levels.py, pipeline/publish.py) has no tests of its own; the only proof today is that the TypeScript engine replays each shipped oracle path to the goal.
- Write pipeline/tests/test_levels.py (pytest, numpy only, no GRID data): build a tiny synthetic walk mask and two or three moving "enemy" tracks, and prove that the oracle search finds a route when one exists, reports none when every route is seen, never steps on an unwalkable cell, and that a route it returns, replayed frame by frame with the same rules, is never inside an enemy's sight radius and ends inside the goal radius.
- Write pipeline/tests/test_publish.py for the tier rules and the featured pick: given level summaries with casual/random rates, the tiers and the featured level are the ones the rules in publish.py say, and a level whose oracle did not start exactly at the pro's position is never featured.
- Parity: add tests/parity.test.ts (vitest) that, for every shipped level, replays the oracle path in web/src/engine.ts and compares the arrival time with stats.oracle.arrival_s from the pipeline (within one engine frame). It skips cleanly without level data.
- Refactor only what the tests need to import (pure functions out of the main block). Keep the CLI behaviour the same.
