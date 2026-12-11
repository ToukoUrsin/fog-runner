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

## Task 5: booth feel, from what testers hit
Testers at a mock booth lost all nine levels and hit the same snags. Fix each one; keep the look.
- Walls: pressing one arrow into a slanted wall stops the light dead. When the straight step is blocked, slide: try the step turned 45° each way (the one that gains more, same length), then the two axis parts, then stop. Put the rule in web/src/engine.ts and the same rule in pipeline/lib.py so the bots and the oracle move by the same rules (tests/parity.test.ts and pipeline/tests must still hold; add a unit test in tests/engine.test.ts with a tiny walk mask that has a 45° wall).
- Walls must read at a glance: draw unwalkable cells clearly darker than the floor with a thin light edge where floor meets wall (render.ts; build the edge layer once from walk.bin, not every frame).
- Intro: it says "ARROW KEY TO GO" but starts by itself after 4.5 s. Show a 3-2-1 countdown instead ("GO IN 3 · or press an arrow key"), and start on the key or at zero.
- Scoring: a level where the player never moved scores 0, and time running out never scores more than the closest the player got. Prove both in tests/engine.test.ts.
- Signing: a fan who walks off after the final screen must not lose the run, and the next fan must not inherit it. The final screen moves into initials by itself after 3 s; the initials screen shows a visible 30 s countdown; at zero it signs the letters chosen if the fan changed any, else it shows "Not signed" for 2 s and returns to attract.
- Words: "Loki didn't: caught at 29:29." becomes "Loki didn't make it: caught at 29:29." Check every result line reads as a full sentence.
- Name tags must never sit on top of the HUD panels, the minimap or its legend: skip or move a tag whose box would overlap one (render.ts already keeps tags apart from each other).
- Result screen: the panels cover the paths. Fit the camera so both paths (gold and white dashes) and the catch mark sit in the free area between the panels.
- Original names only: the event lines come from the data with official objective names (Baron, dragon, Elder, Atakhan, inhibitor, nexus). Show original ones instead: Baron → "north boss", dragon → "south beast", Elder → "elder beast", Atakhan → "river titan", inhibitor or fortifier → "base gate", nexus → "core". Do it where the lines are written (pipeline/levels.py) and also map old words in main.ts so older level files read right. Also replace "the Rift" anywhere in the repo with plain words.
- Touch: a phone or tablet must play with no keyboard. A finger held on the screen steers toward where it moved from its first touch (8 directions, dead zone 24 px), a tap counts as a press on screens that only need a press, and the initials screen takes swipes up/down/left/right. Put the pure mapping in web/src/touch.ts with a vitest unit test, wire it in main.ts, and say "TAP" / "SWIPE" in prompts once a touch was seen (the same way the pad words work). On a portrait phone show "Turn your phone sideways" over the canvas.
- Small screens: at 390 px wide, "TODAY'S BEST" loses its space. Check text drawing at small canvas scales and fix the cause.

## Task 6: scores the booth can trust, and the second-monitor board
The booth brief asks for a live high-score list on a separate monitor, stored and updated locally without Wi-Fi, and today any client can post any score.
- Verified scores: while a session plays, record the input of every engine frame (one of 9 directions) per level, run-length encoded, in a new web/src/record.ts. POST /api/scores sends initials, the three level ids and the three input strings (raise the body limit as needed, still bounded). The server replays each level through the same engine code (web/src/engine.ts; share it, do not copy it; the server must still start with plain "node server/server.mjs" on Node 22, so either build a server bundle in "npm run build" or use type stripping and remove TypeScript-only syntax the stripper refuses) using the level files under WEB_ROOT/data, and stores the score it computed. A run whose level ids are not today's three is refused. The client's own score is never trusted. Tests in tests/server.test.ts: a recorded winning run (build one from the oracle path when level data exists, skip cleanly when not) is accepted with the replayed score; a tampered input string gives the replayed (lower) score; wrong level ids give 400.
- Live board: a new page /board (web/board.html + web/src/board.ts, vite multi-page) for a second monitor, 1920x1080 and readable from five metres: today's top 10, the newest entry highlighted for 8 s with a short sound-free animation, today's date and a line "Beat today's best: <score>". It updates live through Server-Sent Events from GET /api/scores/stream (the server pushes the list on each new score; the page reconnects by itself). With no server (file served elsewhere, or the server gone), it falls back to a BroadcastChannel from the game window on the same machine and the localStorage board, so a laptop with two screens works with Wi-Fi off.
- Offline booth: "npm run booth" builds and starts the server on localhost with DATA_DIR=./booth-data so the board lives in a file on the booth laptop and survives restarts; the game and fonts load with no network. A service worker (web/sw.js) caches the game, fonts and today's level files after the first visit, so the hosted game keeps working if the Wi-Fi drops; scores made offline wait in localStorage and are sent when the server answers again (each once).
- Booth setup in the IDE: add shared run configurations in .run/ (JetBrains format) for "Booth (offline)", "Board monitor" (opens /board), "Unit tests" and "Booth tests (Playwright)".
- Playwright: tests/e2e/board.spec.ts opens the game and /board in two pages, signs a run in the game and sees it appear on the board within 2 s.

## Task 7: walls that look drawn, not pixelated
On the booth screen the walls now show as stair-stepped outlines of the 100-unit walk cells, which looks crude next to the soft glow of the map. Keep what blocks the light exactly as it is (the walk mask in engine.ts), and change only how walls are drawn (render.ts):
- Build the wall layer once from walk.bin: a smooth contour of the mask (upsample the 150x150 mask with bilinear filtering, then marching squares at 0.5, then a couple of Chaikin passes), filled darker than the floor, with a soft inner shadow and a thin, faint light edge. The drawn edge must stay within half a cell of the real boundary everywhere, so what a fan sees is what stops them; add a vitest unit test for the contour builder (pure function) that checks this on a small mask with a diagonal wall and a one-cell hole.
- The minimap uses the same layer, scaled.
- On a touch-first device (matchMedia('(pointer: coarse)')) the prompts say TAP / SWIPE from the first screen, not only after the first touch.
- The legend "Red = in sight (1,150 units: the data has no wards)" sits on the map with low contrast; put it on the minimap's panel so it reads at two metres.
