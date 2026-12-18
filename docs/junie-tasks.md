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

## Task 8: show the route that existed
Every level ships only because the level search found an unseen route (oracle_path in the level file). Fans who get caught never see it, so the proof stays invisible. On the result screen, after a catch or time running out, draw that route too: replay oracle_path through the engine (the same way tests/parity.test.ts does) to get its positions, and draw it as a green dashed line that grows over about 2 s, with a one-line label in the verdict panel: "A route existed: <arrival> s, unseen." (arrival from the replay, one decimal). After a win, draw it only if the fan's time was slower, labelled "The fastest route: <arrival> s." Keep the gold (you) and white (the real player) paths as they are, and keep the legend line under the verdict in sync ("Gold: you  White: the real one  Green: the route that existed"). The fitted result camera must include the green route. Add a vitest unit test for the replay-to-positions function, and extend the Playwright booth test so a caught level shows the route label.

## Task 9: the runner never sticks, and walls look like walls
A walk-up test at the booth: strangers got stuck and could not tell walls from floor. "Holding Down+Right into a corner froze the runner"; "head-on contact with the small diamond walls stops it dead"; "two wall styles: outlined jagged blocks and smooth dark 'groove' shapes; I could not tell which ones block until I hit them"; "it took me 4 attempts to clear the ROOKIE level, which is just a walk north".
1. Measure first. Add scripts/stuck.mjs (Node, type stripping, reads web/public/data when present): for a sample of walkable points on every shipped level and all 8 arrow headings, hold the arrow for 60 frames through slide() and count stalls (10+ frames without moving) where open floor exists within 90 degrees of the heading. Print counts per level and in total. Run it in your head on the code; I run it on CI and paste the numbers into the task log.
2. Fix slide() in web/src/engine.ts and move() in pipeline/lib.py together (same rule, the parity test must keep passing): pushing into a small obstacle (a wall blob up to about 2 walk cells across) slides around it toward the more open side, and a diagonal into a concave corner slides out along whichever axis is open instead of freezing; pushing straight into a long wall still stops (or slides along it the way it does now). Never move the runner into a wall cell, never more than one step per frame. Add vitest cases for: head-on into a 1-cell and a 2-cell blob (gets past within 20 frames), diagonal into a concave corner (moves along the open axis), straight into a long wall (does not move through). Add the same cases to pipeline/tests/test_move.py.
3. One wall look. Every area that blocks movement is drawn the same way (the smooth outline from walls.ts, solid fill, a light edge), including small blobs that the smoothing may currently skip or draw as raw cells; find every place that draws blocking cells. Floor detail (the worn grooves where pros walked) must read as floor: lighter than walls, no outline, never darker than the darkest wall fill. Check with the screenshot tests (add one for a level with small blobs) that walls and floor differ clearly in luminance.
4. When the runner is blocked, give one clear cue: a short bump ring at the contact point (no sound spam: at most one cue per 0.5 s).
Keep game rules, timers, scoring and level data as they are. Update tests/parity.test.ts only if the engine change needs it, and say why in the log.

## Task 10: a result screen that teaches, and a booth that holds
From a walk-up test and a booth manager's review:
1. Result screen. When a level ends, freeze the replay at that moment: actors stop moving, "Loki (real)" (the real player) stays at his position at the end time with his real path drawn. Draw the green route that existed in under 1 s, fully, not a growing fragment. The verdict panel never covers the paths: fit the result camera to the free area beside the panel. Timeline lines wrap instead of ending in an ellipsis, and the whole map and panel fit at 1280x720, 1366x768 and 1920x1080. "ARROW KEY FOR NEXT" (or "TAP FOR NEXT" on touch) shows within 1 s.
2. Teach the skill in one line. The brief asks for a useful gamer skill; ours is map awareness. On the result screen add one sentence computed from the level data that says why the route worked or what caught you, using real names and times, e.g. after a catch "Quid's sight covered the river at 28:53; the route went south of it." and after a win "Closest call: 240 units from Busio's sight at 28:47." Keep it to one line, at most 12 words plus names and times. Add a unit test for the sentence builder on a small hand-made level.
3. Fewer words. Level intro card: the match line, then one line "Start where Loki stood at 28:31. Reach the south pit unseen." Drop any other sentence. On CAUGHT or TIME'S UP the points line says what the points are for, e.g. "+254 points for the distance you covered".
4. Idle. If a level ends with no input at all, show "Still playing? Press any key" with a 10 s countdown before returning to attract; any key continues the run where it was.
5. Kiosk. Browser Back must not leave the game (push a history state and stay on popstate). Offline: when /api/scores cannot be reached, the attract screen's TODAY'S BEST shows the last board it saw (kept in localStorage) marked "offline" instead of disappearing.
6. Touch. While a finger steers, draw a virtual stick: a ring where the finger went down and a knob under the finger, in the game's colours.
Add or extend Playwright booth tests for 1 (no ellipsis at 1366x768, the panel does not overlap the gold path), 4 and 5 (Back keeps the game). Keep the engine, scoring and level data as they are.


