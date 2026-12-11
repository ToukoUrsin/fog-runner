# Fog Runner

**Could you have made it?** Fog Runner drops you into a real Cloud9 Kia game at the second it went wrong. One small gold light on a dark stone table built from the map, ten real pros moving exactly as they did, replayed from GRID position data. Red is what the enemy can see. Reach the goal before you are seen.

Three short levels a run, then your initials on today's board; a whole run takes about two and a half minutes (median of 600 simulated casual sessions, `scripts/runlength.mjs`). Arrow keys, a gamepad or a touch screen. Made for a fan booth: readable from two metres, every screen leads back to the attract loop on its own, and a second monitor shows today's board live, with or without Wi-Fi.

Scoring: reaching the goal pays 1,000 plus 20 a second left. Still unseen when the time runs out pays up to 600 for the closest you got plus 200 for staying unseen; seen pays half the distance points, so running straight into sight never beats stopping where you would have been seen. A close call pays 25 more: passing within 60 units outside an enemy player's sight and staying unseen for the next half second (or to the end of the level) shows "CLOSE!" beside the light, once per enemy and at most 5 a level. The result screen lists them as "Close calls: N". The server replays every signed run and scores it by the same rule.

## The featured level

100 Thieves vs Cloud9 Kia, game 5, LTA North Split 3, 5 September 2025. At 28:31 you stand where Loki stood. At 29:29 Quid, River, FBI and Eyla catch him; 100 Thieves end the game at 30:28. In Fog Runner you start where Loki stood at 28:31, with the other nine players moving as they really did, and you have 60 seconds to reach the south pit unseen. A route exists: the level search found one that arrives in 20.4 s. In 400 runs by a casual bot, 28% made it.

## How the levels are made

