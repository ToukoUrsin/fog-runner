# Junie log, task-14b

Junie (the CLI build, connected to JetBrains Air through Air's agent protocol) with Claude Opus 5.5, run as a task in JetBrains Air on this repo. Transcript as Air's session stores it, local paths shortened.

# Session transcript

## User

Task 14, part 2 (docs/junie-tasks.md, last section). Follow .junie/AGENTS.md. scripts/runlength.mjs ran on the sandbox on this commit: casual median 157.1 s, p90 193.9 s; sharp 167.7 / 197.5; random 140.6 / 178.7 (600 sessions each). Casual p90 is over 180 s. Shorten only what is not play, as the task says: no change to level timers, levels, bots or scoring. 1. Intro card: 4.5 s to 3 s, and any arrow, pad or tap press during the intro starts the level at once (that press also moves the light). In runlength, bots still wait the whole intro. 2. Final screen 3 s to 2 s. Keep "ARROW KEY FOR NEXT" within 1 s of the result. 3. Update web/src/session.ts, tests/session.test.ts and any e2e test that waits on these times; add a vitest or e2e check that a press during the intro starts play. 4. Say in the result the new non-play seconds per session. node_modules and web/public/data are present (never commit the data). Do not run npm install, builds or tests here; list the commands to run. Commit after each working step and when done.

### Ran cat .junie/AGENTS.md; git log --oneline | head -5; git status --short; ls web/src tests tests/e2e scripts; cat web/src/session.ts

```text
# Fog Runner — guidelines for Junie

Project: an arcade game for a Cloud9 fan booth. The player is one small light on a top-down map of a five-a-side arena game and must reach a goal while the real players of a real Cloud9 Kia game move around them, replayed from GRID position data. Enemy players and towers see a fixed radius; being seen ends the run. Three levels per session, then initials and today's top 10. Arrow keys or a gamepad.

Layout
- pipeline/ (Python 3, numpy/scipy): turns GRID series files into levels. Runs on a remote machine, never needs to run locally.
- web/src/engine.ts: the rules (pure, no DOM). render.ts draws on one 1920x1080 canvas. audio.ts is WebAudio synthesis only. main.ts is the booth state machine.
- server/server.mjs: plain Node http server (no dependencies) that serves web/dist and the daily scoreboard at /api/scores.
- tests/: vitest unit tests (tests/*.test.ts), Playwright booth tests (tests/e2e).

Rules
- TypeScript strict, no framework, no runtime dependencies. Node 20+ built-ins only on the server.
- GRID data and anything derived from it (pipeline/out, web/public/data) are never committed (licence). Tests that need level data skip cleanly when it is absent.
- Original art only: no Riot names, champion art, icons or logos anywhere in the game.
- Booth first: arrow keys or a gamepad only, readable from two metres, every screen leads back to the attract loop without a key press.
- Do not run npm install, builds or tests on this machine. Write the code and the tests; say which commands to run (they run on a remote sandbox).
- Keep functions small and named plainly. No dead code, no console debugging left behind.
f8e7d09 Merge Task 14 (Junie in JetBrains Air): measured run length, attract line
06951c8 Task 14: attract line from the measured median session (numbers.json at build time); screen times shared from session.ts
439b4e8 Merge Task 12 (Junie): slab readability, no wedging, goal arrow, speed guard
16ff182 Task 14: measure whole booth sessions headless (runlength.mjs, ported pipeline bots, run_length_s in numbers)
0c08df0 Where to go: the intro frames the runner and the goal together, then eases into the follow camera; a gold edge arrow with the goal's name while it is off-screen; a lighter vignette at level start. Fix the typecheck: the speed guard's verdict is imported as speedVerdict (it clashed with the result screen's verdict)
scripts:
booth.mjs
bots.ts
film.mjs
film.sh
measure.py
runlength.mjs
shots.mjs
shots.sh
stuck.mjs

tests:
bump.test.ts
e2e
engine.test.ts
gaps.ts
guide.test.ts
labels.test.ts
lesson.test.ts
pad.test.ts
parity.test.ts
presses.test.ts
record.test.ts
route.test.ts
scores.test.ts
server.test.ts
session.test.ts
slab.test.ts
speed.test.ts
support
text.test.ts
touch.test.ts
walls.test.ts

tests/e2e:
board.spec.ts
booth.spec.ts
offline.spec.ts
slab.spec.ts
walls.spec.ts
wedge.spec.ts

web/src:
audio.ts
board.ts
bump.ts
daily.ts
engine.ts
guide.ts
hud.ts
labels.ts
lesson.ts
main.ts
offline.ts
pad.ts
presses.ts
record.ts
render.ts
route.ts
scores.ts
session.ts
slabgeo.ts
slab.ts
speed.ts
touch.ts
vite-env.d.ts
walls.ts
// How long a booth session takes, screen by screen. main.ts runs the screens with these times; scripts/runlength.mjs
// adds them to the play time of headless bot sessions. scripts/runlength.mjs imports this file as it is (Node type
// stripping): types only, no TypeScript-only syntax and no imports.

export const INTRO_S = 4.5;       // the intro counts down and starts the level by itself (a bot waits for it)
export const RESULT_PRESS_S = 3;  // a fan presses for the next level about 3 s into the result screen
export const FINAL_S = 3;         // the final score, then the initials screen by itself
export const INITIALS_S = 12;     // a fan picks three letters

// one session: each level's intro, play (seconds until it ended, the wait before the first move included) and
// result screen, then the final screen and the initials
export function sessionSeconds(playSeconds: number[]): number {
  const levels = playSeconds.reduce((sum, t) => sum + INTRO_S + t + RESULT_PRESS_S, 0);
  return levels + FINAL_S + INITIALS_S;
}

const COUNT = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five'];

// the attract screen's line from the measured median session, e.g. "Three levels · about 2 minutes"
export function runLine(levels: number, medianSeconds: number): string {
  const min = Math.round(medianSeconds / 60);
  const about = min <= 1 ? 'about a minute' : `about ${min} minutes`;
  return `${COUNT[levels] ?? String(levels)} levels · ${about}`;
}
```

```text
The bash command ran successfully and displayed the project guidelines, recent commits, repository status, directory listings, and a session source file.
```

### Ran awk '/^## /{s=$0} {print}' docs/junie-tasks.md | tail -60; cat tests/session.test.ts; grep -n "INTRO_S\|FINAL_S\|RESULT_PRESS_S\|INITIALS_S\|session" -r web/src scripts tests --include=*.ts --include=*.mjs | grep -v "^web/src/session.ts"

```text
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
// A whole booth session's length: each level's play time from the engine plus the game's own screen times
// (web/src/session.ts), as scripts/runlength.mjs adds them up. A tiny hand-made level, so no level data is needed.
import { describe, it, expect } from 'vitest';
import { Walk, NWC, SPEED, GOALR, FPS, LevelData } from '../web/src/engine';
import { sessionSeconds, runLine, INTRO_S, RESULT_PRESS_S, FINAL_S, INITIALS_S } from '../web/src/session';
import { playLevel, random } from '../scripts/bots';

const open = new Walk(new Uint8Array(NWC * NWC).fill(1));

// an empty room: no players, no towers; the goal 1500 units north of the start
function room(dur: number): LevelData {
  return {
    id: 'room', series: '0', game: 1, event: '', stage: '', date: '', teams: '', fan_team: '', opponent: '', fan_side: '',
    winner: '', game_end: '', clock_start: '0:00', t0: 0, dur, kind: 'take', goal_kind: 'pit', fan: 'Nobody',
    start: [5000, 5000], goal: [5000, 6500], moment: { t: 0, clock: '0:00' },
    players: [], towers: [], events: [], fan_path: [], stats: {}, oracle_path: null,
  };
}

describe('session length', () => {
  it('adds every level, its intro and its result screen, then the final and initials screens', () => {
    const play = [10, 20, 30];
    expect(sessionSeconds(play)).toBeCloseTo(60 + 3 * (INTRO_S + RESULT_PRESS_S) + FINAL_S + INITIALS_S, 6);
  });

  it('counts a sharp bot walking straight to the goal of a hand-made level', () => {
    const r = playLevel(room(60), open, 'sharp', random(1));
    expect(r.outcome?.kind).toBe('reached');
    const walkS = (1500 - GOALR) / SPEED;
    expect(r.outcome!.t).toBeGreaterThan(walkS - 1 / FPS);
    expect(r.outcome!.t).toBeLessThan(walkS + 2 / FPS);
    const t = r.outcome!.t;
    expect(sessionSeconds([t, t, t])).toBeCloseTo(3 * (INTRO_S + t + RESULT_PRESS_S) + FINAL_S + INITIALS_S, 6);
  });

  it('counts the whole level timer when the goal cannot be reached', () => {
    const L = room(5);
    L.goal = [5000, 14000];
    const r = playLevel(L, open, 'casual', random(2));
    expect(r.outcome?.kind).toBe('time');
    expect(r.outcome!.t).toBeCloseTo(5, 6);
    expect(sessionSeconds([r.outcome!.t])).toBeCloseTo(5 + INTRO_S + RESULT_PRESS_S + FINAL_S + INITIALS_S, 6);
  });
});

describe('the attract line', () => {
  it('says the levels and the rounded minutes', () => {
    expect(runLine(3, 130)).toBe('Three levels · about 2 minutes');
    expect(runLine(3, 155)).toBe('Three levels · about 3 minutes');
    expect(runLine(3, 70)).toBe('Three levels · about a minute');
  });
});
web/src/vite-env.d.ts:3:// the casual player's median session in seconds, from numbers.json at build time (web/vite.config.ts)
web/src/record.ts:1:// A session's input, kept so the server can replay each level through the same engine and trust only its own score.
web/src/main.ts:18:import { INTRO_S, FINAL_S, runLine } from './session';
web/src/main.ts:49:let session: { ids: string[]; levels: LevelData[]; i: number; scores: number[]; outcomes: string[]; inputs: string[] } | null = null;
web/src/main.ts:65:let sessions = 0;
web/src/main.ts:128:  await signRun({ initials: ini, levels: session!.ids, inputs: session!.inputs }, score);
web/src/main.ts:137:let starting = false;   // two presses in one frame on attract start one session, not two
web/src/main.ts:142:    session = { ids, levels: await Promise.all(ids.map(loadLevel)), i: 0, scores: [], outcomes: [], inputs: [] };
web/src/main.ts:143:    sessions++;
web/src/main.ts:148:  run = new Run(session!.levels[session!.i], walk);
web/src/main.ts:162:  if (s === 'attract') { session = null; run = null; shownRoute = null; resultView = null; keys.clear(); stopDrone(); fetchBoard(); }
web/src/main.ts:165:function total() { return session ? session.scores.reduce((a, b) => a + b, 0) : 0; }
web/src/main.ts:337:  session!.i++;
web/src/main.ts:338:  if (session!.i >= session!.levels.length) go('final');
web/src/main.ts:356:  if (state === 'intro' && stateT > INTRO_S) go('play');
web/src/main.ts:370:      session!.scores.push(run.score()); session!.outcomes.push(run.outcome.kind); session!.inputs.push(recorder.text());
web/src/main.ts:379:  if (state === 'final' && stateT > FINAL_S) go('initials');
web/src/main.ts:550:// how long a session takes, from the median measured by scripts/runlength.mjs (numbers.json, read at build time)
web/src/main.ts:589:  const tier = ['', 'ROOKIE', 'PRO', 'THE REAL MOMENT'][Math.min(3, session!.i + 1)];
web/src/main.ts:590:  text(g, `LEVEL ${session!.i + 1} / ${LEVELS_PER_RUN} · ${tier}`, W / 2, 210, 36, COL.goal, 800, 'center');
web/src/main.ts:594:  const n = Math.max(1, Math.min(3, Math.ceil(INTRO_S - stateT)));
web/src/main.ts:636:  hudAt(W, H, () => text(g, `LEVEL ${session!.i + 1}/${LEVELS_PER_RUN}   SCORE ${total()}`, W - 40, 1052, 26, COL.dim, 700, 'right', FONT.mono));
web/src/main.ts:744:  session!.levels.forEach((L, i) => text(g, `${L.teams} · G${L.game} · ${L.clock_start}   ${session!.outcomes[i] === 'reached' ? 'MADE IT' : session!.outcomes[i] === 'caught' ? 'CAUGHT' : 'TIME'}   +${session!.scores[i]}`, W / 2, 520 + i * 56, 32, COL.text, 600, 'center'));
web/src/main.ts:796:    state: () => ({ state, stateT, level: session?.i ?? -1, sessions, outcome: run?.outcome ?? null, score: total(), board: board.length, cache: cache.size, notice: noticeText(), words, route: shownRoute?.label ?? '', asking, offline: boardOffline, initials: initials.join('') }),
web/src/main.ts:813:    // start a session whose first level is this one (the day's others after it), as a fan pressing on the attract loop
scripts/runlength.mjs:1:// How long a whole booth session takes. The pipeline's casual, sharp and random bots (ported in scripts/bots.ts, not
scripts/runlength.mjs:3:// each, through web/src/engine.ts with no browser; the game's own screen times (web/src/session.ts) are added.
scripts/runlength.mjs:4:// Prints the median and p90 session length per player; --json prints them for scripts/measure.py (run_length_s).
scripts/runlength.mjs:10:import { sessionSeconds } from '../web/src/session.ts';
scripts/runlength.mjs:37:// seconds of one session: the bot plays the day's levels in order, each until it ends
scripts/runlength.mjs:38:function session(ids, kind, rand) {
scripts/runlength.mjs:39:  return sessionSeconds(ids.map(id => playLevel(level(id), walk, kind, rand).outcome.t));
scripts/runlength.mjs:56:    for (let i = 0; i < SESSIONS; i++) lengths.push(session(ids, kind, random(1 + k * 1000003 + d * 1009 + i)));
scripts/runlength.mjs:58:  out[kind] = { median: round1(median(lengths)), p90: round1(quantile(lengths, 0.9)), sessions: lengths.length };
scripts/runlength.mjs:64:  console.log(`${DAYS} days from ${FIRST_DAY}, ${SESSIONS} sessions a day per player`);
tests/session.test.ts:1:// A whole booth session's length: each level's play time from the engine plus the game's own screen times
tests/session.test.ts:2:// (web/src/session.ts), as scripts/runlength.mjs adds them up. A tiny hand-made level, so no level data is needed.
tests/session.test.ts:5:import { sessionSeconds, runLine, INTRO_S, RESULT_PRESS_S, FINAL_S, INITIALS_S } from '../web/src/session';
tests/session.test.ts:20:describe('session length', () => {
tests/session.test.ts:23:    expect(sessionSeconds(play)).toBeCloseTo(60 + 3 * (INTRO_S + RESULT_PRESS_S) + FINAL_S + INITIALS_S, 6);
tests/session.test.ts:33:    expect(sessionSeconds([t, t, t])).toBeCloseTo(3 * (INTRO_S + t + RESULT_PRESS_S) + FINAL_S + INITIALS_S, 6);
tests/session.test.ts:42:    expect(sessionSeconds([r.outcome!.t])).toBeCloseTo(5 + INTRO_S + RESULT_PRESS_S + FINAL_S + INITIALS_S, 6);
tests/e2e/booth.spec.ts:32:// may never see it: the session's levels are over once the final or the initials screen shows.
tests/e2e/booth.spec.ts:40:    expect(['intro', 'play', 'result'], 'the session is still on').toContain(s.state);
tests/e2e/booth.spec.ts:70:test('booth loop: clean reset across sessions, no leaks', async ({ page }) => {
tests/e2e/booth.spec.ts:90:  const report = { sessions: s.sessions, seconds: Math.round((Date.now() - t0) / 1000), heap_after_2: h1, heap_end: h2, heap_samples: samples, errors };
tests/e2e/booth.spec.ts:93:  expect(s.sessions).toBe(SESSIONS);
tests/e2e/booth.spec.ts:475:    await padTap(page, PAD_A);                  // A starts a session, like any arrow
```

```text
The command finished successfully, printing the latest task notes, a session test file, and matches for session-related terms, though part of the output was truncated.
```

### Ran sed -n '/^## Task 14/,$p' docs/junie-tasks.md; cat tests/session.test.ts

```text
## Task 14: a whole run in under three minutes (run in JetBrains Air)
A judge timed a run at 3 to 4 minutes; the brief asks for ideally under three.
1. Measure. Add scripts/runlength.mjs: play whole booth sessions headless through web/src/engine.ts (no browser) on the daily level sets of 60 consecutive days, with three players: the pipeline's casual, sharp and random bots ported or replayed as they are (find how pipeline/lib.py moves them; if a faithful port is too large, replay each level with the input the pipeline already stores, and say which you did). Add the game's own screen times from main.ts (intro until the first move, the result screen until a press 3 s in, the final screen, 12 s on the initials screen). Write the median and p90 session length per player to numbers.json through scripts/measure.py (key run_length_s).
2. If the casual player's p90 is over 180 s, shorten only what is not play (intro, result, final): no change to level timers, levels, bots or scoring. Keep "ARROW KEY FOR NEXT" within 1 s.
3. Attract screen: one line under the title from the measured median, e.g. "Three levels · about 2 minutes", read from a small generated file at build time, never typed in by hand.
4. Vitest for the session-length sum on a small hand-made level.
// A whole booth session's length: each level's play time from the engine plus the game's own screen times
// (web/src/session.ts), as scripts/runlength.mjs adds them up. A tiny hand-made level, so no level data is needed.
import { describe, it, expect } from 'vitest';
import { Walk, NWC, SPEED, GOALR, FPS, LevelData } from '../web/src/engine';
import { sessionSeconds, runLine, INTRO_S, RESULT_PRESS_S, FINAL_S, INITIALS_S } from '../web/src/session';
import { playLevel, random } from '../scripts/bots';

const open = new Walk(new Uint8Array(NWC * NWC).fill(1));

// an empty room: no players, no towers; the goal 1500 units north of the start
function room(dur: number): LevelData {
  return {
    id: 'room', series: '0', game: 1, event: '', stage: '', date: '', teams: '', fan_team: '', opponent: '', fan_side: '',
    winner: '', game_end: '', clock_start: '0:00', t0: 0, dur, kind: 'take', goal_kind: 'pit', fan: 'Nobody',
    start: [5000, 5000], goal: [5000, 6500], moment: { t: 0, clock: '0:00' },
    players: [], towers: [], events: [], fan_path: [], stats: {}, oracle_path: null,
  };
}

describe('session length', () => {
  it('adds every level, its intro and its result screen, then the final and initials screens', () => {
    const play = [10, 20, 30];
    expect(sessionSeconds(play)).toBeCloseTo(60 + 3 * (INTRO_S + RESULT_PRESS_S) + FINAL_S + INITIALS_S, 6);
  });

  it('counts a sharp bot walking straight to the goal of a hand-made level', () => {
    const r = playLevel(room(60), open, 'sharp', random(1));
    expect(r.outcome?.kind).toBe('reached');
    const walkS = (1500 - GOALR) / SPEED;
    expect(r.outcome!.t).toBeGreaterThan(walkS - 1 / FPS);
    expect(r.outcome!.t).toBeLessThan(walkS + 2 / FPS);
    const t = r.outcome!.t;
    expect(sessionSeconds([t, t, t])).toBeCloseTo(3 * (INTRO_S + t + RESULT_PRESS_S) + FINAL_S + INITIALS_S, 6);
  });

  it('counts the whole level timer when the goal cannot be reached', () => {
    const L = room(5);
    L.goal = [5000, 14000];
    const r = playLevel(L, open, 'casual', random(2));
    expect(r.outcome?.kind).toBe('time');
    expect(r.outcome!.t).toBeCloseTo(5, 6);
    expect(sessionSeconds([r.outcome!.t])).toBeCloseTo(5 + INTRO_S + RESULT_PRESS_S + FINAL_S + INITIALS_S, 6);
  });
});

describe('the attract line', () => {
  it('says the levels and the rounded minutes', () => {
    expect(runLine(3, 130)).toBe('Three levels · about 2 minutes');
    expect(runLine(3, 155)).toBe('Three levels · about 3 minutes');
    expect(runLine(3, 70)).toBe('Three levels · about a minute');
  });
});
```

```text
The command printed the "Task 14" section of the task brief and the contents of a session test file, which covers measuring booth session lengths and adding an attract-screen line, and the output was truncated in the middle.
```

### Searched INTRO_S|FINAL_S|RESULT_PRESS_S|INITIALS_S|'intro'|'final'|4\.5|4500|3000

```text
scripts/film.mjs [9—13]
scripts/film.mjs [35—42]
scripts/film.mjs [44—48]
scripts/shots.mjs [11—15]
server/server.mjs [28—32]
server/server.mjs [117—121]
tests/e2e/board.spec.ts [15—23]
tests/e2e/booth.spec.ts [32—43]
tests/e2e/booth.spec.ts [74—78]
tests/e2e/booth.spec.ts [97—105]
tests/e2e/booth.spec.ts [112—116]
tests/e2e/booth.spec.ts [126—130]
tests/e2e/booth.spec.ts [143—154]
tests/e2e/booth.spec.ts [163—167]
tests/e2e/booth.spec.ts [207—214]
tests/e2e/booth.spec.ts [231—238]
tests/e2e/booth.spec.ts [276—282]
tests/e2e/booth.spec.ts [295—299]
tests/e2e/booth.spec.ts [305—311]
tests/e2e/booth.spec.ts [339—343]
tests/e2e/booth.spec.ts [345—351]
tests/e2e/booth.spec.ts [361—365]
tests/e2e/booth.spec.ts [369—375]
tests/e2e/booth.spec.ts [409—416]
tests/e2e/booth.spec.ts [429—433]
tests/e2e/booth.spec.ts [471—483]
tests/e2e/booth.spec.ts [524—528]
tests/e2e/booth.spec.ts [533—540]
tests/e2e/booth.spec.ts [564—568]
tests/e2e/booth.spec.ts [598—606]
tests/e2e/offline.spec.ts [9—15]
tests/e2e/offline.spec.ts [18—22]
tests/e2e/offline.spec.ts [24—28]
tests/e2e/slab.spec.ts [10—14]
tests/e2e/slab.spec.ts [16—20]
tests/e2e/walls.spec.ts [15—21]
tests/e2e/wedge.spec.ts [8—12]
tests/e2e/wedge.spec.ts [25—31]
tests/engine.test.ts [80—88]
tests/engine.test.ts [95—99]
tests/engine.test.ts [103—107]
tests/engine.test.ts [111—118]
tests/engine.test.ts [150—157]
tests/engine.test.ts [161—165]
tests/engine.test.ts [172—176]
tests/engine.test.ts [184—188]
tests/engine.test.ts [193—197]
tests/guide.test.ts [62—66]
tests/lesson.test.ts [15—19]
tests/lesson.test.ts [48—52]
tests/lesson.test.ts [68—74]
tests/lesson.test.ts [82—89]
tests/record.test.ts [6—10]
tests/route.test.ts [14—18]
tests/route.test.ts [28—32]
tests/route.test.ts [40—45]
tests/server.test.ts [45—49]
tests/server.test.ts [302—306]
tests/server.test.ts [596—600]
tests/session.test.ts [3—7]
tests/session.test.ts [21—25]
tests/session.test.ts [31—35]
tests/session.test.ts [40—44]
tests/slab.test.ts [170—174]
web/src/board.ts [13—17]
web/src/main.ts [16—23]
web/src/main.ts [153—157]
web/src/main.ts [187—195]
web/src/main.ts [276—280]
web/src/main.ts [336—340]
web/src/main.ts [354—358]
web/src/main.ts [377—389]
web/src/main.ts [527—534]
web/src/main.ts [592—596]
web/src/render.ts [307—313]
web/src/scores.ts [12—17]
web/src/session.ts [3—16]
```

### Read web/src/main.ts

### Searched intro|final|session\.ts|INTRO|FINAL

```text
AI_SHOWCASE.md [14—18]
README.md [12—17]
docs/junie-logs/task-10.md [53—57]
docs/junie-logs/task-10.md [115—119]
docs/junie-logs/task-10b.md [146—150]
docs/junie-logs/task-10b.md [222—226]
docs/junie-logs/task-10b.md [269—278]
docs/junie-logs/task-10b.md [282—286]
docs/junie-logs/task-10b.md [293—297]
docs/junie-logs/task-10c.md [32—36]
docs/junie-logs/task-10c.md [61—65]
docs/junie-logs/task-10c.md [83—111]
docs/junie-logs/task-10c.md [113—119]
docs/junie-logs/task-11.md [76—80]
docs/junie-logs/task-11b.md [44—48]
docs/junie-logs/task-11c.md [42—46]
docs/junie-logs/task-11c.md [150—154]
docs/junie-logs/task-11c.md [175—179]
docs/junie-logs/task-11c.md [187—193]
docs/junie-logs/task-11c.md [202—206]
docs/junie-logs/task-11c.md [209—213]
docs/junie-logs/task-11d.md [42—46]
docs/junie-logs/task-11d.md [145—149]
docs/junie-logs/task-11d.md [169—173]
docs/junie-logs/task-11d.md [181—186]
docs/junie-logs/task-11d.md [194—198]
docs/junie-logs/task-11d.md [201—205]
docs/junie-logs/task-11e.md [42—46]
docs/junie-logs/task-11e.md [145—149]
docs/junie-logs/task-11e.md [169—173]
docs/junie-logs/task-11e.md [181—186]
docs/junie-logs/task-11e.md [194—198]
docs/junie-logs/task-11e.md [201—205]
docs/junie-logs/task-2.md [37—41]
docs/junie-logs/task-3.md [77—81]
docs/junie-logs/task-3.md [91—95]
docs/junie-logs/task-5.md [270—274]
docs/junie-logs/task-5.md [375—379]
docs/junie-logs/task-5.md [405—412]
docs/junie-logs/task-5.md [421—425]
docs/junie-logs/task-6.md [188—192]
docs/junie-logs/task-6b.md [24—28]
docs/junie-logs/task-6b.md [32—36]
docs/junie-logs/task-6c.md [24—28]
docs/junie-logs/task-6c.md [30—37]
docs/junie-logs/task-6c.md [42—46]
docs/junie-logs/task-9.md [251—255]
docs/junie-tasks.md [16—20]
docs/junie-tasks.md [31—37]
docs/junie-tasks.md [71—75]
docs/junie-tasks.md [85—89]
docs/junie-tasks.md [93—97]
docs/junie-tasks.md [109—114]
scripts/film.mjs [35—48]
scripts/runlength.mjs [1—5]
scripts/runlength.mjs [8—12]
scripts/runlength.mjs [65—68]
scripts/shots.mjs [17—22]
scripts/shots.mjs [45—53]
tests/e2e/board.spec.ts [13—17]
tests/e2e/board.spec.ts [19—23]
tests/e2e/booth.spec.ts [26—43]
tests/e2e/booth.spec.ts [57—61]
tests/e2e/booth.spec.ts [100—105]
tests/e2e/booth.spec.ts [116—120]
tests/e2e/booth.spec.ts [145—154]
tests/e2e/booth.spec.ts [210—214]
tests/e2e/booth.spec.ts [234—238]
tests/e2e/booth.spec.ts [278—282]
tests/e2e/booth.spec.ts [295—299]
tests/e2e/booth.spec.ts [307—311]
tests/e2e/booth.spec.ts [339—343]
tests/e2e/booth.spec.ts [347—351]
tests/e2e/booth.spec.ts [361—365]
tests/e2e/booth.spec.ts [371—375]
tests/e2e/booth.spec.ts [412—416]
tests/e2e/booth.spec.ts [474—483]
tests/e2e/booth.spec.ts [536—540]
tests/e2e/booth.spec.ts [594—598]
tests/e2e/booth.spec.ts [600—607]
tests/e2e/slab.spec.ts [7—11]
tests/e2e/slab.spec.ts [16—20]
tests/e2e/walls.spec.ts [17—21]
tests/e2e/wedge.spec.ts [27—31]
```

### Ran sed -n 1,70p scripts/runlength.mjs; for f in tests/e2e/*.spec.ts; do echo "== $f"; grep -n "intro\|final\|stateT" $f; done; sed -n 15,25p scripts/shots.mjs; sed -n 45,53p scripts/shots.mjs

```text
// How long a whole booth session takes. The pipeline's casual, sharp and random bots (ported in scripts/bots.ts, not
// replayed: the pipeline stores no bot input) play the daily three levels of DAYS consecutive days, SESSIONS times a day
// each, through web/src/engine.ts with no browser; the game's own screen times (web/src/session.ts) are added.
// Prints the median and p90 session length per player; --json prints them for scripts/measure.py (run_length_s).
// usage: node scripts/runlength.mjs [web/public/data] [--json]   (Node 22.18+, which strips the types)
import fs from 'node:fs';
import path from 'node:path';
import { Walk } from '../web/src/engine.ts';
import { pickLevels } from '../web/src/daily.ts';
import { sessionSeconds } from '../web/src/session.ts';
import { BOTS, playLevel, random } from './bots.ts';

const FIRST_DAY = '2027-01-01';   // a fixed start, so the numbers repeat run after run
const DAYS = 60;
const SESSIONS = 10;              // per player and day
const BUDGET_S = 180;             // the brief: a whole run ideally under three minutes

const args = process.argv.slice(2);
const json = args.includes('--json');
const dir = args.find(a => !a.startsWith('--')) ?? path.join('web', 'public', 'data');
if (!fs.existsSync(path.join(dir, 'index.json'))) {
  console.log(json ? 'null' : `no level data in ${dir}: nothing to measure`);
  process.exit(0);
}
const walk = new Walk(new Uint8Array(fs.readFileSync(path.join(dir, 'walk.bin'))));
const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
const levels = new Map();
const level = id => {
  if (!levels.has(id)) levels.set(id, JSON.parse(fs.readFileSync(path.join(dir, 'levels', `${id}.json`), 'utf8')));
  return levels.get(id);
};

function days() {
  const t0 = Date.parse(`${FIRST_DAY}T00:00:00Z`);
  return Array.from({ length: DAYS }, (_, i) => new Date(t0 + i * 86400000).toISOString().slice(0, 10));
}
// seconds of one session: the bot plays the day's levels in order, each until it ends
function session(ids, kind, rand) {
  return sessionSeconds(ids.map(id => playLevel(level(id), walk, kind, rand).outcome.t));
}
function quantile(xs, q) {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.max(0, Math.ceil(q * s.length) - 1)];
}
function median(xs) {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const round1 = x => Math.round(x * 10) / 10;

const out = {};
BOTS.forEach((kind, k) => {
  const lengths = [];
  days().forEach((day, d) => {
    const ids = pickLevels(index.levels, index.featured ?? null, day);
    for (let i = 0; i < SESSIONS; i++) lengths.push(session(ids, kind, random(1 + k * 1000003 + d * 1009 + i)));
  });
  out[kind] = { median: round1(median(lengths)), p90: round1(quantile(lengths, 0.9)), sessions: lengths.length };
});
const result = { first_day: FIRST_DAY, days: DAYS, ...out };

if (json) console.log(JSON.stringify(result));
else {
  console.log(`${DAYS} days from ${FIRST_DAY}, ${SESSIONS} sessions a day per player`);
  for (const kind of BOTS) console.log(`${kind.padEnd(8)} median ${String(out[kind].median).padStart(6)} s   p90 ${String(out[kind].p90).padStart(6)} s`);
  const over = out.casual.p90 > BUDGET_S;
  console.log(`casual p90 ${over ? 'is over' : 'is within'} ${BUDGET_S} s${over ? ': shorten what is not play (intro, result, final)' : ''}`);
}
== tests/e2e/board.spec.ts
15:// three levels holding one arrow, then the final screen, which moves on to initials by itself; the clock runs fast
21:    await waitState(page, 'intro');
22:    await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
28:    await page.waitForFunction(() => (window as any).__fog.state().stateT > 2.3);
== tests/e2e/booth.spec.ts
28:// attract -> three levels, played with the keys, up to the final screen. Driven by the screen the game shows, not by
30:// moved on by itself (result -> intro -> play) and start the next level early, as a real press at that moment would.
31:// The final screen lasts 3 s of game time, a single slow frame at 30x (software WebGL in the slab view), so a poll
32:// may never see it: the session's levels are over once the final or the initials screen shows.
34:const LEVELS_OVER = ['final', 'initials'];
38:  await waitState(page, 'intro');
40:    expect(['intro', 'play', 'result'], 'the session is still on').toContain(s.state);
41:    if (s.state === 'intro' && s.stateT > 0.7) { await tap(page); await settle(page); }
43:    else if (s.state === 'result' && s.stateT > 2.3) {
59:  await waitState(page, 'initials');           // the final screen moves on by itself
102:  await waitState(page, 'intro');
103:  await waitState(page, 'play', 30000);       // the intro starts the level by itself
118:    await waitState(page, 'initials', 5000);    // the final screen moves on by itself
147:    await waitState(page, 'intro');
152:    expect((await st(page)).state).toBe('intro');
153:    await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
212:    await waitState(page, 'intro');
213:    await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
236:  await waitState(page, 'intro');
237:  await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
280:    await waitState(page, 'intro');
290:      f.tick(Math.ceil((0.9 - atResult.stateT) * 60));
297:    expect(s.after.state).toBe('intro');
309:    await waitState(page, 'intro');
322:    const t = (await st(page)).stateT;
341:    expect(s.state).toBe('intro');
349:    await waitState(page, 'intro');
363:    expect((await st(page)).state).toBe('intro');
373:  await waitState(page, 'intro');
379:      if (now.state === 'result' && now.stateT > 1) { f.press('ArrowRight'); f.release('ArrowRight'); }
414:    await waitState(page, 'intro');
476:    await waitState(page, 'intro', 5000);
479:    await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
481:    await waitState(page, 'play', 2000);        // well before the intro's own start at 4.5 s
538:    await waitState(page, 'intro', 5000);
539:    await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
596:  test('labels and HUD fit the screen on the intro card and at the start of play', async ({ page }, info) => {
602:    await waitState(page, 'intro', 5000);
604:    await checkWords(page, 'intro');
605:    await page.screenshot({ path: info.outputPath('intro-844x390.png') });
== tests/e2e/offline.spec.ts
== tests/e2e/slab.spec.ts
9:// attract -> intro -> play on the film-capture clock, a second into the level
18:  await page.waitForFunction(() => (window as any).__fog.state().state === 'intro');
== tests/e2e/walls.spec.ts
19:  await page.waitForFunction(() => (window as any).__fog.state().state === 'intro');
20:  await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
== tests/e2e/wedge.spec.ts
29:  await page.waitForFunction(() => (window as any).__fog.state().state === 'intro');
30:  await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
const tick = (n) => p.evaluate((n) => window.__fog.tick(n, 60), n);
const shot = async (name) => { await p.screenshot({ path: `${out}/${name}.png` }); console.log('shot', name, await p.evaluate(() => JSON.stringify(window.__fog.state()))); };
await tick(90); await shot('01-attract');
await p.evaluate(() => window.__fog.press('ArrowUp')); await p.evaluate(() => window.__fog.release('ArrowUp'));
await tick(30); await shot('02-intro-early');
await tick(150); await shot('03-intro-late');
await tick(60);
// play level 1 by replaying the oracle path through key presses
const playLevel = async (tag) => {
  const moves = await p.evaluate(() => window.__fog.run().L.oracle_path || []);
  const key = (dx, dy) => [dx > 0 ? 'ArrowRight' : dx < 0 ? 'ArrowLeft' : null, dy > 0 ? 'ArrowUp' : dy < 0 ? 'ArrowDown' : null].filter(Boolean);
await playLevel('05-l2');
await p.evaluate(() => { window.__fog.press('ArrowUp'); window.__fog.release('ArrowUp'); });
await tick(30); await shot('06-l3-intro');
await tick(240);
await playLevel('07-l3');
await p.evaluate(() => { window.__fog.press('ArrowUp'); window.__fog.release('ArrowUp'); });
await tick(90); await shot('08-final');
await p.evaluate(() => { window.__fog.press('ArrowUp'); window.__fog.release('ArrowUp'); });
await tick(30); await shot('09-initials');
```

```text
The command ran successfully and printed the header of a run-length script, the grep results for intro, final, and state markers in the end-to-end test specs, and two excerpts from a screenshot script.
```

### Read tests/e2e/booth.spec.ts [1-380]

### Ran sed -n 14,35p scripts/film.mjs; sed -n 466,490p tests/e2e/booth.spec.ts; sed -n 530,545p tests/e2e/booth.spec.ts; sed -n 1,30p tests/e2e/slab.spec.ts; git status --short

```text
const tap = (k) => p.evaluate((k) => { window.__fog.press(k); window.__fog.release(k); }, k);
let seg = null, n = 0;
const begin = (name) => { seg = name; n = 0; fs.mkdirSync(`${out}/${name}`, { recursive: true }); };
const frame = async () => {               // one film frame = 1/30 s of game time
  await p.evaluate(() => window.__fog.tick(2, 60));
  if (seg) await p.screenshot({ path: `${out}/${seg}/f${String(++n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 });
};
const frames = async (k) => { for (let i = 0; i < k; i++) await frame(); };
const until = async (want, max = 900) => { for (let i = 0; i < max && (await st()).state !== want; i++) await frame(); };
const next = async (want) => { for (let i = 0; i < 40 && (await st()).state !== want; i++) { await tap('ArrowUp'); await frames(10); } };
const key = (dx, dy) => [dx > 0 ? 'ArrowRight' : dx < 0 ? 'ArrowLeft' : null, dy > 0 ? 'ArrowUp' : dy < 0 ? 'ArrowDown' : null].filter(Boolean);
const playOracle = async () => {
  const moves = await p.evaluate(() => window.__fog.run().L.oracle_path || []);
  for (const [dx, dy] of moves) {
    const ks = key(dx, dy);
    for (const k of ks) await p.evaluate((k) => window.__fog.press(k), k);
    await frames(7);                      // 7 engine frames a move
    for (const k of ks) await p.evaluate((k) => window.__fog.release(k), k);
    if ((await st()).state !== 'play') break;
  }
  for (let i = 0; i < 300 && (await st()).state === 'play'; i++) await frame();
};
    });
  });

  test('a pad alone plays from attract into level 1', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto('/');
    await waitState(page, 'attract', 30000);

    await padTap(page, PAD_A);                  // A starts a session, like any arrow
    await waitState(page, 'intro', 5000);
    expect((await st(page)).level).toBe(0);

    await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
    await padTap(page, PAD_RIGHT);              // the d-pad is an arrow
    await waitState(page, 'play', 2000);        // well before the intro's own start at 4.5 s
    expect((await st(page)).level).toBe(0);

    // a stick nudge inside the 0.4 dead zone does not move the light
    const before = await runnerAt(page);
    await setPad(page, { axes: [0.3, -0.3, 0, 0] });
    await page.waitForTimeout(400);
    expect(await runnerAt(page)).toEqual(before);

    // a full push steers it; try each way in case the start is against a wall

  test('taps start the game and a held finger steers the light', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto('/');
    await waitState(page, 'attract', 30000);
    await expect(page.locator('#turn')).toBeHidden();
    await page.touchscreen.tap(420, 200);
    await waitState(page, 'intro', 5000);
    await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
    await page.touchscreen.tap(420, 200);
    await waitState(page, 'play', 2000);

    const cdp = await page.context().newCDPSession(page);
    const finger = (type: string, x: number, y: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] } as any);
