# Fog Runner

**Could you have made it?** Fog Runner drops you into a real Cloud9 Kia game at the second it went wrong. One small gold light on a teal table built from the map, its walls raised as graphite stone, ten real pros moving through the positions GRID recorded for them in that game. Red is what the enemy can see. Reach the goal before you are seen.

Three short levels a run, then your initials on today's board; a whole run takes about two minutes (median 124.9 s over 600 simulated casual sessions; 90% of sharp-bot sessions end within 176 s, `scripts/runlength.mjs`). Arrow keys, a gamepad or a touch screen. Made for a fan booth: readable from two metres, every screen leads back to the attract loop on its own, and a second monitor shows today's board live, with or without Wi-Fi.

Scoring: reaching the goal pays 1,000 plus 20 a second left. Still unseen when the time runs out pays up to 600 for the closest you got plus 200 for staying unseen; seen pays half the distance points, so running straight into sight never beats stopping where you would have been seen. A close call pays 25 more: passing within 60 units outside an enemy player's sight and staying unseen for the next half second (or to the end of the level) shows "CLOSE!" beside the light, once per enemy and at most 5 a level. The result screen lists them as "Close calls: N". The server replays every signed run and scores it by the same rule.

Danger is shown before it catches you. When an enemy player's or an enemy tower's sight edge is within 250 units of the light, or the enemy's recorded path brings its sight onto the light within the next second, both views draw a thin pulsing amber ring where that sight circle will be one second from now, and the light's warm halo turns a deeper red-orange. Under 100 units the ring pulses faster and a soft tick plays. The warning is only drawn and heard: the rules and the score do not use it (`danger()` in `web/src/engine.ts`). A level always opens calm: the warning, its sounds and the red screen edge come on once the light has moved or after 2 s of play, so no level starts inside an amber ring.

No press carries over from one screen to the next. After a result, the next level's intro waits for a press with no time limit, then counts down 3 s; presses during the countdown do nothing, and the level clock starts when it ends. A fan who walked off is let go: 45 s with no input anywhere in the run ends it unsigned and the booth goes back to attract. A press counts only on the screen that was showing when it came, so a press made as a screen moves on never lands on the next one (the initials open with the cursor on the first letter). An arrow still held from the level before does not steer until it is released. The initials screen ignores presses for its first half second.

## The featured level

100 Thieves vs Cloud9 Kia, game 5, LTA North Split 3, 5 September 2025. At 28:31 you stand where Loki stood. At 29:29 Quid, River, FBI and Eyla catch him; 100 Thieves end the game at 30:28. In Fog Runner you start where Loki stood at 28:31, with the other nine players moving through their recorded positions, and you have 33 seconds to reach the south pit unseen. A route exists: the level search found one that arrives in 20.4 s. In 400 runs by a casual bot, 173 made it (43%), and its winning runs passed a median 244 units from a sight edge. Of 3,640 plans that hold one arrow and then another, 17 get through (0.5%).

## How the levels are made