1. **Data.** 745 League of Legends series from GRID (1,741 games, 9,299,735 player position samples).
2. **Moments.** In 142 Cloud9 Kia games the pipeline finds the deaths that started a collapse (two more Cloud9 deaths within 45 s, or an enemy dragon, Baron, Elder or inhibitor within 60 s) and Cloud9's own Baron, Elder and Atakhan takes. Each becomes a level: start where that Cloud9 player stood, reach a pit or home before you are seen. 2,458 moments considered, 2,121 simulated, 173 finalists.
3. **Proof.** Each finalist is searched with full knowledge of the future (every enemy's real path) for a route that reaches the goal unseen. A level ships only if such a route exists; the featured level's route starts exactly at the pro's position. When you are caught, the result screen draws that route in green: it existed.
4. **Difficulty.** Casual, sharp and random bots play every level hundreds of times; their win rates set the tier. The casual bot steers toward the goal around the sight it can see, with heading noise and a quarter-second reaction delay; the sharp bot is the same with no noise or delay; the random bot wanders toward the goal. None of them knows where the enemies will walk next, so none is an upper bound, and the sharp bot is not always better (on the featured level it made 28% in 200 runs, no better than the casual bot's 28% in 400). The upper bound is the proven route, found with every enemy's real path known.

The game ships 130 levels from 41 real series, each with its proven route: the featured real moment, which is always level 3, and a daily pool of 129 (tier 1: 40, tier 2: 40, tier 3: 49). Everyone plays the same three levels on a given day (`web/src/daily.ts`, shared by the game, the server and `scripts/runlength.mjs`): level 1 is always a quick tier-1 level, whose proven route arrives in 14 s or less and which the casual bot wins at least half the time, and it changes every day; level 2 is a tier-2 level drawn from the date; level 3 is the real moment. Every number here comes from `scripts/measure.py` (output: `numbers.json`).

## Proof that it works

- `tests/parity.test.ts` replays every shipped level's proven route inside the game engine and checks it reaches the goal within one frame of the pipeline's arrival time (all 130 levels).
- `pipeline/tests` (pytest): the route search, unseen routes, goal radius, tiers and the featured pick, on synthetic data.
- The server never trusts a client's score: the game sends the input of every frame, and the server replays the run through the same engine file and stores the score it computes (`tests/server.test.ts`, 93 tests, including a tampered run).
- Engine, input, touch, recording and scoreboard unit tests (vitest), and Playwright booth tests: a soak run, walk-away back to attract, the signing window, operator keys, gamepad-only and touch-only runs, a run signed in the game appearing on the second-monitor board within 2 s, the slab view checks (a lit board, every floor cell brighter than every stone top, each red ground circle within one cell of the engine's sight radius), holding each arrow from the level-1 start and three points on the line to its goal, following the gold goal arrow from the start of today's level 1 (every 0.5 s, the arrow key nearest to it) until the goal or a sight dome with no stop over 0.5 s, no two labels or HUD boxes intersecting in the first seconds of every daily level at 1920x1080, 1280x720 and 844x390 (name tags at least 14 CSS px at 1280x720), three 20 ms presses moving a letter three times, labels fitting a phone screen, and a press during the intro starting play. Task 17 added: a slow device falling back to the flat view within 3 s of play, one start press and then nothing ending in "Still playing?" after level 1, the signed row on TODAY'S BOARD at once with a slow server, at most 8 data requests before the attract screen, and the touch-stick knob kept 80 CSS px off the runner.
- `scripts/stuck.mjs` holds each of the 8 arrows for 5 s from every level's start and 200 floor points: 358 of 207,432 holds wedge (stuck with a way around), against 15,646 before Task 15; head-on stops at a long wall fell from 2,362 to 753 with Task 18: an arrow pushed head on into a long wall now slides along it toward the goal, and only a push where neither side leads nearer the goal still stops.
- Walls and the way: each level gets the walking distance from every walk cell to its goal (8 neighbours over the walk grid the light moves on, built when the level loads, cached, under 50 ms). The gold goal arrow at the screen's edge, in both views, and the dashed gold line from you to the goal mark on the minimap follow that distance, so they point the way the ground goes round walls, not the straight line through them. Small obstacles are walked around as before; sight is unchanged, so sliding along a wall into a red dome is still seen.
- `./ci.sh` runs all of it; `docs/ci-full.txt` is a full run with the level data present (the parity test over all 130 levels included).

## The booth setup

`npm run booth` builds the game and serves it on localhost, with today's board kept in `./booth-data` so it survives a restart. Open `/` on the booth screen and `/board` on the second monitor: the board updates live as runs are signed (server-sent events), highlights the newest entry, and shows today's best score to beat. With no network at all, the board still follows the game through a browser channel on the same laptop. On the hosted version a service worker keeps the game playable if the Wi-Fi drops, and runs signed offline are sent once it is back. The shared run configurations in `.run/` ("Booth (offline)", "Board monitor", "Unit tests", "Booth tests (Playwright)") open in WebStorm, PyCharm or IntelliJ IDEA.

On a weak laptop the game keeps timing its own frames on the attract screen and in play: whenever the median frame of the last second is slower than 40 ms, the stone table gives way to the flat view (remembered on that laptop), and a flat view that is still slow draws at a lower resolution, down to half a pixel per screen pixel.

The first load fetches only the index, the map, the attract level and today's three levels (at most 8 data files) and shows the attract screen as soon as its level is in; staff can fetch every level with Shift+L.

## Built with JetBrains Junie

Nineteen of the jobs were done by Junie, JetBrains' coding agent, through the Junie CLI on this repo (Tasks 14, 16 and 17 as tasks in JetBrains Air) with Claude Opus 5.5 as its model and `.junie/AGENTS.md` as its guidelines. The first four hardened the booth (scoreboard server tests, operator keys, gamepad and colour-safe sight rings, pipeline tests with a Python/TypeScript parity check). Tasks 5 and 6 changed the game itself: wall sliding in the engine and the bots, the countdown start, the signing window, touch play and original objective names (Task 5); server-side replay of every signed run, the live second-monitor board and the offline booth (Task 6); smooth wall outlines drawn from the walk mask, never more than half a cell from what really blocks you (Task 7); the result screen's green line, the route that existed, replayed from the level file (Task 8); a wider slide rule so the runner no longer sticks on small walls or in corners, one wall look and a bump cue (Task 9); and a result screen that freezes, shows the whole route and says in one line why it worked or what caught you, plus the booth guards: "Still playing?", Back kept inside the game, the last board shown offline and a touch stick (Task 10); and the slab view: the play screen drawn in three.js as a lit stone table, with walls raised exactly where the engine blocks, each enemy's sight as a red dome at the engine's radius, and the routes as glowing ribbons, while `?view=flat` keeps the 2D drawing (Task 11); wall outlines traced from the walk mask's own cells so a gap drawn open is a gap you can pass, a lighter floor, an intro that frames you and the goal, a gold arrow to an off-screen goal and a speed guard that falls back to the flat view (Task 12); an input queue so every short press counts, labels that never overlap, a phone-sized HUD and a service worker that serves any query string (Task 13); and a headless measure of how long a whole run takes, then a shorter intro a press can skip and a shorter final screen (Task 14); a held arrow that walks around small obstacles and backs out of dead ends, measured over 207,432 held arrows on every level (wedges from 15,646 to 306, Task 15); and labels placed by priority so none ever overlaps, a 34 px runner, a phone HUD that grows instead of shrinking, and "Still playing?" for a fan who walks away mid-run (Task 16); a speed guard that watches for as long as the booth runs, game time that follows the wall clock on a slow laptop, the signed row on the board at once, a first load of today's levels only and a score that never pays for running into sight (Task 17); and a goal arrow and a held arrow that follow the way the ground goes round walls (Task 18); and a quick first level every day, near misses that count as close calls, and a closer camera for the first seconds of play (Task 19). The task texts are in `docs/junie-tasks.md`, the logs in `docs/junie-logs/`, and `AI_SHOWCASE.md` lists what each task found.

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
- Player positions come from GRID samples and are interpolated between them.
- The hosted demo keeps its board on the server's own disk, which is cleared when the server restarts; a booth run with `npm run booth` keeps it in `./booth-data`.

## Licence and data

Fog Runner is a free, non-commercial fan game. Code: MIT (see LICENSE). Fonts: Inter and IBM Plex Mono, SIL Open Font License. GRID data and anything derived from it are not in this repository (data licence); the game shows only the levels built from it. All art is original, and the game uses its own names for map objectives; no Riot Games art or icons are used.

Built by AI agents (Claude) run by Touko Ursin.