// The slab view on the screen: the 3D board renders, the runner is a light, a sight dome's ground circle sits at the
// engine's radius (checked by projecting the engine's own position), and ?view=flat keeps the 2D drawing.
// Runs in the "slab" Playwright project against the test build (npm run build:test); skips without level data.
import { test, expect, Page } from '@playwright/test';
import { existsSync } from 'node:fs';

test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

// attract -> intro -> play on the film-capture clock, a second into the level
async function playOnFilmClock(page: Page, url = '/') {
  await page.goto(url);
  await page.waitForFunction(() => (window as any).__fog?.state().state === 'attract', null, { timeout: 30000 });
  await page.evaluate(() => {
    const f = (window as any).__fog;
    f.manual(true);
    f.press('ArrowRight'); f.release('ArrowRight');
  });
  await page.waitForFunction(() => (window as any).__fog.state().state === 'intro');
  await page.evaluate(() => {
    const f = (window as any).__fog;
    f.tick(60);
    f.press('ArrowUp'); f.release('ArrowUp');
    f.tick(60);
  });
  expect(await page.evaluate(() => (window as any).__fog.state().state)).toBe('play');
}

test('the slab view renders: a lit board, and the runner brighter than the stone around it', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
```

```text
The command ran successfully, printing excerpts from several project files and the repository status, though part of the output was truncated.
```

### Edited web/src/session.ts +3 -2

#### web/src/session.ts

```diff
--- a/web/src/session.ts
+++ b/web/src/session.ts
@@ -2,9 +2,10 @@
 // adds them to the play time of headless bot sessions. scripts/runlength.mjs imports this file as it is (Node type
 // stripping): types only, no TypeScript-only syntax and no imports.
 
-export const INTRO_S = 4.5;       // the intro counts down and starts the level by itself (a bot waits for it)
+export const INTRO_S = 3;         // the intro counts down and starts the level by itself; a press starts it at once
+                                  // (a bot never presses: it waits the whole intro)
 export const RESULT_PRESS_S = 3;  // a fan presses for the next level about 3 s into the result screen
-export const FINAL_S = 3;         // the final score, then the initials screen by itself
+export const FINAL_S = 2;         // the final score, then the initials screen by itself
 export const INITIALS_S = 12;     // a fan picks three letters
 
 // one session: each level's intro, play (seconds until it ended, the wait before the first move included) and
```

### Edited web/src/main.ts +12 -3

#### web/src/main.ts

```diff
--- a/web/src/main.ts
+++ b/web/src/main.ts
@@ -64,6 +64,7 @@
 const keys = new Set<Dir>();
 let sessions = 0;
 let touched = false;   // any key, button or finger during the current level, its intro included
+let nudge: Dir | null = null;   // the arrow that cut the intro short: the light's first step goes that way
 
 // ---------- data ----------
 async function loadLevel(id: string): Promise<LevelData> {

@@ -148,6 +149,7 @@
   run = new Run(session!.levels[session!.i], walk);
   recorder = new Recorder();
   touched = false;
+  nudge = null;
   shownRoute = null;
   bump = null;
   cam = introCam([run.x, run.y], run.L.goal, 0);

@@ -188,7 +190,7 @@
   idleT = 0;
   if (state === 'intro' || state === 'play') touched = true;   // a fan who presses to start a level is there
   if (state === 'attract') { sfx.blip(); newSession(); return; }
-  if (state === 'intro' && stateT > 0.6) { go('play'); return; }
+  if (state === 'intro') { startNow(k); return; }
   if (state === 'result') { resultPress(); return; }
   if (state === 'final' && stateT > 1.2) { go('initials'); return; }
   if (state === 'initials') {

@@ -201,6 +203,11 @@
   }
   if (state === 'board' && stateT > 1.5) { go('attract'); }
 }
+// a press on the intro card starts the level at once; an arrow also moves the light, however short the tap
+function startNow(k: Press) {
+  nudge = k === 'a' ? null : k;
+  go('play');
+}
 function release(code: string) { const k = DIRK[code]; if (k) keys.delete(k); }
 window.addEventListener('keydown', e => {
   if (DIRK[e.code]) e.preventDefault();

@@ -237,7 +244,7 @@
   if (finger) return;
   const t = e.changedTouches[0];
   finger = { id: t.identifier, x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, farthest: 0 };
-  if (state === 'play') queuePress('a');
+  if (state === 'intro' || state === 'play') queuePress('a');   // a finger down starts the level and steers at once
 }
 function fingerOffset(e: TouchEvent): [number, number] | null {
   const t = [...e.changedTouches].find(c => c.identifier === finger?.id);

@@ -268,6 +275,7 @@
 cv.addEventListener('touchcancel', touchCancel);
 
 function held(k: Dir) { return keys.has(k) || pad.dirs.has(k) || fingerDirs.has(k); }
+function steer(k: Dir) { return held(k) || nudge === k; }
 function cue(keyWords: string, padText: string, touchText: string) { return words === 'touch' ? touchText : words === 'pad' ? padText : keyWords; }
 
 // ---------- operator keys (staff only, hidden) ----------

@@ -358,7 +366,8 @@
     acc += dt;
     while (acc >= 1 / FPS && !run.outcome) {
       acc -= 1 / FPS;
-      const dx = (held('r') ? 1 : 0) - (held('l') ? 1 : 0), dy = (held('u') ? 1 : 0) - (held('d') ? 1 : 0);
+      const dx = (steer('r') ? 1 : 0) - (steer('l') ? 1 : 0), dy = (steer('u') ? 1 : 0) - (steer('d') ? 1 : 0);
+      nudge = null;
       if (dx || dy) touched = true;
       run.step(dx, dy);
       recorder.push(dx, dy);
```

### Searched type Press

```text
web/src/presses.ts [3—7]
```

### Ran git add web/src/session.ts web/src/main.ts && git commit -q -m "Task 14: intro 3 s and any press starts the level at once (an arrow also moves the light); final screen 2 s" --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1

```text
ed2a4f7 Task 14: intro 3 s and any press starts the level at once (an arrow also moves the light); final screen 2 s
```

```text
The changes to the session and main files were committed as "Task 14," which sets the intro to 3 seconds, lets any key press start the level immediately, and shortens the final screen to 2 seconds.
```

### Edited tests/e2e/booth.spec.ts +31 -2

#### tests/e2e/booth.spec.ts

```diff
--- a/tests/e2e/booth.spec.ts
+++ b/tests/e2e/booth.spec.ts
@@ -28,7 +28,7 @@
 // attract -> three levels, played with the keys, up to the final screen. Driven by the screen the game shows, not by
 // a count of levels: at 30x one frame is up to 3 s of game time, so an arrow can land on the frame after a screen
 // moved on by itself (result -> intro -> play) and start the next level early, as a real press at that moment would.
-// The final screen lasts 3 s of game time, a single slow frame at 30x (software WebGL in the slab view), so a poll
+// The final screen lasts 2 s of game time, a single slow frame at 30x (software WebGL in the slab view), so a poll
 // may never see it: the session's levels are over once the final or the initials screen shows.
 const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
 const LEVELS_OVER = ['final', 'initials'];

@@ -299,6 +299,35 @@
   });
 });
 