## Task 11: the slab view (the game drawn as a lit stone table)
From the walk-up test and two judges: in play the game reads as "dots on a map". A booth screen should look like a physical thing the fan is moving through. Draw the play view in 3D with three.js (already in package.json), keeping the rules, the input and the HUD exactly as they are.
1. Board. One mesh for the map: a plane of NWC x NWC cells textured with the existing map layer (render.ts buildMapLayer, the floor art with the one wall look), with every blocking cell of walk.bin raised as smooth stone (height about 220 map units, edges following the smooth outline from walls.ts, so the 3D wall edge is where the engine blocks). Matte dark teal stone, the floor slightly lighter, worn grooves where pros walked as in map.png.
2. Pieces. Each pro is a short puck (radius about 120 units) in team colour (Cloud9 blue #58c8ff, opponents red #ff4a5c) with name labels kept from the 2D view. Each enemy's sight is a red translucent dome on the floor with exactly the engine's radius (1150 for players, 1100 for towers), lit from inside; its ground circle must match the 2D circle to within one cell. The runner is a small bright gold light that really lights the stone around it (one point light with a short range); the goal is a gold ring of light on the floor.
3. Camera. Perspective, tilted 30 degrees from straight down, following the runner with the same span as the 2D camera now, so a fan sees as much of the map ahead as today. No shake. The minimap, timers, cards and panels stay in the existing 2D canvas drawn on top (transparent where the slab shows).
4. Result screen. The frozen replay draws on the slab: Loki's real path as a white glowing line, the green route as a green glowing line, the fan's run as gold, slightly above the floor so walls never hide them; the verdict panel and lesson line stay as they are.
5. Attract screen: a slow orbit over the slab of the featured level with the pieces replaying the real moment, behind the existing title and TODAY'S BEST.
6. Fallback and speed. ?view=flat, or no WebGL2, keeps today's 2D drawing unchanged. Budget: one draw call for the board, instanced pucks and domes, one point light plus one key light, no shadows from the domes, devicePixelRatio capped at 1.5; the first frame of play within 2 s of the intro card on a laptop. Film capture must still work: the host-stepped clock and every capture hook draw the slab view identically frame by frame.
7. Tests. Playwright: the slab view renders (non-black, runner pixel brighter than its surroundings, a dome's ground circle within one cell of the engine radius by projecting the engine position), ?view=flat still passes every existing test, the booth soak runs in the slab view. Vitest for any pure geometry (the wall extrusion from the mask, the dome radius). Do not change engine.ts, the level data or scoring.


## Task 12: read the slab at a glance, and never wedge
From two judges who played the live build as strangers:
1. Floor vs wall. In the slab view, dark flat patches of the floor art read as walls but are walkable, so players avoid open floor and push into real stone. Only raised stone may look like a wall: lift the slab floor so no floor pixel is darker than a set floor minimum (well above the stone's side and top), keep the worn paths as a faint lighter texture, and give the stone tops a slightly lighter rim so raised walls pop. Add a screenshot check: sampled floor cells (from walk.bin) are all brighter than sampled stone-top cells by a clear margin.
2. Visible gap = passable gap. A judge held Up on level 1 (LYON vs Cloud9 Kia, game 3, Blaber 36:54, goal home tower) and the runner wedged between two small pillars for 5-8 s next to a gap that looked open. Any gap the runner cannot pass must be drawn closed (in the 2D wall outline, the slab stone and the minimap), and any gap drawn open must be passable. Fix this at the source (the contour/extrusion from walk.bin), add a unit test that no drawn opening is narrower than one walk cell, and add a Playwright test that holds Up from that level's start and checks the runner is never still for more than 0.5 s while the arrow is held (find the level in web/public/data/levels by its series and start time).
3. Where to go. At level start the goal is often off-screen. During the intro card, frame the runner and the goal together, then ease into the follow camera. While the goal is off-screen in play, draw a gold arrow at the screen edge pointing to it with its name ("HOME TOWER"). Lighten the red vignette at level start so the first frame reads: you, the goal direction, the walls.
4. Speed guard. If the slab view's median frame time over the first 2 s of attract or play is above 40 ms, switch to the flat view for the rest of the visit (remember it in localStorage); ?view=slab forces the slab view, ?view=flat the flat view. Unit test the decision function.
Keep the engine rules, level data and scoring as they are (the gap fix is in drawing only; if a test shows the engine itself lets the runner through a gap that is drawn closed, report it instead of changing the engine).


## Task 13: small things a stranger hits
From the same judges:
1. Initials screen drops quick key presses: letters only changed when a key was held about 150 ms. Every keydown (and pad button press, and tap) must count once, however short. Read input from events into a queue for the initials screen, menus and "press any key" prompts; holding still repeats as now. Playwright test: 3 presses of 20 ms each move the letter 3 times.
2. Label collisions: "YOU" is drawn on top of the nearest teammate's name ("YOUnatos") at level start. Place labels so no two overlap (YOU always wins its spot; others move to free sides or hide), in both views and on touch. Unit test with overlapping actors.
3. Phone landscape (844x390): the goal label at the top ("HOME TOWER") is clipped off the top edge. Keep every label and the goal arrow inside the visible area with a margin; HUD and minimap scale down on short screens so they cover less play area. Playwright screenshot test at 844x390.
4. Service worker: one navigation to "/?view=flat" failed with net::ERR_FAILED while the worker was active. Make navigations with any query string fall back to the cached index (and to the network when online). Playwright test that "/?view=flat" and "/?x=1" load with the worker active.
Keep the engine, level data and scoring as they are.


## Task 14: a whole run in under three minutes (run in JetBrains Air)
A judge timed a run at 3 to 4 minutes; the brief asks for ideally under three.
1. Measure. Add scripts/runlength.mjs: play whole booth sessions headless through web/src/engine.ts (no browser) on the daily level sets of 60 consecutive days, with three players: the pipeline's casual, sharp and random bots ported or replayed as they are (find how pipeline/lib.py moves them; if a faithful port is too large, replay each level with the input the pipeline already stores, and say which you did). Add the game's own screen times from main.ts (intro until the first move, the result screen until a press 3 s in, the final screen, 12 s on the initials screen). Write the median and p90 session length per player to numbers.json through scripts/measure.py (key run_length_s).
2. If the casual player's p90 is over 180 s, shorten only what is not play (intro, result, final): no change to level timers, levels, bots or scoring. Keep "ARROW KEY FOR NEXT" within 1 s.
3. Attract screen: one line under the title from the measured median, e.g. "Three levels · about 2 minutes", read from a small generated file at build time, never typed in by hand.
4. Vitest for the session-length sum on a small hand-made level.

## Task 15: a held arrow never wedges, anywhere
Two judges held one arrow and stayed wedged until TIME'S UP: on level 1 (LYON vs Cloud9 Kia, game 3, Blaber 36:54, goal home tower) holding Up, against a small plus-shaped obstacle on the straight line below the home tower (twice in two runs); and on level 2 of the same daily set, holding an arrow above the start into a concave corner. tests/e2e/wedge.spec.ts passed because it only holds Up from the exact start.
1. Measure. Extend scripts/stuck.mjs: on every shipped level, start from the level start plus 200 sampled floor points, hold each of the 8 headings for 5 s; a wedge is any 0.5 s window in which the runner moves less than one walk cell while open floor exists within 90 degrees of the heading within 3 cells. Print wedges per level and in total; --json for CI. Run it in your head; I run it on a remote machine and paste the numbers into the log.
2. Fix slide() in web/src/engine.ts and move() in pipeline/lib.py together (same rule; the parity test must keep passing). When the held heading is blocked, walk around the obstacle: find the nearest lateral offset (up to 4 walk cells to either side) from which the heading is free and slide toward the nearer side (tie: keep the side chosen last frame, so it never dithers). This covers plus shapes and blobs up to 4 cells across. In a concave pocket, slide out along the open axis. A wall longer than that still stops a head-on push (or slides along it as now). Never into a wall cell, never more than one step per frame, same speed.
3. Tests: vitest cases for a head-on push into a 3-cell plus shape and a 4-cell blob (past it within 30 frames), a concave pocket, and a long wall (no passing through); the same cases in pipeline/tests/test_move.py. In wedge.spec.ts, hold each arrow from the level-1 start and from three points on the straight line to its goal, and fail if the runner is still for more than 0.5 s while open floor is ahead.
4. The bots move with move(), so the level stats change. Give the exact commands to re-run the bots and the route check for every shipped level from pipeline/out (I run them on a remote machine), keeping level ids, and say what in numbers.json will change.
Keep timers, scoring and level files' contents other than the bot stats as they are.


## Task 16: what a stranger sees in the first ten seconds (run in JetBrains Air)
From two judges who played the live build:
1. Labels still overlap: "Blaber (real)" over "NORTH PIT", "Loki (real)" over "YOU", Berserker/Isles/Inspired/Dhokla stacked, "Inspired" under the top-left HUD panel. Rule: no drawn label ever overlaps another label, the goal name or a HUD panel. Priority: YOU, the goal name, the nearest enemy, then the rest; a label with no free spot is hidden (its dot stays). Applies on the intro card, in play and on the result screen, in both views and at every screen size. Playwright test: sample drawnLabels() and the HUD boxes every 0.5 s through the intro and the first 5 s of play of all three daily levels at 1920x1080 and 844x390; no two boxes intersect.
2. The runner reads from two metres. In the slab view it is a 12 px dot on a 1600 px screen and "YOU" is faint. Make the runner at least 28 px across at 1080p (bright gold core, soft halo) and "YOU" bold above it, in both views. Screenshot check on the slab and flat views: the runner's bright blob is at least 28 px across.
3. Phone landscape (844x390): HUD text and the minimap are about 6 px. Scale the play HUD up on short screens so no HUD text is under 12 CSS px; drop the minimap's legend there and keep the minimap at least 110 CSS px or hide it; the attract screen always shows the start prompt for the device ("TAP TO PLAY" on touch). Playwright check of the smallest HUD font at 844x390.
4. A fan who walks away mid-run: level 1 timed out, level 2 started by itself, and the booth stood dead for about 100 s. If a level ends with no input during it, show "Still playing?" instead of the next level; no answer in 10 s goes back to attract; any key continues. Playwright test.
5. The initials screen with no letter picked gives up at 24 s and drops the score: keep that, but say it on screen: "Pick a letter to keep your score".
Keep the engine, level data and scoring as they are.


## Task 17: a weak booth laptop, a fan who walks off, and the board (run in JetBrains Air)
From two reviewers who played the live build in a software-rendered browser (4-7 fps):
1. Speed. The slab view ran at 4-7 fps through a whole run and never switched to the flat view: the guard in watchSpeed() gives one verdict early (often on the cheap attract screen) and then stops watching. Keep a rolling window over attract and play and switch to flat whenever the median frame is over 40 ms, at any time. The flat view itself fell to about 0.5 fps at 1280x720 in software rendering: when the flat view is slow too, lower its drawing resolution in steps (devicePixelRatio, then canvas scale down to 0.5) until the median frame is under 40 ms. Test with a Playwright check that forces slow frames (a test hook that adds a busy wait per frame) and expects the flat view within 3 s of play.
2. Game time follows the wall clock. update() clamps dt to 0.1 s, so at 5 fps a 40 s level takes 90 s and the runner crawls. Raise the clamp to 0.25 s and keep the fixed engine step (several engine steps per slow frame), so a level's 60 s are 60 real seconds down to 4 fps. The recorded inputs per engine step must still replay to the same score on the server (tests/server.test.ts).
3. Walk-away. A reviewer pressed start once and left: level 1 timed out, level 2 started by itself, and "Still playing?" came only after level 2. The press that starts or skips the intro must not count as play. A level with no move input after its first second ends in "Still playing?", not in the next level. Playwright test: one start press, then nothing; "Still playing?" shows at the end of level 1.
4. The board right after signing. After signing ZZZ, the game's TODAY'S BOARD screen showed no rows 2.5 s later, though the server had the score. Show the signed row at once (insert it locally, then merge the server's answer), and never show an empty board after a sign. Playwright test.
5. First load. The page shows a bare "FOG RUNNER" splash for 2+ s and fetches all 130 level files (140 requests, 3.8 MB) before the attract screen. Fetch only index.json, the featured level and today's three, draw the attract screen as soon as the featured level is in, and fetch the rest only if a staff key asks for them. Playwright check: at most 8 data requests before the attract screen.
6. Phone landscape: the touch-stick knob is drawn over the runner and hides YOU while steering. Draw the knob where the thumb first touched, never within 80 CSS px of the runner (push it out), and semi-transparent.
7. Pro name labels are 11-12 px at 1280x720: make them at least 14 CSS px at 1280x720 (scale with the screen), keeping the Task 16 no-overlap rule and the keep-clear zone around YOU.
8. Score. A caught run scored +282 against +65 for a run that stayed unseen to the time limit, so running straight in pays. A run that is seen must never score more than the same run would have scored had it stopped unseen where it was seen: score a caught run at half its progress points, and give a run that is unseen at the time limit its progress points plus an unseen bonus. Same rule in the server replay. Vitest cases for both, and the server test for a tampered score still fails.
Keep the level data and the engine's movement rule as they are. Update README lines that these change (speed guard, scoring).


## Task 18: the goal arrow and a held arrow follow the ground
From two reviewers: on level 1 every stranger first holds Up, where the HOME TOWER arrow points, and stops head-on at the wall under the tower; on level 2 the goal is drawn one sight radius above the start while the only route is a 21.6 s detour, which reads as unfair.
1. A distance field to the goal. When a level loads, compute the walking distance from every walk cell to the goal (breadth-first or Dijkstra over the walk grid, 8-neighbour, the same grid the engine moves on). Cache it per level; it must take under 50 ms per level in the browser.
2. The goal arrow points the way the ground goes: toward the neighbour cell, a few cells ahead along the falling distance, not the straight line to the goal. Same in the minimap's goal mark and both views.
3. A held arrow that is blocked head-on by a wall longer than the Task 15 rule covers slides along the wall to the side whose walking distance to the goal falls faster (tie: keep last frame's side). This replaces "a long wall stops a head-on push" only for that case; small obstacles keep the Task 15 rule. Same rule in web/src/engine.ts and pipeline/lib.py, with the parity test passing, never into a wall cell, never more than one step per frame, same speed. Sight is unchanged: walking along a wall into a sight dome is still seen.
4. Tests: vitest and pytest cases for a head-on push into a long wall with the goal to one side (slides toward the goal side), and a long wall with the goal straight behind (picks the shorter side); a Playwright test that holds Up from the level-1 start of today's set and reaches either the goal or a sight dome, never stands still for more than 0.5 s; extend scripts/stuck.mjs to count long-wall stops and print before/after.
5. The bots move with move(), so level stats change: give the exact commands to re-run the bots and the route check for every shipped level (I run them on a remote machine), keeping level ids.
Keep timers, scoring and the level files as they are. Update the README lines on walls and the goal arrow.


## Task 19: the first level hooks a stranger in under 20 seconds
Two reviewers who played as booth visitors: "a slow, cerebral stealth puzzle ... the brief asks for fast-paced excitement"; "a punchier first level (shorter, a clear near-miss moment)".
1. Level 1 of the day is always a quick one. pickDaily() draws today's first level only from levels whose proven route arrives in 14 s or less and whose casual bot rate is at least 0.5 (read both from the level index; add the fields to index.json through pipeline/publish.py if they are missing, and give the exact command to regenerate it). The second level stays as now, and the featured level stays third. The pick stays deterministic per date, the same in the game, the server and scripts/runlength.mjs. Vitest: 60 consecutive days, every first level meets both limits, and no level repeats on two days in a row.
2. A near miss you can feel. The first time in a level that the runner passes within 60 units outside an enemy's sight edge and stays unseen for the next 0.5 s, the game shows "CLOSE!" for 0.6 s next to the runner, plays a short rising sound and adds 25 points. Each enemy counts once per level, with at most 5 per level. The rule goes in engine.ts so the server replay gives the same score. Vitest for the rule, a server test that a replayed run with a near miss scores the same as in the game, and the result screen lists near misses as "Close calls: N".
3. The first 3 seconds of play. The camera starts 15% closer in level 1 and eases out to the normal zoom over 3 s, so the runner reads big and moves fast on screen. Both views.
Keep the engine's movement and sight rules, the level files' routes and the timers as they are. Update the README lines on scoring and the daily pick.

## Task 20: the game looks like its film
Reviewers: "About 55 of the film's 73.5 s are shallow-focus glass-dome renders ... neither the flat view nor the three.js slab view a fan actually gets looks like that"; "in the live game I saw only flat red rings on the table, not domes"; "the speed guard writes localStorage fog-view='flat' ... a booth PC that stuttered once would lose the 3D look for good"; "on a slow renderer the slab view drops to the flat view within about 2 s".
The film's look (stills from the film, given with the task; rendered in Blender from the same level data; read them): a teal table (a dark-to-teal ramp, teal about #089ed9, with a light glossy coat), walls as dark graphite blocks with rounded, bevelled tops standing on the table, enemy sight as translucent red glass domes (emission about (1.0, 0.1, 0.07); clear in the middle, bright at the rim), enemy players as dark graphite pucks with a red glow under them, the runner a pearl with a warm orange point light (1.0, 0.62, 0.22) lighting the table around it, a cool key light from the upper right (0.75, 0.85, 1.0), a warm rim light, the goal a glowing mint ring (0.25, 1.0, 0.8) that lights the table, routes as glowing tubes, a low camera about 30-40 degrees above the table looking ahead of the runner, and shallow focus (far table and near foreground soft).
1. The slab view gets that look, in slab.ts and slabgeo.ts: walls with rounded bevelled tops in a graphite standard material (roughness about 0.4); sight domes as hemispheres at exactly the engine's sight radius with a fresnel shader (low alpha in the middle, high at the rim, depthWrite off); the runner's warm light and the goal ring's light; one shadow-casting key light (soft shadows, one 2048 map) at the full tier; ACES filmic tone mapping; a cheap focus effect at the full tier only (two separable blur passes masked by screen distance from the runner's row, a tilt-shift look); a soft vignette. Camera pitch and follow like the film, but the whole sight radius of every enemy near the runner stays in view so play stays fair. The level-1 3 s ease-in stays.
2. Tiers instead of a cliff: full (shadows, focus blur, pixel ratio up to 2), lite (the same materials and domes, no shadows, no blur, pixel ratio 1) and flat (the 2D view). The guard steps down one tier when the median frame over a 3 s window is longer than 1/30 s. It ignores single frames over 0.5 s (context teardown spikes), steps at most once per 3 s and never steps back up within a page load. The tier lives in sessionStorage only, so a new load starts at full again; localStorage fog-view is kept only for an explicit ?view= choice.
3. The flat view uses the same palette (teal table, graphite walls, red sight, warm runner, mint goal), so a fan on a weak PC still sees the film's colours.
4. Draw cost: at most 40 draw calls at the full tier on the featured level (merge walls into one geometry, instance pucks). Expose __fog.drawCalls() from renderer.info and test it.
5. The host-stepped film clock (?film) keeps working and always draws the full tier, so the film can be shot from the game itself.
Tests: vitest for the tier ladder (step-down rule, spikes ignored, no step back, sessionStorage only). Playwright: the slab view boots at full; ?view=flat still works; a forced slow (__fog.slow()) goes full, then lite, then flat; a reload starts at full again; draw calls at most 40. Update the README's view section.

## Task 21: a stranger sees the danger before it catches them
Reviewers who played cold: "I went 3 for 3 CAUGHT ... enemies walk into view from off-screen, and nothing warns you before you are seen ... it feels like guessing more than skill"; "Level 1 has no tension ... the closest call was 2,130 units"; "a result screen auto-advances into the next level's intro and countdown ... one arrow press I made right after a result was taken as initials input"; "holding a diagonal (Down+Left) near the start of today's level 1 wedged the runner against a small block for about 3 s"; the lesson line "Quid's sight covered the east jungle at 28:51; the route got there by 28:51" says the same time twice.
1. A warning you can read. A pure function danger(level, t, x, y) in engine.ts gives, per enemy and tower, the distance from the runner to its sight edge now and the time until its sight reaches the runner within the next 1.0 s along its recorded path. When an enemy's edge is within 250 units or reaches the runner within 1.0 s, both views draw a thin pulsing ring where that sight circle will be in 1.0 s, and the runner's halo turns amber; under 100 units the pulse is faster and a soft tick plays. Rules and scores do not change.
2. Level 1 has a near miss by design. Add route_min_gap_8s to index.json through pipeline/publish.py: the smallest gap between the proven route and any sight edge in the route's first 8 s. pickDaily's first level also needs route_min_gap_8s of 400 units or less. If fewer than 8 levels qualify, use 600 and say so in the commit. Give the exact command to regenerate index.json. Vitest: 60 days, every first level meets all limits.
3. No input bleed between screens. After a result screen the next level's intro waits for any arrow press (or starts by itself after 6 s for the booth), and the clock starts only after the countdown. Keys held from the previous level are ignored until released. The initials screen ignores presses for 0.5 s after it opens. Playwright for each.
4. Diagonals slide. Holding a diagonal into a small block slides along it the way a single arrow does: try both component directions and keep the one with more progress toward the held direction. Vitest with the reported case: the level whose runner is Thanatos at 26:04 (find it in the index), Down+Left held from the start, at least 300 units of movement in 3 s.
5. The lesson says something. When the sight time and the route time fall on the same second, the lesson tells what the route did instead (for example how long it waited at a wall before crossing). Vitest for that case.
6. The soak test plays 20 sessions instead of 3 (keep it under 6 minutes).
7. A clone runs without GRID data. Add one hand-made sample level in web/public/sample/ (invented positions, not from any match, labelled "Sample level, not real match data" on screen). The game loads it when /data/index.json is missing, and the README's quick start says so. Test that the game boots on the sample level with no data folder.
Keep movement, sight rules, level routes and scoring as they are, except the diagonal slide in item 4.

## Task 22: nothing a stranger trips on
Two reviewers played the build after Tasks 20 and 21 and reported:
- "The Your Run screen says 'ARROW KEY TO SIGN THE BOARD' but moves on by itself after about 2 s, so a player's arrow press lands on the initials screen and moves the letter cursor."
- "The in-game TODAY'S BOARD after signing showed two rows (1. ZZZ 2472, 2. ZZZ 2450) while the server /board showed only 1. ZZZ 2472."
- "The legend says 'Green: the fastest route', but after a successful run the green route was often only a short dashed stub or hard to see."
- "On the result screen the camera crops the pit ring at the edge of the frame."
- "Once the runner looked visually inside the drawn pit ring but the level did not finish."
- "The first arrow press right after the page loads is ignored."
- "A held arrow stops the runner dead against small cross-shaped obstacles (about 1.3 s stuck)."
- "On a 390 px phone held sideways the name labels are about 9 px."

1. The final screen keeps its word. "YOUR RUN" waits for a press, or moves on to the initials by itself after 6 s for the booth. The press that leaves it opens the initials screen and is used up there, so it never moves a letter. The "SIGN THE BOARD" cue shows from the start. Add a Playwright test for this and update session.ts and scripts/runlength.mjs so the run-length measure counts the new wait.
2. One board. The game's TODAY'S BOARD merges a new signed row the same way the server does (read server/server.mjs: one row per initials, keeping the best score). Add a vitest that compares the two on the same rows.
3. The result screen shows its green route. After any run the green route is drawn whole, solid, above the other lines, and the result camera frames the start, the whole green route, the runner's path and the goal ring with a margin, at 1920x1080 and 1280x720. Make the legend say exactly what is drawn. Add a Playwright test that checks the goal ring and the route's end points are on screen with a margin.
4. The ring is the goal. In both views draw the goal ring at exactly the engine's goal radius, so being inside the drawn ring means the level ends. Add a test.
5. The first press counts. A press on the attract screen right after load (also before the data has finished loading) starts the run once the game is ready. Add a Playwright test with a press within 200 ms of load.
6. No dead stops on small blocks. With scripts/stuck.mjs, find every case where a held single arrow or diagonal stays still for more than 0.5 s against a block of at most 3x3 walk cells on the shipped levels. Fix the slide so those cases move. Report the before/after counts in the commit. Keep the Python twin in pipeline/lib.py in step with the change and keep the parity test passing.
7. Phones. At 844x390 the pros' name tags are at least 12 CSS px, without labels overlapping, as the existing label tests check.
Keep sight rules, level routes and scoring as they are.


## Task 23: first-time fans, a real chase, one row per run
Two reviewers played the build after Task 22 and reported:
- "Screens advance on their own. After the level-2 result sat idle, level 3 started by itself and its clock was already about 3 s in when I looked."
- "After the final YOUR RUN screen, my one arrow press opened the initials screen with the cursor already on letter 2."
- "The board keeps one row per set of initials. My ZZZ run was replaced by another tester's ZZZ. Two fans with the same initials, or the default AAA, overwrite each other."
- "Level 1 opens with the runner already inside an amber danger ring, two sight domes next to it and a red screen-edge vignette."
- "Result screen: enemy name labels sit on the route lines."
- "Holding Down and then Right cleared the featured Loki level on my first try (closest call 430 units). Level 2 was cleared with Up, then Up+Left, closest call 2,840 units. The 'could you have made it?' question proves itself too easily."

Part A (web/, server/):
1. A level never starts without the player. Between levels the intro waits for a press with no time limit; the countdown and the level clock start only after that press. A fan who walked off: after 45 s with no input anywhere in the run, the run ends the way an abandoned run ends today (signed with the booth's default rule, then attract). Update session.ts, scripts/runlength.mjs and the Playwright tests.
2. A press never lands on the next screen. A key or tap that was already down when a screen opened does nothing there; only a new press after the screen has shown counts (keydown with repeat, or a key held from before, is ignored). Applies to the initials screen, every intro and YOUR RUN. Playwright test: one press on YOUR RUN opens the initials with the cursor on letter 1.
3. One row per run. The board (server/server.mjs, web/src/rows.ts, the in-game TODAY'S BOARD) keeps every signed run as its own row, top 10 by score, ties by earlier time; two runs with the same initials are two rows. A run is stored once (by its run id), so one run never shows twice. Update the vitest that compares the two boards.
4. A calm start. At the moment a level's countdown ends, the runner is not inside any warning ring and the edge vignette is off; if the level's start point is inside a warning distance, the warning only appears once the runner has moved or after 2 s. Do not move the start point or change sight rules.
5. Labels off the lines. On the result screen, name labels are placed so they do not cover the gold, white or green route lines (try offsets around the dot, keep the one with the least overlap). Add a test that measures label boxes against the drawn route segments at 1920x1080.

Part B (pipeline/, scripts/, level stats):
6. Measure the shortcut. Add a "hold" player to pipeline/lib.py and its TypeScript twin in web/src/engine.ts (parity test): it holds one of the 8 directions for t seconds, then another of the 8 directions until the end, for t in 0.5 s steps. A level's hold rate is the share of these plans that reach the goal unseen. Store stats.hold.rate and, for the casual bot's winning runs, stats.casual.close_median (median closest distance to any pro's sight in units). rebot.py writes both.
7. A real chase on every shipped level. publish.py ships only levels where stats.hold.rate <= 0.10 and the casual bot's close_median <= 300 units, keeping the three tiers by the casual rate. The featured level stays Loki's moment (same game, same start where Loki stood, same caught time); you may move its goal to another point Loki's team could have reached (a tower, the base or a lane exit) and set its time limit so that its hold rate is <= 0.10 and its casual rate is between 0.25 and 0.45. Keep a proven unseen route for every shipped level and keep the route-replay check in rebot.py passing. Write the before/after hold rate, casual rate and close_median of every shipped level to docs/tension.txt.
8. scripts/measure.py adds hold rate and close_median to numbers.json.
Keep movement and sight rules as they are.


## Task 24: the first minute of a stranger's run
Two reviewers played the build after Task 23 and reported:
- "Pressing two arrows at once (a diagonal) on a result screen dismisses the result and also starts the next intro's countdown ('GO IN 2'). The level-3 intro's press-to-start gate is skipped."
- "The level 1 countdown says 'GO IN 2 · or press an arrow key', but the README says presses during the countdown do nothing."
- "In the first seconds of level 1, name labels overlap at 844x390 ('YOU' on top of 'Vulcan', 'Tactical (real)' running into Vulcan's dot)."
- "Today's level 1 was cleared in about 9 s with 'Closest call: 600 units', 0 close calls: no tension. Level 2 (Zven, 21:50) caught me 1-2 s after the start in both runs, because the start sits at Eyla's sight rim."
- "The result screen has about 12 lines, which nobody in a line reads."
- "A non-fan won't know who Loki is or why 29:29 matters."
- "The hosted board lost my signed run within minutes (the server restarted)."
- "In the flat view the light moves about 33 px a second at 1280x720, which reads as sluggish."

Part A (web/, server/):
1. One press, one screen. A chord (two arrows pressed together, or any presses within 150 ms) counts as one press, on the screen that was showing when the first of them came. No press can both leave a result and start the next intro; the intro still waits for its own new press. Playwright test with a diagonal pressed on a result screen.
2. The countdown says only what it does: "GO IN 3/2/1", no "or press an arrow key" (presses during the countdown do nothing).
3. No overlapping labels at the start of any shipped daily level at 1920x1080, 1280x720 and 844x390, including YOU and "(real)" tags. Extend the existing label test to every level in today's pool and the next 7 days.
4. A result you read in one second. The result screen leads with one big verdict line and the score. On the featured level a win says "You made it. Loki didn't." The lesson stays as one line. "What really happened" shows at most 3 lines; the rest stays in the level file. Keep the legend, the route lines and the framing tests passing.
5. Who Loki is. The featured level's intro adds one line of at most 12 words saying who the player is, from the level file (e.g. "Loki, Cloud9 Kia's jungler, caught by four at 29:29"); add the role to the level file in publish.py if it is not there, from the GRID data the pipeline already reads, or leave the role out if the data has none.
6. A signed run survives a server restart. The game keeps each run it signed today (with its inputs) in localStorage. When the game or /board loads and the server's board lacks one of them, the game posts it again; the server replays it as it does any run and stores it once by run id. Add a server test (restart, re-post, one row) and a Playwright test.
7. The flat view's play camera shows the same area as the slab view's play camera, so the light moves the same distance on screen in both views. Keep the flat-view tests passing.

Part B (pipeline/, scripts/, level stats):
8. No catch before the fan can act. Add to rebot.py, for every level, the share of the casual bot's runs caught in the first 3 s of play (stats.casual.early) and the start margin (the smallest distance from the start point to any enemy player's or tower's sight edge over the first 2 s, standing still). publish.py --chase ships only levels with early <= 0.05 and a start margin of at least 150 units.
9. Openers with a near miss. Level 1 must have a real near miss: proven route arrival <= 20 s (was 14 s), casual rate >= 0.5, the route passing within 400 units of a sight edge in its first 8 s, and casual close_median <= 350. Keep at least 6 openers; if fewer pass, relax arrival first (up to 24 s), never the near miss. Update web/src/daily.ts, its tests and the README's numbers to match.
10. docs/tension.txt adds early and start margin. scripts/measure.py adds the median and maximum early rate and the minimum start margin to numbers.json.
Keep movement and sight rules as they are.


## Task 25: JetBrains inspections on the pipeline
Qodana for Python (Community linter, recommended profile) on pipeline/ and scripts/ finds 237 problems: PyPep8Naming 181, PyShadowingNames 48, PyTypeHints 3, PyUnusedImports 2, PyUnusedLocalVariable 1, PyRedundantParentheses 1, PyUnhashable 1. The full list is docs/qodana-before.txt (rule, file:line, message).
1. Add qodana.yaml at the repo root: linter jetbrains/qodana-python-community, profile qodana.recommended, include only pipeline/ and scripts/ (the TypeScript is checked by tsc and vitest). Exclude PyPep8Naming only where the names are the maths' own single capital letters (P, E, T, L, D and the like for arrays and levels): put the reason in a comment in qodana.yaml. Every other naming finding gets fixed.
2. Fix every other finding: shadowed names (rename the inner one), the type hints, unused imports and locals, the parentheses, the unhashable key in the test. Do not change what any function computes; the pytest and parity tests must pass unchanged in their assertions.
3. Add scripts/qodana.sh that installs the Qodana CLI if missing and runs the scan with the repo's qodana.yaml, failing on any problem (fail-threshold 0). Add a .run/ configuration "Qodana (pipeline)" that runs it, and one "pipeline tests (debug)" that runs pytest on pipeline/tests under the debugger.
4. README: one line in the JetBrains section saying Qodana's Python inspections run on the pipeline with zero problems, how many were fixed and which rule is excluded where and why.
Do not run qodana here; it will be run after you finish.


## Task 26: what a stranger reads on each screen
Two reviewers played the build after Task 25 and reported:
- "Level 2 (Dignitas vs Cloud9 Kia, Blaber 7:35): the intro card frames only the runner, not the north pit. When play starts, the off-screen 'NORTH PIT' label and arrow are drawn inside Isles' and Keine's sight circles, so the goal reads as if it were inside the danger."
- "Level 1 result lesson 'Bwipo's sight covered the east jungle at 34:00; the route went east of it' contradicts the map drawn beside it: the green route runs through the spot where my X (caught) is."
- "At 1280x720 on level 1 (and in phone landscape), about the right fifth of the screen is empty black because the camera clamps at the map edge, while the HUD covers the top-left of the play area."
- "A desktop window 390 px wide shows the game as a tiny landscape strip in the middle of a mostly black screen, with no rotate prompt."
1. Every intro card shows the runner and the goal together: its camera fits both, with the goal's ring and name inside the screen and clear of the intro card's text, on every level (daily pool and featured) at 1920x1080, 1280x720 and 844x390, in both views. Playwright test over today's levels and the next 7 days.
2. The goal's off-screen arrow and name are never drawn inside an enemy's sight circle: when their edge spot is inside one, they move along the screen edge to the nearest spot outside every circle (if there is none, they stay where they are). Unit test.
3. The lesson never contradicts the map. Its place words (east of it, west of it, waited, kept away) come from the same green route and catch point the result screen draws. When the route passes within 300 units of where the fan was caught, the lesson says when the route was there instead (for example "The route passed this spot at 33:52, 8 s before Bwipo's sight reached it"). Unit test over every shipped level with catch points taken from the casual bot's lost runs (pipeline numbers are not needed; use the level files): every lesson's place word agrees with the route's side of the catch point.
4. No black strip: at the map's edge the play camera stops so the map fills the screen at every size (move the view inward instead of past the edge; if the map is narrower than the screen, zoom in until it is not). Keep the HUD inside the top-left corner it uses now but make it take no more than 22% of the screen width at 1280x720. Playwright test: on level 1 at 1280x720 and 844x390, no screen column is all black.
5. A desktop window taller than it is wide shows the same "turn sideways" card phones get, worded for a window: "Make this window wider than it is tall".
Keep the existing tests passing; keep movement and sight rules as they are.


## Task 27: one look at the result, and numbers a stranger can check
Two reviewers played the build after Task 25 and reported:
- "For a booth queue, the result screens are dense, small text: the 'lesson' line, a grey legend and 'what really happened' timestamps. One big-type takeaway per result would change my mind."
- "Initials screen (intermittent): Down, Right, Down, Right, Down, Right at about 350 ms spacing once landed only two presses (ZAA, cursor on the 2nd letter). 500 ms spacing always worked."
- "The bot statistics (casual wins, hold plans, routes) depend on data that is not in the public repo, so a judge cannot reproduce them. Holding Down alone on the featured level traced the green route almost exactly, which weakens the 'real chase' claim."
- "The first cold load took 11-13 s to the load event; fonts, map.png (1.1 MB) and three level files are fetched before attract."
1. Result screen, one takeaway. The panel shows, top to bottom: the verdict (SEEN BY <NAME> / YOU MADE IT), one lesson line in big type (at least 44 px at 1920x1080), one smaller line with points and close calls, then the prompt for the next screen. The legend block goes: label the lines on the map itself (a small tag at the end of each line: "you", "<name> (real)", "unseen route"). "What really happened" shrinks to one line ("Really: <name> caught at mm:ss") under the lesson. At most 25 words in the panel. Playwright test over every shipped level's result (caught and made-it): word count <= 25, no text under 18 px at 844x390, panel and map tags do not overlap.
2. Initials: every arrow press lands, also at 250 ms spacing and when two presses arrive in the same frame. Playwright test: Down, Right, Down, Right, Down, Right at 250 ms and at 120 ms gives "BBB"-style results exactly as pressed (work out the expected letters from the start letter).
3. A public check of the numbers. Add scripts/verify.mjs and "npm run verify -- [site URL]" (default https://hk-cloud9.fly.dev). It downloads /data/index.json and every level file the site already serves to each browser (nothing new is published; it writes them only to a temp folder and deletes them), then for every level: replays the shipped route in web/src/engine.ts and checks it reaches the goal unseen; plays every single held arrow (8 directions, no switch) and checks none reaches the goal; plays the hold-one-arrow-then-another plans the ship gate uses and counts how many clear; plays the casual bot 400 times with a fixed seed. It prints one table (level, route arrival s, single holds cleared, two-arrow plans cleared / total, casual win %, median close distance) and compares with the index.json fields and numbers.json (featured): exit 1 when a shipped route fails, a single hold clears, or a value differs beyond a stated tolerance (bots: 5 points). README gets a short section "Check the numbers yourself" with the one command and what it checks. Add a vitest test that runs the same checks on the local level files when they are present (skip cleanly when absent).
4. Cold load: attract shows within 3 s of navigation on an empty cache at 10 Mbit/s with 40 ms latency (Playwright network throttling via CDP). Serve the map as WebP (keep the PNG only as a fallback), load only what attract needs before attract (level files after the first frame), and keep fonts to the weights used. Playwright test measures it.
Keep the existing tests passing; keep movement, sight, scoring and the level set as they are.


## Task 28: a stranger's first run, start to finish
Two reviewers played the build after Task 26 and reported:
- "The result screen moves on by itself about 3 s after a loss with no input; the lesson and 'What really happened' cannot be read in that time."
- "One tap on a result screen sometimes went straight into the next level's 'GO IN 2' countdown; other times the intro waited with 'PRESS AN ARROW KEY TO START'." "The press that opened the initials screen also changed the first letter from A to B."
- "Holding Up for 8 s beside the wall under the home tower on level 1 slid the light sideways with no upward progress. Holding Right wedged it against small blocks for 5-6 s in levels 1 and 2."
- "Level 1 'ROOKIE' caught me about 6 s into my first try; I lost it 3 of 3. Enemy paths are hidden future data, so a first-timer loses to memory, not skill."
- "On the level 2 result screen the red catch X sits on top of the 'Isles' label. The intro card's 'LTA North · Split N 2025' line sits over the map near the HOME TOWER label. Level 2 and 3 intro cards at 1280x720 leave the left third of the screen black."
- "Phone landscape 844x390: the TIME box and score HUD cover enemies at the top edge. Attract (flat view): the 'Replaying: ...' footer overlaps the bottom edge of the board."
- "The second monitor shows only the board; spectators behind the player can't follow the chase."
1. The result screen waits for the fan: it stays until an arrow press (presses in its first 0.8 s are ignored) and only after 20 s with no input goes on by itself. After a result, the next intro always waits for its own press before the countdown; one press never does both. The press that opens the initials screen never changes a letter. Playwright tests for each.
2. Walls never hold a fan still: when the held direction is blocked, the light slides along the wall toward the held direction, and around a small block (any wall piece under 250 units across) instead of stopping on it. Test over every shipped level: from 20 points along each level's route, each of the 8 held directions moves the light at least 100 units in its first 2 s unless it is pressed into a corner of two walls facing it; report the stall counts before and after in the commit message. The bots and the route search use the same movement rule (keep the Python/TypeScript parity test passing).
3. Fair to a first-timer: each enemy shows where it is heading, a short faded tail from its dot to where its real path puts it 1 s later (from the level data, the same positions the engine uses). Level 1 of a session is drawn only from levels whose casual-bot win rate is at least 0.6 and whose start stays at least 400 units outside every sight for its first 5 s (state in the commit how many of the 29 qualify; keep the featured level as level 3).
4. Nothing written on top of anything: the result's catch X and every name label never overlap (move the label); the intro card's league line sits with the card's other lines, never over the map's goal ring or label; intro cards are centred on runner and goal together at 1920x1080, 1280x720 and 844x390 (no screen third left empty). Phone landscape: the HUD never covers an enemy dot (move the camera's centre down by the HUD's height). Attract flat view: the footer never overlaps the board. Playwright test checks each overlap with the drawn boxes.
5. The live chase on the second monitor: /board, when the game runs in another window of the same browser (the booth laptop with two screens, online or not), shows the current run live beside today's board: the map, the runner, the sights and the clock, drawn from the game's own state sent over a BroadcastChannel ten times a second. When no run is playing, /board shows the board alone as now. Playwright test with two pages in one context.
6. The featured level is told as a rescue: its intro says "Loki was caught at 29:29. Get him out: reach the south pit unseen."; its made-it result says "You got Loki out."; nothing in the game says "Loki didn't". Same pattern for every catch level (the caught player's name).
7. README: the wedge numbers with their denominators; "a score can't be typed in: the server replays the inputs and keeps its own score" in place of "can't be faked"; the Qodana count with its profile in the same sentence; where the GRID data comes from (the event's public starter data) and the one command that rebuilds the levels from it.
Keep the existing tests passing; keep sight radii, speed and scoring as they are.

## Task 29: the unit tests pass again after Task 28

make the unit tests pass again after Task 28. A clean remote run of npx vitest run at 928c7fb failed 38 tests in 3 files:
1. tests/stalls.test.ts: every test fails with "TypeError: routeHolds is not a function" (also heldMove, cornered), although scripts/stalls.ts exports them and its stall table (0 stalls on every level) is printed while the test file loads. Find the cause (for example a circular import between scripts/stalls.ts, scripts/checks.ts and web/src/engine.ts, or scripts/stalls.ts running its command-line main at import) and fix it at the source so the module can be imported by tests and still run as a script (scripts/stalls.mjs).
2. tests/lesson.test.ts, two failures: "the lesson in a word budget > is the full lesson when it fits, a shorter form when not, nothing when none fits": expected 'Closest call: 250 units from Busio's…' but got 'Closest call: 250 units.'; and "a caught run keeps the side the route went": for "The route passed this spot at 28:40, just before Quid's sight reached it." the expected value is undefined. Read web/src/lesson.ts and the Task 28.6 and Task 27 commits (git log -p on web/src/lesson.ts) and decide whether the code or the test is wrong against docs/junie-tasks.md; fix the wrong one and say which in the commit message.

## Task 30: three fixes from a clean remote run

1. scripts/checks.ts: the casual win-rate check fails on 2 of 29 shipped levels on a clean machine ("casual win rate 0.383, the site says 0.45 (tolerance 0.05)" on 2825034-g2-735-blaber-pit and the same kind of gap on 3000374-g2-2539-tactical-home). The pipeline was re-run on those levels and its stored rates are unchanged (0.45 and 0.217), and the movement rule is the same in both, so the gap is sampling: two independent samples of 400 runs each, so a fixed 5-point tolerance is too tight (the standard deviation of the difference is about 3.5 points at p=0.5, so 2 of 29 levels beyond 5 points is expected). Replace TOL.casual with a binomial tolerance: |got - claimed| <= 3 * sqrt(p * (1 - p) * (1/n_bot + 1/n_site)) with p = claimed, n_bot = CASUAL_RUNS and n_site = 400 (the pipeline's casual runs), with a floor of 0.03. Say in the message what it is for p = 0.45. Update the README sentence "wins within 5 points of the rate in index.json" to state the new rule plainly, and keep the unit tests in tests/verify.test.ts (and any test of differs/TOL) consistent.
2. pipeline/rebot.py: Pool(min(os.cpu_count() or 1, 64)) starts as many workers as the host has cores even inside a 4-vCPU sandbox, and the run never finished in 10 minutes there although one level takes about 110 CPU-seconds. Size the pool from the CPUs this process may use (len(os.sched_getaffinity(0)) where available, else os.cpu_count()), capped at 64.
3. README.md line 25 still says level 1 is "a quick tier-1 level with a near miss" chosen from 3 openers. Since Task 28.3 level 1 is drawn only from fair starts (web/src/daily.ts isFairStart: casual >= 0.6 and start_gap_5s >= 400; 6 of the 29 levels qualify, listed in the 6893f88 commit message), with the old opener rule only as the fallback for an index without start_gap_5s. Rewrite those sentences to say what the code does now, with the count; keep the rest of the paragraph.

## Task 31: the close-distance check, sampled

the close-distance check in scripts/checks.ts fails on one shipped level for sampling reasons. On a clean remote machine: "3000374-g2-2539-tactical-home: casual median close distance (units) 424, the site says 212 (tolerance 50)". Running the same casual bot with seeds 21 to 26 on that level gives win counts 99, 83, 86, 91, 95, 100 of 400 and close medians 424, 394, 214, 411, 209, 294: the wins' closest distances are bimodal (a cluster under 500 units and a cluster at 1,400-1,900 units, the two ways round), so the median of about 90 wins jumps between the clusters and a fixed 50-unit tolerance cannot hold. The pipeline's 212 is inside that spread.
1. Replace the fixed TOL.close check with a sampling check: the claim passes when it is within TOL.close (keep 50) of the bot's median, or inside the bot's own 99% bootstrap interval of the median of its wins' closest distances (2,000 resamples drawn with this file's seeded random(), so the result is the same on every machine). Keep the check failing for a claim far outside the interval. Report the interval in the problem text when it fails.
2. scripts/verify.mjs prints the rule in its tolerance line; README "Check the numbers yourself" states it in one plain sentence; tests/verify.test.ts gets unit tests for the bootstrap rule (a bimodal made-up sample passes a claim at either cluster's edge, a tight sample still fails a claim 200 units off).

## Task 32: the close-distance check over five seeds

the close-distance check still fails on one level after Task 31: "3000374-g2-2539-tactical-home: casual median close distance (units) 424, the site says 212 (tolerance 50), outside the bot's 99% bootstrap interval 372 to 457". The bootstrap is too narrow here because it resamples one seed's runs; across seeds the same bot gives medians 424, 394, 214, 411, 209 and 294 (seeds 21 to 26), so the site's 212 is a value the bot itself produces.
1. In scripts/checks.ts, when the close median is outside both TOL.close and the bootstrap interval, play the casual bot again with 4 more fixed seeds (CASUAL_SEED + 1 .. + 4, same starts rule) and pass when the claim lies within TOL.close of the range of the 5 medians; only then fail, naming the 5 medians. The extra runs happen only for a level that would otherwise fail, so the usual run time does not change. Keep the win-rate check on the first seed as it is.
2. scripts/verify.mjs and README "Check the numbers yourself": state the rule in one plain sentence. tests/verify.test.ts: unit tests for the seed-range rule with made-up medians (pass inside the range, fail outside it).

## Task 33: two browser tests from a clean remote run

two Playwright tests fail on a clean remote run (everything else passes: 621 unit tests, about 600 browser tests).
1. tests/e2e/booth.spec.ts:1519 "labels in the first seconds at 844x390 > no two labels intersect, none sits on a dot or the HUD, on the daily levels of today and the next 7 days": "2825044-g4-2404-thanatos-pit play 0.5 s: "YOU" on Thanatos (real)'s dot". Since Task 28.3 this fair-start level can be level 1. At the start the runner stands where the real player stood, so the YOU tag is placed over the real player's dot. Fix it in the label placement (web/src, the label code Task 16 and 27 made), not in the test: the YOU tag takes a free spot that covers no dot, at every size the test checks; if the real player's dot and the runner overlap exactly, the tag still keeps off both.
2. tests/e2e/board.spec.ts:109 "a signed run survives a server restart > /board posts again a run the server lost, it is stored once, and later loads post nothing": times out in playToInitials (board.spec.ts:29) waiting for the initials state. Since Task 28.1 the result screen waits for a press (presses in its first 0.8 s ignored) and the next intro waits for its own press; the helper still expects the old flow. Update the helpers in board.spec.ts (and any other spec with the same helper) to press past each result screen after 0.8 s and to start each intro, as a fan does.

## Task 34: a booth stranger reads the danger and the first level moves

Two judges played the build after Task 33 and reported:
- "I was SEEN BY QUAD on level 2 by a sight I never had on screen. The in-play camera shows about a third of the map, and the minimap is tiny (bottom-left, about 150 px)."
- "Level 1 ROOKIE gives 50 s on a map where the light crawls a few dozen pixels a second. On level 1 nothing threatens you on screen for the first 15-20 s." "At booth distance the game is a dark teal field with small dots and thin circles."
1. No catch from off screen: every enemy whose sight edge is within 3 s of reaching the light (the engine's reachIn, as the amber warning uses) and whose dot or dome is outside the view gets a marker on the screen edge in its direction: a red chevron with the player's name, growing as the sight closes in, in both views and every screen size. The play camera also widens (up to a set limit) to keep the nearest such sight in frame together with the runner and eases back. Playwright test: over today's three levels and the next 7 days' levels at 1920x1080 and 844x390, played by the scripted casual bot, every catch is preceded by at least 1 s in which the catcher's dome was on screen or marked on the edge.
2. Level 1 moves: level 1 of a session is drawn only from fair starts (as Task 28.3) whose proven route arrives within 30 s (state in the commit which and how many qualify; at least 3 must, else relax by a second at a time up to 35 s, in daily.ts and its tests). The minimap is drawn at least 260 px wide at 1920x1080 (scaled for smaller screens) with the enemies' dots and domes on it.
Keep sight radii, speed and scoring as they are; keep every existing test passing.

## Task 35: five bugs from two judges

1. Result screens draw the caught or featured player's "<name> (real)" label twice (a large one and a small one, at different positions; seen as "Loki (real)" on level 3 and "Vulcan (real)" on level 2). Draw it once. Playwright test: no label text appears twice on any result screen of today's levels.
2. /board does not highlight the newest row after a sign (the in-game TODAY'S BOARD does; the README says /board does too). Highlight the row just signed on /board, as the game does. Test.
3. In the slab view, the level 1 intro card's edge gradient covers the runner's start light. The intro card keeps off the runner and the goal at 1920x1080, 1280x720 and 844x390. Test with the drawn boxes.
4. The live chase on /board works only in the same browser profile (BroadcastChannel). Also relay it through the server: while a run plays, the game posts its live state (the same message, at most 10 a second, a few hundred bytes) to the server, which forwards it to /board pages over the existing server-sent events stream and stores nothing; the BroadcastChannel path stays for a booth with no server. Works with npm run booth and the hosted server. Playwright test: /board in a separate browser context shows the live chase.
5. web/src/slab.ts: the sight-dome mesh is frustum culled with the bounding sphere of its first frame, so a camera close to the board can cull every dome. Fix the bounds (recompute when the domes move, or turn culling off for that mesh) and add a test.
6. At 844x390 the gold goal arrow overlaps the "Reach the ... unseen" banner. Keep the arrow off the banner; extend the existing overlap test.

## Task 36: the line plays too

A judge: "At a Cloud9 booth one person plays and fifteen people wait." The strongest rival turns the queue into players from their phones. Fog Runner's queue only watches /board. Make the line call each chase.
1. /board shows a QR code and a short URL (the site's own /call page) beside the live chase. On a phone, /call (no app, no login, one big screen, thumb-sized) shows the level now starting (its intro line: who was caught and where the runner must go) and two buttons: MADE IT and CAUGHT. Calls close when the level's countdown ends; a phone gets one call per level (a random id kept in localStorage). After the level, /call says whether that phone called it right and keeps a running count of right calls for the session.
2. The server keeps the calls for the current run only (in memory, capped at 500 phones a level), and /board shows the split live ("Line says: 7 MADE IT · 3 CAUGHT"), then after the level how many of the line called it. The fan's result screen gets one line: "The line called it: 7 of 10" (only when at least one phone called). Nothing else is stored; a restart clears it.
3. Works with npm run booth on the booth laptop's own network (the QR uses the address the booth server is reached at) and on the hosted server. A booth with no phones plays exactly as now.
4. Tests: server unit tests (one call per phone per level, calls close at the countdown's end, cap, cleared per run); Playwright with three contexts (the game, /board, a phone at 390x844 on /call): the phone calls, /board shows the split, the result line shows. Keep sight radii, speed and scoring as they are; keep every existing test passing.
5. README: one short section on it.

## Task 37: six tests from a clean remote run after Tasks 34-36

1. tests/guide.test.ts "the intro camera > draws the card while the camera frames the pair, and has it gone before the camera moves": expected 1.5999999999999999 to be greater than or equal to 1.6 (a float sum; compare with a small epsilon or fix the timing arithmetic).
2. tests/guide.test.ts "the intro card layout > keeps the card across the top when the pair, framed there, fills the screen": expected side 'top', got 'left' (Task 35.3 changed the card placement; decide whether the test's case still holds).
3. tests/e2e/board.spec.ts:74 "a run signed in the game appears on /board within 2 s": expected __board.fresh() to contain "DCB 300", received "EDC 986 1797165818578" (since Task 35.2 fresh() seems to return another run's row with a time suffix: check that /board highlights the run just signed by this page, and what fresh() returns).
4. tests/e2e/board.spec.ts:106 "a /board opened after the sign highlights the row just signed": waitForFunction timed out after 5 s at board.spec.ts:124.
5. tests/e2e/line.spec.ts:97 "the result screen says nothing of the line when no phone called": TypeError: Cannot read properties of null (reading 'called') at line.spec.ts:104 (the hook the test reads returns null on that screen).
6. tests/e2e/line.spec.ts:141 "the line calls a real chase ...": the beforeAll hook (startBooth) timed out after 120 s; other specs start the booth server the same way, so compare with them (port, data folder, the booth address for phones from Task 36.3).
The e2e suite runs with --fully-parallel and 2 workers; tests must not depend on each other's board rows.

## Task 38: one browser test after Task 37

tests/e2e/line.spec.ts:149 "the line calls a real chase > a phone at 390x844 calls level 1, /board shows the split, the result says how the line called it":
    Expected: "Call MADE IT or CAUGHT before GO"
    Received: "Line says: 0 MADE IT · 0 CAUGHT"
The relevant log lines:
[12/142] [flat] › tests/e2e/line.spec.ts:149:3 › the line calls a real chase › a phone at 390x844 calls level 1, /board shows the split, the result says how the line called it
  1) [flat] › tests/e2e/line.spec.ts:149:3 › the line calls a real chase › a phone at 390x844 calls level 1, /board shows the split, the result says how the line called it 
    Error: expect(received).toBe(expected) // Object.is equality
    Expected: "Call MADE IT or CAUGHT before GO"
    Received: "Line says: 0 MADE IT · 0 CAUGHT"
        at <repo>/tests/e2e/line.spec.ts:177:41
    Error Context: test-results/line-the-line-calls-a-real-7f5ef-says-how-the-line-called-it-flat/error-context.md
    Error Context: test-results/line-the-line-calls-a-real-7f5ef-says-how-the-line-called-it-flat/error-context.md
[17/142] [flat] › tests/e2e/offline.spec.ts:29:1 › with the worker active, /?view=flat and /?x=1 load online
[18/142] [flat] › tests/e2e/offline.spec.ts:34:1 › with the worker active and the network gone, /?view=flat and /?x=1 load from the cached game page
[19/142] [flat] › tests/e2e/offscreen.spec.ts:56:7 › no catch from off the screen at 1920x1080 › the casual bot's catches on today were on screen or marked for 1 s
Find whether /board (or /call) shows the split line where the test expects the "call before GO" prompt (the call window open, no calls yet), decide which is right against Task 36 in docs/junie-tasks.md (while calls are open and none came in, the line should be asked to call; the split shows once a call came in or the window closed), fix it, and keep the rest of line.spec passing.

## Task 39: the line helps, the booth pairs, the staff see it

A judge played the build after Task 38: "The crowd feature is a binary tap with no effect on the run; the rival's queue changes the run." "Calls on the hosted /call attach to a stranger's run (run numbers kept advancing from other visitors)." "I idled about 45 s on the level 3 intro card and the run was dropped unsigned, losing levels 1 and 2; the README says the intro waits with no time limit." "Rookie level 1 (2796218-g1-3351-thanatos-home) caught me about 3 s after I started moving." The rival also gives the events team a report.
1. The line pings the danger (calls change the chase, as teammates' pings do): during play /call shows the live map (the same live state /board gets, Task 35.4) with the runner and the sights; a tap on it pings that spot. The fan's screen and /board draw the ping as a pulsing ring with "LINE" for 2 s. One ping per phone per 4 s, at most 3 pings on screen, only while a level plays, nothing stored. The result screen adds "The line pinged N times" when N > 0. Server tests (rate limit, cap, only during play); Playwright: a phone pings, the game draws the ring at that map spot.
2. Booth pairing: each booth has a short code (4 letters, made when the server starts or with npm run booth, shown small on /board under the QR); the QR opens /call?b=CODE; the server keeps calls and pings per code; /call with no or a stale code asks for the code on /board. On the hosted server every /board page load that runs a game gets its own code, so two visitors never share calls. Tests.
3. An intro card never drops a run: after 45 s with no press it shows "Still playing?" as play does (Task 17), and only then returns to attract; README says what the code does. Level 1 is drawn only from fair starts whose proven route also keeps at least 300 units from every sight in its first 8 s (route_min_gap_8s in the index); state which qualify (keep at least 3; relax by 25 units at a time down to 150 if fewer).
4. /staff for the events team (a plain page, no login, linked nowhere in the game; the booth laptop's operator opens it): today's runs, runs per hour, the share of runs that got each level's runner out, median run length, phones that joined, calls and pings per hour, the peak line (phones active in the last 5 minutes), and a one-day CSV download. The server keeps these counts with the day's board (no names beyond the initials already on the board, no phone ids). Tests.
Keep sight radii, speed and scoring as they are; keep every existing test passing.

## Task 40: three browser tests after Task 39

1. tests/e2e/line.spec.ts:54 "/board shows the QR code and short address of /call beside the chase, at the booth address": board.waitForFunction(u => __board.line().url === u, CALL_URL) timed out after 5 s.
2. tests/e2e/line.spec.ts:158 "a phone at 390x844 calls level 1 ...": waitForFunction(u => __board.line().url === u, `${booth.url}/call?b=WXYZ`) timed out after 5 s.
Since Task 39.2 the QR opens /call?b=CODE; check what __board.line().url returns now (the code, the booth address) against what the tests expect, and fix whichever is wrong against Task 39.2 in docs/junie-tasks.md.
3. tests/e2e/booth.spec.ts:85 "booth loop: clean reset across sessions, no leaks": waitForState timed out after 120 s (the soak plays 20 whole sessions). Details from the log:
[42/145] [flat] › tests/e2e/offscreen.spec.ts:56:7 › no catch from off the screen at 1920x1080 › the casual bot's catches on day +3 were on screen or marked for 1 s
[43/145] [flat] › tests/e2e/offscreen.spec.ts:56:7 › no catch from off the screen at 1920x1080 › the casual bot's catches on day +4 were on screen or marked for 1 s
[44/145] [flat] › tests/e2e/offscreen.spec.ts:56:7 › no catch from off the screen at 1920x1080 › the casual bot's catches on day +5 were on screen or marked for 1 s
    TimeoutError: page.waitForFunction: Timeout 120000ms exceeded.
      16 |   // polled every 100 ms, not on animation frames: a long run at 30x on a loaded machine can starve the page's frames
    > 17 |   await page.waitForFunction(x => (window as any).__fog?.state().state === x, s, { timeout: ms, polling: 100 });
        at waitState (<repo>/tests/e2e/booth.spec.ts:17:14)
        at sign (<repo>/tests/e2e/booth.spec.ts:82:9)
        at playSession (<repo>/tests/e2e/booth.spec.ts:69:3)
        at <repo>/tests/e2e/booth.spec.ts:102:5
    Error Context: test-results/booth-booth-loop-clean-reset-across-sessions-no-leaks-flat/error-context.md
[47/145] [flat] › tests/e2e/offscreen.spec.ts:56:7 › no catch from off the screen at 1920x1080 › the casual bot's catches on day +6 were on screen or marked for 1 s
Likely cause: Task 39.3's "Still playing?" on intro cards, or Task 39.1's pings, changed the session flow the soak expects; find it and fix the cause (code or test), keeping a session that walks away returning to attract.

## Task 41: a stranger gets out on the first try

Two judges played the build after Task 40 and both said it is too hard for a walk-up fan: "I was caught on level 1 (ROOKIE) in all 5 tries." "Level 1's gold goal arrow points the short walking way, straight into the sight of Isles, Inspired and Saint; the proven route goes the long way east. Both direct runs were caught within 13 s." "TIME'S UP after mostly standing still on level 2 paid +316; being caught while going for the goal paid +7 to +197: a fan who hides outscores one who tries." "Holding ArrowDown into a flat-topped block on level 2 left the runner frozen for about 7 s until time ran out." The live /staff page that day showed level 1 got out in 1 of 40 runs.
1. The guide follows the route that exists: on every level the gold arrow (and its off-screen edge marker) points to the next waypoint of the level's proven route (oracle_path replayed, the point about 2 s ahead of the nearest point of the route to the runner), not straight at the goal; within 600 units of the goal it points at the goal. A faint gold dotted trail shows the next 3 s of that route on level 1 only (the rookie level), and the intro card of level 1 says "Follow the gold trail." Tests: on every shipped level, a bot that only follows the arrow (nearest of the 8 arrows to it, every 0.25 s) reaches the goal unseen on level 1's pool in at least 80% of 50 jittered starts; state the rate per level in the commit.
2. Trying pays more than hiding: a run that ends TIME'S UP scores at most what being caught at the same spot would score (points for distance gained toward the goal along the route and close calls, never for time survived). Update the result line and the README's scoring sentence; keep made-it scores as they are. Tests.
3. No stall on a flat-topped block: holding Down (or any arrow) into the long flat top of a block slides the light along it toward the end nearer the route, instead of stopping, unless pressed into a corner. Add the judges' case to tests/stalls.test.ts (level 2 of 2026-12-14's daily set, the block they named; find it by holding each arrow at every floor point within 300 units of a block top for 2 s) and fix lib.move / slide alike in Python and TypeScript (parity test). Re-run nothing heavy here; list the commands.
4. The line gets time: calls for a level open when its intro card shows (not at the fan's first press) and stay open until 3 s into play; a call that comes too late says "Too late for this level" on the phone. /board and the QR belong to one game: a /board opened from the game window shows that game's code and chase; a /board opened elsewhere asks for the code shown on the game's intro card (or takes /board?b=CODE). /staff needs the booth key printed in the server log at start (or STAFF_KEY env): /staff?k=KEY.
Keep sight radii and speed as they are. Keep every existing test passing or change it with the reason in the commit.

## Task 42: the guide keeps the route's time

A clean remote run after Task 41 (97 pytest; vitest 820 of 822; Playwright 127 passed, 4 failed) measured the arrow follower (scripts/arrow.mjs, 50 jittered starts a level): it gets out on 100% of 15 levels but 0% on 12, including 2825047-g3-2113-blaber-pit in level 1's pool (2911104-g1-2337 64%, 2911104-g1-2350 38%). The reason: a proven route often waits for a sight to pass; an arrow that points 2 s of walking ahead along the route sends the light into the sight before it has passed.
1. The guide follows the route in time: the arrow points at where the proven route is at the level clock now + 1 s (its replayed position by frame); when the route waits there, the arrow shows a pulsing "WAIT" mark on the light instead, until the route moves on. If the light is more than 600 units from where the route is now, fall back to Task 41's nearest-point rule; within 600 units of the goal point at the goal. The level-1 trail shows the next 3 s of the route by time. Re-measure with scripts/arrow.mjs (the follower obeys WAIT by not pressing) and write the per-level rates into the commit message.
2. Level 1 is drawn only from levels whose arrow-follower rate is at least 80% (publish.py writes it into the index as arrow_rate from scripts/arrow.mjs's output file, or daily.ts reads a small committed list generated from it; decide and say which) among the fair, moving, clear starts; keep at least 3 (relax the other limits, in the order the code already relaxes them, if fewer).
3. Four failing tests: (a) tests/e2e/line.spec.ts:371 "a /board in another browser asks for the code on the intro card, then shows that game only": expected (await line(board)).url to be null, got "http://127.0.0.1:36617/call"; (b) tests/e2e/booth.spec.ts:285 "result screen at 1366x768" and at 1280x720 "wraps every line ...": expected > 3, got 3 (Task 41.2 changed the result lines); (c) tests/e2e/booth.spec.ts:1682 "intro cards at 1920x1080 ...": 3000374-g2-2331-loki-pit at 0.0 s: "LEVEL 1 / 3 · ROOKIE" on the card's solid band (Task 41.1 added "Follow the gold trail." to the card). Two vitest tests also failed:

 Fix code or test, whichever is wrong, and say which.
Keep sight radii, speed and scoring as they are; keep every other test passing.

## Task 43: finish the flat-top slide and five small bugs

1. Finish Task 41.3 (no stall on a flat-topped block). An unfinished attempt is on branch t41c-wip (one WIP commit: pipeline/lib.py wall_slide/flat_top/to_flat_end/lowest_along and web/src/engine.ts twins). Read docs/junie-tasks.md Task 41 item 3 and that diff (git show t41c-wip), bring it onto t27 (cherry-pick or re-apply), finish it, add the judges' case to tests/stalls.test.ts and keep the Python/TypeScript parity test consistent. The slide changes the movement rule, so the shipped levels' stored bot rates may drift: say so in the commit and list the command that re-runs the bots (pipeline/rebot.py) and scripts/arrow.mjs.
2. /board at 390 px wide drops the QR code and the live chase; keep the QR (smaller) above the leaderboard on narrow screens.
3. /call with an empty code says "That code is not on the big screen now"; with no code it should ask for the four letters shown on the big screen.
4. Phone landscape 844x390: the minimap covers the left quarter of the play field (an enemy dome sat under it) and the goal label ("NORTH PIT") hides under the match HUD box. Shrink the minimap on short screens and keep labels off HUD boxes; extend the existing overlap test.
5. Level 3 opens with an enemy (Quid) standing on the goal ring; the intro card should say why it is still winnable ("He moves off in a few seconds. Wait for the trail.") when an enemy's sight covers the goal at the start and the proven route waits.
Keep sight radii and speed as they are; keep every other test passing.

## Task 44: two tests after Task 43

1. tests/lesson.test.ts "the intro line for a goal under a sight at the start > a route that only stands at its end does not count as waiting":
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  tests/lesson.test.ts > the intro line for a goal under a sight at the start > a route that only stands at its end does not count as waiting
AssertionError: expected 'Quid sees the goal now. He moves off …' to be '' // Object.is equality

- Expected
+ Received

+ Quid sees the goal now. He moves off in a few seconds. Wait for the gold arrow.

 ❯ tests/lesson.test.ts:103:79
    101|   });
    102|   it('a route that only stands at its end does not count as waiting', …
    103|     expect(waitLine(onGoal, route([...walks, ...walks.slice(-1)], 2), …
       |                                                                               ^
    104|   });
    105|   it('a dead enemy over the goal does not count', () => {
Decide whether waitLine (Task 43.5) or the test is wrong against Task 43 item 5 and fix it.
2. tests/e2e/booth.spec.ts:517 "result screen name tags off the route lines at 1920x1080 > the tags of today's three levels keep off the gold, white and green lines": share of name tags clear of every route line 0.65, needs >= 0.8. Likely Task 43.4b (the goal's name steps around its ring) or the new level-1 pool and trail; find why tags now land on route lines and fix the label placement (not the threshold).

## Task 45: result name tags clear of the route lines on every day

tests/e2e/booth.spec.ts:517 "result screen name tags off the route lines at 1920x1080" fails on a clean remote run on 15 Dec 2026 (share clear 0.65, needs 0.8): RESULT TAGS ON LINES [{"level":"2764759-g3-2820-thanatos-pit","tag":"APA","px":18},{"level":"2764759-g3-2820-thanatos-pit","tag":"Yeon","px":34},{"level":"2911104-g1-2337-blaber-pit","tag":"Zven","px":30},{"level":"2911104-g1-2337-blaber-pit","tag":"Thanatos","px":30},{"level":"2911104-g1-2337-blaber-pit","tag":"Berserker","px":30},{"level":"2911104-g1-2337-blaber-pit","tag":"Saint","px":33},{"level":"2825047-g5-2831-loki-pit","tag":"Thanatos","px":30}]. On 14 Dec the same test passed; it depends on the day's levels. Task 44.2 did not fix it.
1. On the result screen, every name tag takes a spot clear of the gold, white and green route lines (and the X marks and other tags): try the 8 sides at growing distances from the dot, and only if none is free keep the one crossing the least line length. Unit test the placement on a made-up level where three lines pass the dot.
2. Make the Playwright test cover today and the next 7 days (as the intro-label test does), so it no longer depends on the day, and keep the 0.8 share (or higher if the new placement allows).

## Task 46: a booth game a stranger reads from 3 m and wins fast

Two judges and three line-up judges after Task 45 agreed: the one original thing is playing inside the exact second a pro got caught, with a proven way out; the rest must serve it. They reported: "Level 1 took about 45 s, mostly holding one arrow along a gold trail and then waiting." "The runner is a small gold dot on a whole-map view, hard to read from 3 m." "The line's pings draw a 2-second ring and change nothing in the run." "Calls close at GO, and the auto countdown after a result is about 3 s: my CAUGHT tap came back 'Calls are closed'." "When I tapped arrows every 250 ms as level 1 ran out, it jumped from the level into the level 2 intro and started level 2; the result and lesson never showed." "The level 1 win screen says 'Closest call: 70 units from CoreJJ's sight.' and below it '+1298 POINTS · no close calls'." "Reloading during the level 2 intro drops the run." "The LINE ping ring hides the runner for 2 s."
1. Read from 3 m: in play the camera follows the runner closer (the playfield shows about a third of the map's width at 1920x1080, scaled for other sizes; the minimap shows the rest), the runner is drawn larger with a bright halo, sight domes have a stronger red edge. The play camera still widens to keep the nearest closing sight in frame (Task 34). Keep the 2D/3D views consistent.
2. Fast first win: level 1 is drawn only from guided levels whose proven route arrives within 25 s (relax a second at a time to 30 s if fewer than 3); the intro of level 1 is one line ("Follow the gold trail. Get out unseen.").
3. The line changes the run: a ping on an enemy's dot or dome shows that enemy's real path for the next 3 s (a brighter, longer tail) on the fan's screen and /board, so the line can warn the fan; the ring is drawn as an outline that never covers the runner. Calls stay open from the intro card until 3 s after GO, and the next level's countdown never starts by itself after a result: the result waits for a press (presses in its first 0.8 s ignored; Task 28.1), and a tap held across the end of a level never skips the result. Playwright tests for each.
4. The result never contradicts itself: "no close calls" only when the closest call is over the close-call distance; otherwise "1 close call" consistent with the closest-call line. Test.
5. A reload during a run resumes it at the level it was on, with the score so far (sessionStorage), and the server's replay still accepts it. Test.
Keep sight radii, speed and scoring rules as they are; keep every other test passing.

## Task 47: tests after Task 46

1. tests/e2e/board.spec.ts:215 "a reload during a run resumes at the level it was on with the score so far, and the server accepts the run": response.json() timed out at line 240 (the server's reply to the resumed run's post). Check that the resumed run posts the whole session's inputs (all levels, including the ones before the reload) so the server's replay can score it, and that the server answers (no hang) on a run it rejects.
2. tests/e2e/booth.spec.ts:171 "operator keys > Shift+R twice returns to attract from any screen": expected state 'intro', got 'play' (Task 46 changed the flow; check whether the test or the code is wrong).
3. tests/e2e/live.spec.ts:149 "/board in another browser shows the chase through the server": got 7 live updates where 14 were expected (the game posts its live state at most 10 a second; check Task 46 did not slow it or the server relay).
4. tests/e2e/booth.spec.ts:453 "level 1's intro is one line": 2911104-g2-2325-blaber-pit shows two lines where the card should say only "Follow the gold trail. Get out unseen." (Task 43.5's waiting line probably adds itself on level 1; level 1 must stay one line).
5. Level 1's pool now has only 2 levels after Task 46.2 (arrival within 25 s): the rule keeps at least 3 by relaxing a second at a time to 30 s; check why it stopped at 2 (scripts/arrow.mjs prints "level 1's pool: 2 levels") and fix daily.ts and its tests.
6. tests/server.test.ts "the staff counts (/staff)": medianS 89 where 90 was expected, in both the JSON and the CSV: the median run length must not depend on the machine's clock speed (compute it from the runs' own recorded durations, rounded the same way everywhere).
7. tests/engine.test.ts "the walking distance to the goal is built in under 50 ms on a whole open map": 51.8 ms on a loaded machine. Keep the check but measure the best of 5 builds.

## Task 48: browser tests after Task 47

browser tests after Task 47 on a clean remote run (pytest 101, vitest 875 of 875, the Docker image builds; Playwright stopped at the 80-minute limit at 130 of 152 with these failures):
- booth.spec.ts:546 (result tags, today + 7 days): expected state "result", got "intro".
- booth.spec.ts:735, 759, 781, 805, 843, 866 ("no input bleed": after a result the next intro waits for a press; a waiting intro never starts by itself; "Still playing?" on an intro; every countdown says GO IN 3, 2, 1; a diagonal on a result; an arrow held from the level before). For 735: expected ['intro', 1, false], got ['result', 0, true].
- offscreen.spec.ts:56 (the casual bot's catches on today and days +1..+6): each timed out at 600 s; the suite never got past them.
Details from the log:
Error: expect(received).toBe(expected) // Object.is equality
    Expected: "result"
    Received: "intro"
---
    Error: the run is kept while it asks
    - Expected  - 1
    + Received  + 1
    -   true,
    +   false,
---
    Error: expect(received).toBe(expected) // Object.is equality
    Expected: true
    Received: false
---
    Error: a later level waits for its press first
    Expected pattern: /TO START$/
    Received string:  ""
---
    Error: the diagonal left the result, nothing more
    - Expected  - 1
    + Received  + 1
    -   2,
    +   1,
---
    Error: expect(received).toEqual(expected) // deep equality
    - Expected  - 3
    + Received  + 1
    - Array [
    -   "r",
    - ]
    + Array []
---
    Error: page.evaluate: Test timeout of 600000ms exceeded.
---
Task 46.3 (a tap or hold across the end of a level never skips the result) changed how a press leaves the result screen, and the tests' helpers (toSecondIntro and the like) no longer get past it; Task 46.1's closer camera may have made the offscreen bot run much slower. Decide per test whether the code or the test is wrong against Tasks 28.1, 46.3 and 34 in docs/junie-tasks.md; fix it; keep each test's meaning. Make offscreen.spec.ts finish each day within 120 s (the bot run can be stepped faster or without drawing every frame).
Also: scripts/arrow.mjs still prints "level 1's pool: 2 levels" after Task 47.5; the rule keeps at least 3. Fix it in daily.ts (relaxing as it already does) and its test.

## Task 49: three tests after Task 48

1. tests/e2e/offscreen.spec.ts:56 ("the casual bot's catches on today ... day +3 were on screen or marked for 1 s"): every day times out at 600 s in the page.evaluate loop after playDay (line 26). This was asked in Task 48 and not done. Since Task 46.1's closer camera the per-frame work in that loop is too slow. Make the check run the casual bot headless in the page without drawing each frame (step the engine and compute what would be on screen from the camera's view box, which the renderer exposes), so each day finishes in under 60 s, and keep what it checks.
2. tests/e2e/booth.spec.ts:1582 "touch > the stick knob never covers the runner": "the stick is drawn" got null (Task 46.1 changed the play camera and maybe how the touch stick is exposed or drawn); fix code or test.
3. tests/daily.test.ts "the first level has a fair start > calls a start fair only at both limits or beyond": expected ['fair-a','fair-b','fair-c','fair-pro'], got ['fair-a'] after Task 48 relaxed the casual rate in steps; decide whether isFairStart or the test is wrong and fix it.

## Task 50: a first-timer gets out of level 1

Both judges after Task 49 failed today's level 1 (3000378-g2-3235-tactical-pit) as strangers: "Inspired caught me in 5 of 6 attempts at 13-17 s of play." "The NORTH PIT goal pointer and the gold trail are the same gold colour; a stranger follows the pointer (the straight line) instead of the timed trail, and the pointer leads straight into a sight that is closing in." "In one run I passed beside the pit ring without the goal registering." "The drawn goal ring looks larger than the actual arrival radius." "Two different 4-letter codes share the name 'booth code' (one on the intro card, changing per level and reload; one under the board's QR)." "/call closes as soon as the level starts."
1. Level 1 has a guide a stranger cannot misread: a gold ghost runner walks the proven route in its own time, about 0.6 s ahead of where the route is now, and waits where the route waits (WAIT over it); the dotted trail stays, fainter. On level 1 there is no straight goal pointer or edge marker in gold; the goal's off-screen marker, if any, is white and only shows when the ghost is within 600 units of the goal. The intro line: "Follow the gold ghost. Get out unseen."
2. One rewind on level 1: the first time a fan is seen on level 1, the game shows "SEEN — TRY FROM 3 S AGO" for 1.2 s and rewinds the run 3 s (positions, clock, enemies), once per session; the score records it (no close-call points for the rewound part) and the server's replay does the same, so the board stays honest. A second catch ends the level as now.
3. The goal ring is drawn at exactly the arrival radius (GOALR), in every view; a test checks the drawn radius against GOALR.
4. One booth code: the game window makes one code per session (kept across reloads in sessionStorage and across levels); the intro card, /board's QR and /board's text all show that same code. Calls stay open from the intro card until 3 s after GO (Task 41.4); add a Playwright test that a phone call made 2 s after GO is counted.
Measure with scripts/arrow.mjs a "ghost follower" (follows the ghost's position each 0.25 s with the nearest of 8 arrows, with a 0.3 s human reaction delay): it must get out of every level-1 level at least 80% of the time without the rewind and 95% with it; print both in the commit.
Keep sight radii and speed as they are; keep every other test passing.

## Task 51: the ghost must be followable by a person

A clean remote run after Task 50 (pytest 101, the browser suite 154 passed, vitest failed only tests/guide-route.test.ts) measured the ghost follower on level 1's pool: 2825044-g4-2404-thanatos-pit 8% (8% with the rewind), 2911104-g2-2325-blaber-pit 0% (0%), 3000378-g2-3235-tactical-pit 0% (0%), while the arrow follower (no reaction delay) gets out 100%. Two judges, playing as strangers, were caught on 3000378-g2-3235 in 8 of 9 tries: the 0% matches what people do.
1. Find out why (print for each level: where and when the ghost follower is seen, by whom, how far behind the route it is at that moment, and what the ghost showed then). The rewind must give a real second chance: after it the follower (and a person) must not be put back into the same certain catch (e.g. rewind to the last moment the runner was at least 400 units outside every sight within 3 s ahead, and show the ghost from there).
2. Make the guide followable: try ghost leads of 0.6, 0.9 and 1.2 s and a WAIT that starts 0.4 s early; measure the follower (0.3 s reaction) on all 29 levels for each setting; keep the setting with the best lowest rate over the levels that could be level 1, and say the numbers in the commit.
3. Level 1 is drawn only from levels whose ghost-follower rate (without the rewind) is at least 80% (publish.py writes ghost_rate into the index like arrow_rate; daily.ts reads it); keep at least 3, relaxing the tier rule first (a tier-2 level may be level 1 if it qualifies), then the fair-start rules as they already relax. If fewer than 3 levels reach 80% with any setting, use the best 3 and say so in the commit and the README.
4. Update tests/guide-route.test.ts to the new rule.

## Task 52: the ghost follower falls seconds behind

scripts/ghostcatch.mjs and scripts/ghosttune.mjs ran on a remote machine at 45d4420 (outputs in docs/ghostcatch.txt and docs/ghosttune.txt, added by this task's first commit from the lead's copy). Every setting gives 0-8% on level 1's pool (one level, 2911104-g1-2337, reaches 94% at a 1.2 s lead). The catch report shows why: when caught, the follower is 1-21 s behind the route's time (e.g. "2825047-g3-2113: caught by River at 49.4 s, 20.90 s behind, the fan saw the ghost 51 units ahead"), and many runs end with 0 caught (time ran out). So the ghost is shown a few dozen units ahead of the light instead of where the route is on the clock, and the follower creeps after it. That is not what a person sees or does.
1. The ghost is keyed to the level clock: it is where the proven route is at clock + lead, wherever the fan is; if the fan is more than 1.5 s behind, the ghost waits for the fan at the route point nearest the fan (pulsing "THIS WAY"), and resumes when the fan is back within 0.5 s. Say in the commit which of these the code did before.
2. The follower models a person holding keys: every frame it holds the nearest of the 8 arrows toward the ghost as it was 0.3 s ago, and releases when within 40 units of it; when the ghost shows WAIT it holds nothing.
3. Re-measure is done remotely: keep scripts/ghosttune.mjs and ghostcatch.mjs printing as now.
4. Level 1's rule: if at least 3 levels that could be level 1 reach a ghost rate of 80%, use the ghost rule (Task 51.3); otherwise fall back to Task 48's rule (fair, moving, clear, guided by the arrow follower) and never pick a level with a ghost rate under the arrow-guided levels' best 3. Tests for both branches.

## Task 53: the ghost follower deadlocks

Re-measured remotely at 0a6f509 (docs/ghostcatch.txt and docs/ghosttune.txt are replaced by this task's first commit with the new output): still 0% on every level, and the catch report shows the follower 1-21 s behind the route while the ghost is always 30-40 units ahead ("2825047-g3-2113: caught by River at 49.4 s, 20.87 s behind, ghost 33 ahead"). Since Task 52 the waiting ghost stands the lead's walk (~35 units) from the route point nearest the light, and the follower releases its keys within 40 units of the ghost: so it stands still next to a ghost that waits for it, until a sight arrives. A person would walk to the ghost and on along the route.
1. The follower releases only within 12 units of the ghost, and while the ghost says THIS WAY it walks toward the ghost until within 12 units; the waiting ghost stands at least 120 units on along the route from the light, so following it always moves the light along the route. Check by reasoning that a follower 0.3 s late can keep the route's time when nothing stops it (no WAIT), and say so in the commit.
2. README and the intro card must say only what is true after the re-measure: until the remote measurement shows the ghost rule keeps three level-1 levels, the README says level 1 falls back to Task 48's rule (and why), not that "the gold ghost leads it out".

## Task 54: pick level 1 by the ghost

Re-measured remotely after Task 53 (docs/ghosttune.txt and docs/ghostcatch.txt replaced by this task's first commit): the best setting is a lead of 0.9 s with no early WAIT; the ghost follower (0.3 s late, like a person) now gets out of many levels: 2911104-g1-2337 98%, 2825047-g1-2150 90%, 2825047-g2-2618 90%, 2764759-g3-2820 86% (100% with the rewind), 2764759-g1-3227 80%, 2953533-g4-2904 80%, 3000374-g2-2539 80% (100% with the rewind), 2796218-g1-3351 80%; but the three levels the old rule allows as level 1 get only 6-16%. So level 1 must be chosen by the ghost, not by the old fair-start limits.
1. web/src/ghostTune.ts: lead 0.9 s, early WAIT 0 s (from the table).
2. Level 1 is drawn from every shipped level (any tier, not the featured one) whose ghost_rate is at least 0.8 and whose start is fair (start_gap_5s >= 400: nobody sees the start for 5 s); the old casual, arrival, clear-route and arrow limits no longer apply to level 1 (keep them in the code only as the fallback when fewer than 3 levels qualify). State in the commit which levels qualify with the current index. Level 2 is never that day's level 1. Tests in tests/daily.test.ts and tests/guide-route.test.ts.
3. README: level 1 is a level where a player who follows the gold ghost a third of a second late gets out at least 80% of the time (measured by scripts/ghosttune.mjs and arrow.mjs), with one rewind on the first catch; name the measured lowest rate of today's pool.

## Task 55: three unit tests after Task 54

1. tests/guide-route.test.ts "the ghost follower gets out from at least 95% of jittered starts with level 1's rewind" fails on 2825047-g2-2618-zven-pit and 2842357-g2-2807-vulcan-home. The ghostcatch report shows their misses are mostly time running out, not catches, so the rewind cannot help them. The 95% bar was the lead's guess: replace it with "with the rewind at least as high as without it, and at least 80%" and keep the 80% bar without it.
2. tests/rewind.test.ts "the rewind > a second catch ends the level" fails:
 FAIL  tests/rewind.test.ts > the rewind > a second catch ends the level
AssertionError: expected undefined to be 'caught' // Object.is equality
- Expected: 
+ Received: 
 ❯ tests/rewind.test.ts:94:29
* 2825047-g2-2618-zven-pit: 84% out (84% with the rewind), 8 caught of 50
* 2842357-g2-2807-vulcan-home: 86% out (86% with the rewind), 0 caught of 50
Find whether Task 51.1's change (the rewind goes back to the last moment the light was clear of every sight for 3 s) broke the one-rewind rule or the test's setup, and fix whichever is wrong.

## Task 56: seven things two judges hit after Task 55

1. "The result screen does not wait for a press if the arrow is still held when you get caught: 'SEEN BY PALAFOX' and its lesson moved on to the level 2 intro in about 2 s with Up still held." The result waits for a new press (a key going down after the result appeared and after 0.8 s); a held key never leaves it. And "on the level 2 intro the first quick press 2 s after release was ignored": the intro takes the first new press after it appears. Playwright tests with real keyboard down/up timing.
2. "Off-screen danger markers collide: 'BVOY', 'CONTRACTZ' and 'FUDGE' stacked into an unreadable blob on top of the 'Loki' name tag (1280x720)." Edge markers that would overlap merge into one marker with a count ("3 closing") or spread along the edge so none overlaps another or a name tag; test at 1280x720, 1920x1080, 844x390 on today's levels and the next 7 days.
3. "A run that scored 396 (above today's best) was thrown away: I moved the cursor but changed no letter, and after 30 s it said 'Gives up'." A run whose score would make today's top 10 is always kept: if the fan leaves the initials untouched it signs as "???" (or the letters shown), never discarded. Test.
4. "The scoring rewards drifting: blind alternating taps earned 288-396 points without ever nearing a goal, enough to top the day's board." Points for a level that is not made come only from progress along the proven route toward the goal (and close calls made while progressing); standing or wandering earns nothing. A made-it level always outscores any not-made level. Server replay scores the same. Tests.
5. "/call on a 390x844 phone during level 1's call window: the live-map canvas is drawn over the MADE IT button and CAUGHT is hidden." Lay out /call so the buttons are always visible above the map. Test at 390x844 and 360x640.
6. "Level 1 calls close 3 s into play and level 1 starts on the fan's first press, so a phone that scans as the run starts gets no time." Calls for a level stay open until 8 s into play (level 1 included). Update tests.
7. "Level 1 starts under four enemy sight domes moving toward the player; holding Down got caught about 5 s in, twice." Level 1 must not be a level where a sight reaches within 300 units of the start in its first 6 s (use the index's start_gap or compute it); keep at least 3 levels in the pool by the existing relaxing.
Keep sight radii and speed as they are; keep every other test passing.

## Task 57: Task 56 broke the engine

A clean remote run after Task 56 (pytest 103 pass; vitest 22 failures; Playwright 15 failed, 14 did not run, 154 passed) shows the cause in vitest:
RangeError: Maximum call stack size exceeded
    at Run.step (web/src/engine.ts:581)
    at replayRoute (web/src/engine.ts:681)
    at routeMarks (web/src/engine.ts:695)
    at Run.gained (web/src/engine.ts:636)
Task 56.4's progress points (Run.gained) replay the proven route with a new Run, whose step calls gained again: endless recursion. Failing vitest: tests/route.test.ts "replayRoute is null when the replay is seen on the way", tests/verify.test.ts for 2764759-g3-2820 and 2953533-g4-2904 ("route holds, no single arrow clears, numbers agree"), and tests/guide-route.test.ts ghost-follower rates on 2764759-g3-2820, 2825047-g2-2618, 2842357-g2-2807 (probably the same recursion inside the follower's runs).
1. Compute the route's marks once per level (from the level data, without a Run that scores), cache them, and never replay a scoring Run from inside a Run. Keep Task 56.4's scoring rule; make the server replay use the same cached marks.
2. Then the browser failures (many of them likely the same crash in the page, or Task 56.1's held-key rule meeting the tests' helpers):
sed: -e expression #1, char 19: Unmatched ) or \)
Errors seen: 'expected "final", received "result"' in the YOUR RUN and quick-presses tests; "expected WGGH, received WXYZ" in line.spec.ts:54 (the booth code test expects a code from the game window; Task 50.4 made one code per game: check which code the test should read); a 120 s timeout in "the signed row shows at once". Fix the code or the test helpers (a helper that must leave a result has to release and press again, as a fan does), keeping each test's meaning.

## Task 58: one unit test after Task 57

tests/scores.test.ts "makesBoard > a score above today's best, or above the 10th, on a full board" fails:
FAIL  tests/scores.test.ts > makesBoard > a score above today's best, or above the 10th, on a full board
AssertionError: expected false to be true // Object.is equality

- Expected
+ Received

- true
+ false

 ❯ tests/scores.test.ts:185:41
    183|   });
    184|   it('a score above today\'s best, or above the 10th, on a full board'…
    185|     expect(S.makesBoard(ten, 396, now)).toBe(true);
--
 Test Files  1 failed | 38 passed (39)
      Tests  1 failed | 958 passed (959)
   Start at  01:01:19
Task 56.3 (a run that would make today's top 10 is always kept) changed makesBoard; decide whether the function or the test is wrong and fix it.

## Task 59: eight bugs from two judges after Task 58

1. "Enemy pucks and red markers draw on top of the HUD panels: Quid's red dot covered the TIME digits; Eyla and FBI dots sit over the match panel and the minimap." HUD panels draw above the map and its dots (an enemy under a panel shows as an edge marker instead). Test at 1920x1080, 1280x720, 844x390.
2. "The off-screen goal arrow points the wrong way at times: the 'NORTH PIT' arrow sat bottom-left pointing down while the pit was up-left on the minimap." The goal marker sits on the screen edge in the true direction of the goal from the camera centre, and points at it. Test over today's levels and the next 7 days at several camera positions.
3. "The result screen draws the pro's 'real path' as a straight line across the whole map: Thanatos jumps from mid-lane to the fountain and back, a respawn joined by a line through walls." Break the real path at deaths and respawns (and any gap between samples longer than 2 s or longer than a walk could cover); never draw a segment through walls. Same in the pipeline's level export if it joins them. Test.
4. "After signing, the game's own TODAY'S BOARD listed my one run twice (#1 and #2); /api/scores and /board had one." Dedupe by run id when the game merges its local row with the server's. Test.
5. "/board opened cold shows no QR code, only 'Type the booth code on the game's intro card'." On a booth (npm run booth) and on the hosted server, /board shows the QR of the most recent game window that is live on this server in the last 2 minutes, if any, and asks for the code only when there are several or none.
6. "Reload (F5) during a level restarts that level from its intro and keeps the score." and "A fresh page load picks up the previous visitor's unfinished run (dropped into LEVEL 2/3 with SCORE 9)." Resume only after a reload within 20 s of the page leaving (sessionStorage, same tab), and resume at the exact moment (not the intro); a new navigation or a run left more than 20 s ago starts at attract. Tests.
7. "One result card says 'Closest call: 160 units.' and also '+1296 POINTS · no close calls within 60 units'." One wording: the points line names close calls only by count ("2 close calls") and the closest-call line appears only when it was a close call; never both kinds of numbers with different meanings. Test.
8. "On slow GPUs the game steps down to the flat view and then halves the canvas resolution; text turns visibly blurry." Never draw text below full resolution: keep the HUD and result text on a full-resolution overlay even when the map renders at half.
Keep sight radii and speed as they are; keep every other test passing.

## Task 60: one unit test after Task 59

tests/scores.test.ts "the signed run is found on the server board by its run id > does not take another run with the same initials, score and time for it" fails:
FAIL  tests/scores.test.ts > the signed run is found on the server board by its run id > does not take another run with the same initials, score and time for it
AssertionError: expected 1 to be 2 // Object.is equality

- Expected
+ Received

- 2
+ 1

 ❯ tests/scores.test.ts:128:59
    126|     const twin = [{ initials: 'ZZZ', score: 700, at: 10 * 60000 + 500,…
    127|     expect(S.mergeSigned(twin, signed)).toHaveLength(2);
    128|     expect(S.rankOf(S.mergeSigned(twin, signed), signed)).toBe(2);
--
 Test Files  1 failed | 40 passed (41)
      Tests  1 failed | 1022 passed (1023)
   Start at  08:43:47
   Duration  328.12s (transform 1.30s, setup 0ms, collect 2.99s, tests 381.81s, environment 6ms, prepare 2.22s)
Task 59.4 dedupes the game's local row against the server's board by run id; decide whether the merge or the test is wrong and fix it.

## Task 61: what keeps UPDRAFT ahead

Their words: "The booth can't read it. In play (1280x720) the camera is a tight top-down crop in dark teal. Enemies are mostly off-screen and shown only as edge arrows and a small minimap, so the line watches a glowing dot in fog." "Its art reads from across a hall" (UPDRAFT). "The queue-plays-from-phones idea is the whole game, not a side feature" (UPDRAFT); ours: "a two-button vote plus a 2-second ping that does not change the fan's odds". "My ghost-following bot, about 0.3 s behind, cleared level 1 in 1 of 3 runs." "A held arrow counts as activity, so a stuck key keeps a level intro card on screen indefinitely (64 s to 230 s)." "A fresh /board on the hosted site, with no game in that browser, showed a stranger's live chase." "Phone landscape: the match box, timer and minimap cover about 40% of the screen."
1. The booth reads it from 3 m: the play camera frames the runner and every live enemy sight within 2,500 units (and the goal's direction), zooming between a third and two thirds of the map's width at 1920x1080 (scaled for other sizes), easing in and out; enemies are on screen, not only edge arrows. A high-contrast booth palette is the default: lighter floor, darker walls, sight circles with a solid bright red edge and a 25% fill, the runner gold with a white halo. Playwright: on today's levels and the next 7 days, at 1920x1080 and 1280x720, at least 80% of the frames show every sight that comes within 1,200 units of the runner in the next 2 s.
2. The line changes the run: a phone's ping on an enemy marks that enemy for 5 s; if the fan slips past a marked enemy's sight edge within 300 units unseen, the fan scores a "LINE ASSIST" (+50, shown on the fan's screen and on /board with the count of phones that pinged it). Pings still never move an enemy or change what it sees. The result screen and /board show the line's assists for the run. Server replay scores assists from the recorded pings in the run (the game posts them with the inputs). Tests.
3. Level 1 forgives twice: the rewind (Task 50.2/51.1) is available twice on level 1, not once; text and README updated; re-measure the ghost follower with two rewinds (scripts/arrow.mjs), and say the numbers in the commit after the remote run.
4. A held key never holds a screen: after 45 s on an intro card with no new key going down, "Still playing?" shows (held keys do not count as activity). Test.
5. A fresh /board on the hosted server shows today's board and "Scan to watch a run" with no chase until a game in the same browser runs or a code is typed; the booth server (npm run booth) keeps showing its own newest game (Task 59.5). Test.
6. Phone landscape 844x390: the HUD (match box, timer, minimap) takes at most 20% of the screen; the goal line sits in the HUD, not over the play area. Test with the drawn boxes.
Keep sight radii and speed as they are; keep every other test passing.

## Task 62: Task 61 does not build

A clean remote run at c8f747b: pytest 103 pass, but typecheck/build failed and the server does not start:
9:web/src/main.ts(301,23): error TS2554: Expected 1 arguments, but got 2.
37:Error: server exited early (1): file://<repo>/server/server.mjs:384
41:SyntaxError: Identifier 'NO_PINGS' has already been declared
51:TypeError: Cannot read properties of undefined (reading 'stop')
61:[WebServer] SyntaxError: Identifier 'NO_PINGS' has already been declared
74:Error: Process from config.webServer was not able to start. Exit code: 1
104:const NO_PINGS = Array(LEVELS_PER_RUN).fill('');
109:  const { initials, levels, inputs, pings = NO_PINGS, id } = v;
384:const NO_PINGS = { run: null, level: null, id: null, pinged: 0, live: null, pings: [] };
391:  if (!L) return { ...NO_PINGS, pinged: b.line?.level?.pinged ?? 0 };
436:    return send(res, 200, b && src && src === b.followed.src ? pingView(b, now, false) : NO_PINGS);
SyntaxError: Identifier 'NO_PINGS' has already been declared (server/server.mjs:384), so every server test fails. Fix the duplicate declaration and every typecheck and build error, keeping Task 61's behaviour.

## Task 63: five browser tests after Task 62

1. tests/e2e/line.spec.ts:452 "a ping on an enemy shows its path ahead on the game and /board; a ping on the runner never covers it": page.waitForFunction timed out after 8 s (Task 61.2 changed how pings are posted and marked).
2. tests/e2e/booth.spec.ts:1192 "real keys: a new arrow pressed while another is still held leaves the result once its 0.8 s are over": "the arrow still held does not steer there": expected 1, received 2.
3. tests/e2e/booth.spec.ts:1972 "labels in the first seconds at 844x390": "2842357-g2-2807-vulcan-home play 1.0 s: YOU drawn" expected true, received false (Task 61.6's compact phone HUD or 61.1's camera hides YOU).
4-5. tests/e2e/booth.spec.ts:2220 "the map fills the screen at 1280x720 / 844x390": "0 s into play: all-black columns of 1280: expected 0, received 18" (and 14 of 693): Task 61.1's zoomed-out booth camera shows past the map's edge; clamp the camera so the map always fills the screen (zoom in as far as needed at the edges).
Fix code or test, whichever is wrong against Tasks 28.1, 46.3, 56.1 and 61 in docs/junie-tasks.md, keeping each test's meaning.

## Task 64: the cold-load test after Task 63

tests/e2e/coldload.spec.ts:32 "attract shows within 3 s on an empty cache at 10 Mbit/s and 40 ms": 5,374 ms. Files fetched before attract: fonts (Inter-SemiBold 16,700 B, FogMono-Medium 12,624, Inter-Bold 16,556), assets pairing.js 16,448, main.js 141,225, line.js 3,325, lesson.js 3,397, data index.json 1,735, walk.bin 1,342, map.webp 87,942: about 300 KB, which is 0.3 s at 10 Mbit/s, so the wait is elsewhere. Since Task 61 the attract screen may wait on a server call (booth code, /api/where, pings) or on the booth palette and camera setup. Find what attract waits for (add timing marks the test can read), make attract show without waiting for any server call other than the level index, and keep the 3 s budget. Do not raise the budget.

## Task 65: level 1 short and clear, and four display bugs

Both judges after Task 64 played today's level 1 (Cloud9 Kia vs Team Liquid, the level whose route runs about 60 s along the right edge and ends squeezing past five or six enemy sights at the top): "My ghost-follow attempts all failed (TIME'S UP or SEEN BY IMPACT after the rewinds)." "Each time it was led to the top edge of the map, where six enemy sights converge with about 10 s left."
1. Level 1 is drawn only from levels whose proven route arrives within 30 s (relax a second at a time to 36 s if fewer than 3 qualify) and where no more than 2 enemy sights come within 800 units of the route's last 5 s, on top of the ghost rule (ghost_rate >= 0.8) and the fair start. State in the commit which levels qualify on the current index. Tests.
2. "At 1280x720 the play camera is very tight. Only a few walls are visible and you play mostly from the minimap." The flat view uses the same framing rule as Task 61.1's booth camera (runner, goal direction, every sight within 2,500 units), clamped to the map; check that Task 63.4-5's clamp does not undo it at 1280x720.
3. "Level 2: at the start the off-screen goal marker 'SOUTH PIT' sits at the top edge pointing up; the pit is south." Fix the goal marker's direction at level start and add the case to the goal-arrow test.
4. "The runner and the gold ghost pass under the top-right TIME panel near the end of level 1: YOU and THIS WAY are half hidden." The camera keeps the runner and the ghost out from under every HUD panel (shift the camera, as Task 28.4 does for enemy dots).
5. "At 1920x1080 ally and enemy name labels about 60 px tall overlap domes and each other." Name labels are at most 28 px at 1920x1080 (scaled), take free spots, and never overlap one another; extend the label test.
Keep sight radii and speed as they are; keep every other test passing.

## Task 66: Task 65 broke the build

A clean remote run at 4cc352b: pytest 104 pass, but a TypeScript file no longer compiles, so the Docker build fails ("npx vite build web" exits 1) and four vitest files (card, guide, sights, slab) fail to load:
FAIL  tests/sights.test.ts [ tests/sights.test.ts ]
 FAIL  tests/slab.test.ts [ tests/slab.test.ts ]
Error: Transform failed with 1 error:
<repo>/web/src/guide.ts:351:6: ERROR: The symbol "ARROW_STEP" has already been declared
  Plugin: vite:esbuild
  File: <repo>/web/src/guide.ts:351:6
  
  The symbol "ARROW_STEP" has already been declared
  349|  // where neither does (searched every ARROW_STEP px both ways); with no such spot it stays where it is.
  350|  export type Circle = [number, number, number];
  351|  const ARROW_STEP = 8;
Fix the syntax/type error first (run nothing: read the file the error names).
Then: (a) tests/daily.test.ts on the shipped index: Task 65.1's short level-1 pool has only 2 levels (2842357-g2-2807-vulcan-home 0.86, 2911104-g1-2337-blaber-pit 0.98) and the 60-day test picked 2911104-g2-2325-blaber-pit (ghost rate 0.1): the pool must keep 3 by relaxing in this order: the arrival limit (to 36 s), then the "at most 2 sights near the route's end" limit (to 3, then 4), never the ghost rate; and the fallback must never pick a level under the ghost rate. (b) The Playwright failures (likely the same broken module in the page or the server replay, which answered 400 "the server replays the run"):
sed: -e expression #1, char 19: Unmatched ) or \)
Fix code or tests, keeping each test's meaning.

## Task 67: three things after Task 66

1. Only two levels pass Task 65.1's short-and-clear rule with the ghost rate even fully relaxed: 2842357-g2-2807-vulcan-home (0.86) and 2911104-g1-2337-blaber-pit (0.98). Decision (the lead's): level 1 alternates between the levels that qualify, with a minimum pool of 2 (never the same level two days running); only if fewer than 2 qualify does the old fallback apply, and it still never picks a level under the ghost rate. Update GHOST_POOL_MIN, daily.ts and the tests in tests/daily.test.ts ("chooses level 1 by the ghost", "keeps at least three levels to open on") and tests/guide-route.test.ts to 2, and the README sentence about level 1 to say it alternates between two short, clear levels.
2. tests/sights.test.ts "the booth play camera > keeps the eased camera on the map at its own span, the runner on the screen": "case 33: the runner on the screen: expected false to be true". Task 65.4 (keep the runner out from under HUD panels) or 65.2's framing pushes the runner off screen in that case; fix so the runner is always on screen and out from under the HUD (shift, then zoom out if both cannot hold).
3. tests/e2e/booth.spec.ts:2061 "the goal arrow points at the goal ... in the flat and the slab view": "2825047-g2-2618-zven-pit camera at level start: on the goal's side: expected > 0, received -85753.99". Task 65.3's start-of-level fix still points away on this level at the start; fix it.

## Task 68: two unit tests after Task 67

Task 68: two unit tests after Task 67 (everything else passes: pytest 104, vitest 1058 of 1060, Playwright 210 of 211 with 1 skipped, the Docker image builds). tests/guide.test.ts "the play camera keeps the light and the ghost out from under the HUD": "never pushes the runner off the screen, at any span, anywhere on the map" (case 48: "nothing under a panel, left alone": the camera moved although nothing was under a panel) and "the runner and the ghost under the TIME panel at the map's top-right: both clear, HUD_GAP below it" (expected 12500, received 12450):
FAIL  tests/guide.test.ts > the play camera keeps the light and the ghost out from under the HUD > the runner and the ghost under the TIME panel at the map's top-right: both clear, HUD_GAP below it, the camera moved up only
AssertionError: expected 12450 to be 12500 // Object.is equality

- Expected
+ Received

- 12500
+ 12450

 ❯ tests/guide.test.ts:330:18
--
 FAIL  tests/guide.test.ts > the play camera keeps the light and the ghost out from under the HUD > never pushes the runner off the screen, at any span, anywhere on the map
AssertionError: case 48: nothing under a panel, left alone: expected { cx: 5996.999056365553, …(2) } to deeply equal { cx: 5996.999056365553, …(2) }

- Expected
+ Received

  Object {
    "cx": 5996.999056365553,
-   "cy": 2576.8306844111066,
+   "cy": 2542.364109979642,
    "span": 5153.661368822213,
  }

--
 Test Files  1 failed | 41 passed (42)
      Tests  2 failed | 1058 passed (1060)
   Start at  05:32:21
   Duration  450.89s (transform 1.51s, setup 0ms, collect 3.51s, tests 513.41s, environment 7ms, prepare 2.61s)

MEASURE_OK
DOCKER_OK

Running 211 tests using 6 workers
Task 67.2's shift-then-zoom changed the camera where nothing is under a panel and clamps 50 units short at the map's top-right. Fix the code (no move when nothing is under a panel; the clamp may not undo the HUD gap) or the tests if they no longer match Tasks 65.4 and 67.2, and say which.

## Task 69: four judge-found bugs after Task 68

1. "The 'rewind' does not rewind time: the level clock ran 14.53 -> 15.37 -> 15.37 -> 16.3 across the catch; the runner is moved onto the route at the current time." "Idle exploit: with no input the runner stays at the start until it is seen at 15.37 s, then is placed about 3,000 units along the proven route." The rewind must go back in time: it restores the whole run (clock, enemies, runner position) to the latest moment the light was clear, at the light's own position then, never to a point on the route it did not reach. Server replay does the same. Tests: an idle runner seen at 15 s is rewound to its own earlier spot and time, never forward.
2. "A run's inputs can be re-posted under a new id and new initials." and "POST /api/scores with empty inputs returned 200 rank 4 (rescored to 0)". The server rejects a run whose inputs are empty or that scores 0, and a run whose inputs (per level) are identical to a run already on today's board (400 with a reason). Tests.
3. "The phone says 'Will the runner make it? Call it before GO.' It still accepted a MADE IT call after GO." Calls are open until 8 s into play (Task 56.6): change the phone's line to say so ("Call it in the first seconds") and close at exactly that time. Test.
4. "The same build renders the flat 2D view on some loads and the 3D slab view on others." The view must be the same on every load of a machine: decide once per device from a measured frame rate stored in localStorage, re-measured only on a slow frame streak; never flip on reload. Test.