1. **Data.** 745 League of Legends series from GRID (1,741 games, 9,299,735 player position samples).
2. **Moments.** In 142 Cloud9 Kia games the pipeline finds the deaths that started a collapse (two more Cloud9 deaths within 45 s, or an enemy dragon, Baron, Elder or inhibitor within 60 s) and Cloud9's own Baron, Elder and Atakhan takes. Each becomes a level: start where that Cloud9 player stood, reach a pit or home before you are seen. 2,458 moments considered, 2,121 simulated, 173 finalists.
3. **Proof.** Each finalist is searched with full knowledge of the future (every enemy's real path) for a route that reaches the goal unseen. A level ships only if such a route exists; the featured level's route starts exactly at the pro's position. After every level the result screen draws that route in green, whole and on top of your path, with the start and the goal ring in view: it existed.
4. **Difficulty.** Casual, sharp and random bots play every level hundreds of times; their win rates set the tier. The casual bot steers toward the goal around the sight it can see, with heading noise and a quarter-second reaction delay; the sharp bot is the same with no noise or delay; the random bot wanders toward the goal. None of them knows where the enemies will walk next, so none is an upper bound, and the sharp bot is not always much better (on the featured level it won 122 of 200 runs, 61%, against the casual bot's 173 of 400, 43%). The upper bound is the proven route, found with every enemy's real path known.
5. **A real chase.** A level ships only if holding arrows does not clear it and the casual bot's wins pass close to a sight. The hold player holds one of the 8 arrows for t seconds and then another to the end, for every t in 0.5 s steps; a level ships only if at most 10% of those plans reach the goal unseen, and the median closest distance of the casual bot's winning runs to a sight edge is at most 300 units. Two quick openers pass on the hold rule alone, their near miss in the first 8 s being their tension. The featured level keeps Loki's game, start and goal, with its time cut from 60 s to 33 s so that the casual bot wins 25-45% of the time. `docs/tension.txt` lists every level before and after.

The game ships 36 levels from 22 real series, each with its proven route: the featured real moment, which is always level 3, and a daily pool of 35 (tier 1: 12, tier 2: 14, tier 3: 9). Before Task 23 it shipped 130; the chase gate dropped the levels a held arrow could clear or where the bot's wins never came near a sight. Everyone plays the same three levels on a given day (`web/src/daily.ts`, shared by the game, the server and `scripts/runlength.mjs`): level 1 is always a quick tier-1 level with a near miss built in: its proven route arrives in 14 s or less, the casual bot wins it at least half the time, and the route passes within 600 units of a sight edge in its first 8 s (`route_min_gap_8s` in the index, written by `pipeline/publish.py`; the target was 400, but only 2 shipped levels meet it, so the limit is 600). Level 1 changes every day; level 2 is a tier-2 level drawn from the date; level 3 is the real moment. Every number here comes from `scripts/measure.py` (output: `numbers.json`).

## Proof that it works

- `tests/parity.test.ts` replays every shipped level's proven route inside the game engine and checks it reaches the goal within one frame of the pipeline's arrival time (all 36 shipped levels).
- `pipeline/tests` (pytest): the route search, unseen routes, goal radius, tiers and the featured pick, on synthetic data.
- The server never trusts a client's score: the game sends the input of every frame, and the server replays the run through the same engine file and stores the score it computes (`tests/server.test.ts`, 99 tests, including a tampered run).
- Engine, input, touch, recording and scoreboard unit tests (vitest), and Playwright booth tests: a soak run, walk-away back to attract, the signing window, operator keys, gamepad-only and touch-only runs, a run signed in the game appearing on the second-monitor board within 2 s, the slab view checks (a lit board, every floor cell brighter than every stone top, each red ground circle within one cell of the engine's sight radius), holding each arrow from the level-1 start and three points on the line to its goal, following the gold goal arrow from the start of today's level 1 (every 0.5 s, the arrow key nearest to it) until the goal or a sight dome with no stop over 0.5 s, no two labels or HUD boxes intersecting in the first seconds of every daily level at 1920x1080, 1280x720 and 844x390 (name tags at least 14 CSS px at 1280x720 and 12 CSS px at 844x390), three 20 ms presses moving a letter three times, labels fitting a phone screen, and a press during the intro starting play. The booth soak plays 20 whole sessions in the flat view (3 in the slab view, which renders in software on CI), within 6 minutes. Task 21 added: the next intro waiting for a press, a held arrow ignored until released, a deaf first half second on the initials screen, and a boot on the sample level with no data folder. Task 17 added: a slow device falling back to the flat view within 3 s of play, one start press and then nothing ending in "Still playing?" after level 1, the signed row on TODAY'S BOARD at once with a slow server, at most 8 data requests before the attract screen, and the touch-stick knob kept 80 CSS px off the runner.
- `scripts/stuck.mjs` holds each of the 8 arrows for 5 s from every level's start and 200 floor points: on the 36 levels shipped now, 28 of 56,280 holds wedge (stuck with a way around), `docs/stuck.txt`. On the 130 levels shipped before Task 23, wedges fell from 15,646 before Task 15 to 355 before Task 22 and 144 after it; head-on stops at a long wall fell from 2,362 to 753 with Task 18: an arrow pushed head on into a long wall now slides along it toward the goal, and only a push where neither side leads nearer the goal still stops. Holds that make under one cell of headway in half a second against a block of at most 3x3 walk cells fell from 1,081 to 61 with Task 22; the 61 left all start beside a block and walk around it at full speed in their first half second.
- Walls and the way: each level gets the walking distance from every walk cell to its goal (8 neighbours over the walk grid the light moves on, built when the level loads, cached, under 50 ms). The gold goal arrow at the screen's edge, in both views, and the dashed gold line from you to the goal mark on the minimap follow that distance, so they point the way the ground goes round walls, not the straight line through them. Small obstacles are walked around as before; sight is unchanged, so sliding along a wall into a red dome is still seen. A diagonal held into a small block slides along it the way a single arrow does: of its two axis parts, the light takes the one that gets further along the held diagonal (the same rule in `pipeline/lib.py`). On the reported level (Thanatos at 26:04), holding Down+Left from the start now moves the light at least 300 units in 3 s instead of wedging it.
- The result screen's lesson never states the same time twice. When the sight that caught you and the route's arrival fall in the same second, it says what the route did instead: how long it waited before crossing, or how far it kept from that sight.
- `./ci.sh` runs all of it; `docs/ci-full.txt` is a full run with the level data present (the parity test over every shipped level included).

## The booth setup

`npm run booth` builds the game and serves it on localhost, with today's board kept in `./booth-data` so it survives a restart. Open `/` on the booth screen and `/board` on the second monitor: the board updates live as runs are signed (server-sent events), highlights the newest entry, and shows today's best score to beat. Every signed run is its own row (two fans who both sign AAA are two rows), top 10 by score, a tie listed in the order the runs were signed; a run an offline booth sends twice is stored once, by its run id. With no network at all, the board still follows the game through a browser channel on the same laptop. On the hosted version a service worker keeps the game playable if the Wi-Fi drops, and runs signed offline are sent once it is back. The shared run configurations in `.run/` ("Booth (offline)", "Board monitor", "Unit tests", "Booth tests (Playwright)") open in WebStorm, PyCharm or IntelliJ IDEA.

The views: the game draws what its film shows. The slab view (three.js) is a teal table with a light glossy coat, graphite walls with rounded tops standing exactly where the engine blocks, each enemy's sight as a red glass dome at exactly the engine's radius (clear in the middle, bright at the rim), graphite pucks with a glow under them, the runner as a pearl whose warm light lights the table, a mint goal ring that lights it too, a cool key light and a warm rim, filmic tone mapping. In play the camera sits low, about 35 degrees above the table, looking a little ahead of you; it rises (never past 30 degrees from straight down) whenever that is needed to keep the whole sight of every enemy near you on the screen. The flat 2D view uses the same colours.

Three tiers instead of a cliff: full (soft shadows, a tilt-shift focus that keeps your row sharp, up to 2 pixels per screen pixel), lite (the same look without shadows or focus, 1 pixel per screen pixel) and flat (the 2D view). The game keeps timing its own frames on the attract screen and in play: whenever the median frame of the last 3 s is slower than 1/30 s it steps down one tier, at most once every 3 s, ignoring single frames over 0.5 s, and never steps back up; a flat view that is still slow draws at a lower resolution, down to half a pixel per screen pixel. The tier lasts for that page load only (sessionStorage), so a laptop that stuttered once gets the full look again on the next load. `?view=flat` (remembered on that device until `?view=slab`) chooses the flat view by hand, `?view=slab` keeps the slab, and `?film`, used to shoot the film from the game itself on the host-stepped clock, always draws the full tier. A full-tier frame costs about 15 draw calls (walls are one geometry, pucks and domes instanced; `__fog.drawCalls()` in the test build).

The first load fetches only the index, the map, the attract level and today's three levels (at most 8 data files) and shows the attract screen as soon as its level is in; staff can fetch every level with Shift+L.

## Built with JetBrains Junie

Twenty-three of the jobs were done by Junie, JetBrains' coding agent, through the Junie CLI on this repo with Claude Opus 5.5 as its model and `.junie/AGENTS.md` as its guidelines; Tasks 14, 16 and 17 ran as tasks in JetBrains Air. Each job was a written brief in `docs/junie-tasks.md`; when CI failed after a job, Junie got the failure log and fixed it. The jobs that shaped the game:

- the slab view every fan plays in, drawn in three.js at the engine's exact sight radius (Tasks 11, 20);
- server-side replay of every signed run, the live second-monitor board and the offline booth (Task 6);
- the slide rule and the walk-around that stopped held arrows wedging (Tasks 9, 15, 18, 22);
- the result screen: the green route that existed and a one-line lesson (Tasks 8, 10);
- danger shown one second ahead, and no press carried from one screen to the next (Tasks 21, 23);
- a real chase on every level: the hold player and the tension gate (Task 23);
- the Python/TypeScript parity test that replays every shipped route in the game engine; it found arrival counted 5-21 frames late (Task 4).

`AI_SHOWCASE.md` lists every task, what it found and what failed; the logs are in `docs/junie-logs/`.

## Run it

```
npm install
pipeline/run_data.sh        # needs GRID series files; writes web/public/data
npm run build && npm start  # http://localhost:8080
npm run booth               # booth laptop: localhost only, board saved to ./booth-data
```

No GRID data? Skip `pipeline/run_data.sh`: with no `web/public/data/index.json` the game loads the one hand-made sample level in `web/public/sample/` (invented positions, not from any match; the attract screen and the HUD say "Sample level, not real match data"). `node scripts/sample.mjs` rebuilds it and checks its route still reaches the goal unseen.

## Honest limits

- Sight is a fixed radius per player and per tower; there are no wards, bushes or walls of vision.
- Tower positions are approximate.
- Player positions come from GRID samples, a few seconds apart; between two samples a player moves in a straight line, so a pro can glide where the real one turned.
- The hosted demo keeps its board on the server's own disk, which is cleared when the server restarts; a booth run with `npm run booth` keeps it in `./booth-data`.

## Licence and data

Fog Runner is a free, non-commercial fan game. Code: MIT (see LICENSE). Fonts: Inter and IBM Plex Mono, SIL Open Font License. GRID data and anything derived from it are not in this repository (data licence); the game shows only the levels built from it. All art is original, and the game uses its own names for map objectives; no Riot Games art or icons are used.

Built by AI agents (Claude) run by Touko Ursin.