+// the intro card is skippable: the first press starts the level, and an arrow tap moves the light even once released
+test.describe('intro press', () => {
+  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
+  test('an arrow on the intro card starts play at once and moves the light that way', async ({ page }) => {
+    await page.goto('/');
+    await waitState(page, 'attract', 30000);
+    await tap(page);
+    await waitState(page, 'intro');
+    const s = await page.evaluate(() => {
+      const f = (window as any).__fog;
+      f.manual(true);
+      f.tick(1);
+      const intro = f.state();
+      const from = [f.run().x, f.run().y];
+      f.press('ArrowUp'); f.release('ArrowUp');   // a tap: released before the level's first frame
+      const started = f.state();
+      f.tick(1);
+      const r = f.run();
+      return { intro, started, from, to: [r.x, r.y], t: r.t };
+    });
+    expect(s.intro.state).toBe('intro');
+    expect(s.intro.stateT).toBeLessThan(0.1);
+    expect(s.started.state).toBe('play');
+    expect(s.t).toBeGreaterThan(0);
+    expect(s.to[1], 'the light stepped up').toBeGreaterThan(s.from[1]);
+    expect(s.to[0]).toBeCloseTo(s.from[0], 6);
+  });
+});
+
 // a level that ends with no input at all asks first; the film-capture clock makes the countdown exact
 test.describe('still playing?', () => {
   test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');

@@ -478,7 +507,7 @@
 
     await page.waitForFunction(() => (window as any).__fog.state().stateT > 0.7);
     await padTap(page, PAD_RIGHT);              // the d-pad is an arrow
-    await waitState(page, 'play', 2000);        // well before the intro's own start at 4.5 s
+    await waitState(page, 'play', 2000);        // well before the intro's own start at 3 s
     expect((await st(page)).level).toBe(0);
 
     // a stick nudge inside the 0.4 dead zone does not move the light
```

### Searched export const (FPS|SPEED)|  step\(

```text
web/src/engine.ts [4—8]
web/src/engine.ts [9—13]
web/src/engine.ts [184—188]
```

### Edited tests/e2e/booth.spec.ts +15 -9

#### tests/e2e/booth.spec.ts

```diff
--- a/tests/e2e/booth.spec.ts
+++ b/tests/e2e/booth.spec.ts
@@ -312,19 +312,25 @@
       f.manual(true);
       f.tick(1);
       const intro = f.state();
-      const from = [f.run().x, f.run().y];
-      f.press('ArrowUp'); f.release('ArrowUp');   // a tap: released before the level's first frame
-      const started = f.state();
-      f.tick(1);
       const r = f.run();
-      return { intro, started, from, to: [r.x, r.y], t: r.t };
+      const from = [r.x, r.y];
+      // the arrow toward the goal, so a wall at the start is unlikely to block the step
+      const [gx, gy] = [r.L.goal[0] - r.x, r.L.goal[1] - r.y];
+      const key = Math.abs(gx) > Math.abs(gy) ? (gx > 0 ? 'ArrowRight' : 'ArrowLeft') : (gy > 0 ? 'ArrowUp' : 'ArrowDown');
+      f.press(key); f.release(key);   // a tap: released before the level's first engine frame
+      const started = f.state();
+      f.tick(4);                      // two engine frames at 30 fps
+      const to = [f.run().x, f.run().y];
+      f.tick(30);
+      const later = [f.run().x, f.run().y];
+      return { intro, started, from, to, later, goal: r.L.goal };
     });
+    const dist = (p: number[]) => Math.hypot(s.goal[0] - p[0], s.goal[1] - p[1]);
     expect(s.intro.state).toBe('intro');
-    expect(s.intro.stateT).toBeLessThan(0.1);
+    expect(s.intro.stateT, 'pressed long before the intro would end').toBeLessThan(0.1);
     expect(s.started.state).toBe('play');
-    expect(s.t).toBeGreaterThan(0);
-    expect(s.to[1], 'the light stepped up').toBeGreaterThan(s.from[1]);
-    expect(s.to[0]).toBeCloseTo(s.from[0], 6);
+    expect(dist(s.to), 'the tap moved the light toward the goal').toBeLessThan(dist(s.from));
+    expect(s.later, 'one step for one tap, then it stays').toEqual(s.to);
   });
 });
```

### Edited tests/session.test.ts +5

#### tests/session.test.ts

```diff
--- a/tests/session.test.ts
+++ b/tests/session.test.ts
@@ -23,6 +23,11 @@
     expect(sessionSeconds(play)).toBeCloseTo(60 + 3 * (INTRO_S + RESULT_PRESS_S) + FINAL_S + INITIALS_S, 6);
   });
 
+  it('keeps the screens outside play to 32 s a session: a 3 s intro, a press 3 s into each result, 2 s final, 12 s initials', () => {
+    expect([INTRO_S, RESULT_PRESS_S, FINAL_S, INITIALS_S]).toEqual([3, 3, 2, 12]);
+    expect(sessionSeconds([0, 0, 0])).toBeCloseTo(32, 6);
+  });
+
   it('counts a sharp bot walking straight to the goal of a hand-made level', () => {
     const r = playLevel(room(60), open, 'sharp', random(1));
     expect(r.outcome?.kind).toBe('reached');
```

### Edited scripts/shots.mjs +2 -2

#### scripts/shots.mjs

```diff
--- a/scripts/shots.mjs
+++ b/scripts/shots.mjs
@@ -17,8 +17,8 @@
 await tick(90); await shot('01-attract');
 await p.evaluate(() => window.__fog.press('ArrowUp')); await p.evaluate(() => window.__fog.release('ArrowUp'));
 await tick(30); await shot('02-intro-early');
-await tick(150); await shot('03-intro-late');
-await tick(60);
+await tick(120); await shot('03-intro-late');
+await tick(90);
 // play level 1 by replaying the oracle path through key presses
 const playLevel = async (tag) => {
   const moves = await p.evaluate(() => window.__fog.run().L.oracle_path || []);
```

### Searched 4\.5 ?s|intro.{0,40}(4\.5|seconds)|final screen.{0,30}3 s

```text
web/src/guide.ts [9—13]
web/src/guide.ts [37—41]
web/src/session.ts [9—13]
```

### Searched FRAME_S|EASE_S|introCam

```text
tests/guide.test.ts [2—6]
tests/guide.test.ts [12—17]
tests/guide.test.ts [31—39]
web/src/guide.ts [9—14]
web/src/guide.ts [38—43]
web/src/main.ts [15—19]
web/src/main.ts [153—157]
web/src/main.ts [394—398]
```

### Read tests/guide.test.ts

### Edited web/src/guide.ts +2 -2

#### web/src/guide.ts

```diff
--- a/web/src/guide.ts
+++ b/web/src/guide.ts
@@ -8,8 +8,8 @@
 type Pt = [number, number];
 export const FOLLOW_SPAN = 7600;           // the play camera: map units across the screen height
 export const FRAME_BOX: Box = [140, 480, W - 140, 900];   // screen area the intro frames both in (below its text band)
-export const FRAME_S = 2.2;                // intro seconds with both in frame
-export const EASE_S = 1.8;                 // then this long to ease into the follow camera
+export const FRAME_S = 1.6;                // intro seconds with both in frame
+export const EASE_S = 1.3;                 // then this long to ease into the follow camera (both within the 3 s intro)
 export const ARROW_BOX: Box = [300, 230, W - 90, H - 110];   // the arrow runs on this box's edge, clear of the HUD
 const CALM_S = 3;                          // seconds of play over which the vignette comes up to full strength
 const CALM_MIN = 0.35;                     // its strength at the very start
```

### Edited tests/guide.test.ts +2

#### tests/guide.test.ts

```diff
--- a/tests/guide.test.ts
+++ b/tests/guide.test.ts
@@ -3,6 +3,7 @@
 import { describe, it, expect } from 'vitest';
 import { introCam, frameBoth, followCam, blendCam, edgeArrow, vignetteStrength, FRAME_BOX, FRAME_S, EASE_S, ARROW_BOX, FOLLOW_SPAN } from '../web/src/guide';
 import { toScreen, W, H, Box } from '../web/src/render';
+import { INTRO_S } from '../web/src/session';
 
 const inside = ([x, y]: [number, number], [x0, y0, x1, y1]: Box, slack = 1e-6) =>
   x >= x0 - slack && x <= x1 + slack && y >= y0 - slack && y <= y1 + slack;

@@ -30,6 +31,7 @@
   });
 
   it('then lands on the follow camera before the level starts, and eases there without jumps', () => {
+    expect(FRAME_S + EASE_S).toBeLessThan(INTRO_S);
     const end = introCam(runner, goal, FRAME_S + EASE_S), follow = followCam(...runner);
     expect(end.cx).toBeCloseTo(follow.cx, 6); expect(end.cy).toBeCloseTo(follow.cy, 6); expect(end.span).toBeCloseTo(follow.span, 6);
     let last = introCam(runner, goal, FRAME_S);
```

### Ran git add web/src/guide.ts tests/guide.test.ts tests/session.test.ts tests/e2e/booth.spec.ts scripts/shots.mjs && git commit -q -m "Task 14: tests for the shorter screens (32 s outside play, an intro press starts and moves); intro camera fits the 3 s card" --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -3 && git status --short

```text
7dc208b Task 14: tests for the shorter screens (32 s outside play, an intro press starts and moves); intro camera fits the 3 s card
ed2a4f7 Task 14: intro 3 s and any press starts the level at once (an arrow also moves the light); final screen 2 s
f8e7d09 Merge Task 14 (Junie in JetBrains Air): measured run length, attract line
```

```text
The git commit for Task 14 (tests for the shorter screens and intro behavior) was created successfully, and the working tree is now clean.
```

### Ran git show --stat --format=%s ed2a4f7 7dc208b | cat; git diff HEAD --stat

```text
Task 14: intro 3 s and any press starts the level at once (an arrow also moves the light); final screen 2 s

 web/src/main.ts    | 15 ++++++++++++---
 web/src/session.ts |  5 +++--
 2 files changed, 15 insertions(+), 5 deletions(-)
Task 14: tests for the shorter screens (32 s outside play, an intro press starts and moves); intro camera fits the 3 s card

 scripts/shots.mjs       |  4 ++--
 tests/e2e/booth.spec.ts | 39 +++++++++++++++++++++++++++++++++++++--
 tests/guide.test.ts     |  2 ++
 tests/session.test.ts   |  5 +++++
 web/src/guide.ts        |  4 ++--
 5 files changed, 48 insertions(+), 6 deletions(-)
```

```text
The git history shows two Task 14 commits that shorten the intro and final screens and add related tests, with no uncommitted changes.
```

## Task result

The intro is now 3 s instead of 4.5 s and any press starts the level straight away; the final screen is 2 s instead of 3 s. Time outside play is now **32 s per session**, down from 37.5 s. Subtracting that 5.5 s from your numbers puts the casual p90 at about 188 s, so it is still over 180 s with levels, bots and scoring unchanged. That figure is arithmetic only: nothing was built or run here.

### Changes
- **`web/src/session.ts` and `web/src/main.ts` (commit `ed2a4f7`):** the times are now 3 s intro and 2 s final, so a session is 3×(3 s intro + 3 s to the result press) + 2 s final + 12 s initials = 32 s. Any arrow, pad button or tap on the intro card now starts the level on the next frame. Before, presses only counted after 0.6 s. An arrow press also moves the light one step even if released before the first frame, and a finger down now starts the level and steers. The final screen still moves on after 1.2 s on a press, and the "ARROW KEY FOR NEXT" result screen is unchanged. Bots in `runlength` never press, so they still wait the whole intro.
- **Intro camera, `web/src/guide.ts`:** the camera used to frame the light and goal for 2.2 s, then take 1.8 s to settle on the play view (4 s). With a 3 s intro it would never have settled, so it is now 1.6 s plus 1.3 s.
- **Tests (commit `7dc208b`):**
  - `tests/session.test.ts` pins the times at 3, 3, 2 and 12 s and checks a session totals 32 s outside play.
  - `tests/guide.test.ts` checks the camera settles before the intro ends.
  - New e2e test `intro press` in `tests/e2e/booth.spec.ts`: a single tap during the intro starts play at once and moves the light toward the goal by exactly one step.
  - Comment fixes in `tests/e2e/booth.spec.ts`; the `03-intro-late` screenshot in `scripts/shots.mjs` moved from 3.0 s to 2.5 s so it still lands on the intro.

### Verification
- On the sandbox: `npx vitest run`, then `npm run build:test && npx playwright test tests/e2e/booth.spec.ts`, then `node scripts/runlength.mjs` to get the new median and p90.

### Notes
- If the casual p90 needs to get under 180 s, the next candidates are the 3 s result-screen press and the 12 s initials. Both are outside play and still within the task's rule.
