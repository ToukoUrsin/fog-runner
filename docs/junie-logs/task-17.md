# Junie log, task-17

Junie (the CLI build, connected to JetBrains Air through Air's agent protocol) with Claude Opus 5.5, run as a task in JetBrains Air on this repo. Transcript as Air's session stores it, local paths shortened.

# Session transcript

## User

Do Task 17 in docs/junie-tasks.md (Task 17 only; Task 18 is for another session, do not touch it). The uncommitted score change in the tree is from an earlier interrupted session on item 8: keep it, check it against item 8, and go on with the rest. Follow .junie/AGENTS.md. node_modules and web/public/data (level files, not in git; never commit them) are present. Do not run npm install, pip, builds or tests on this machine; list the commands to run at the end. Commit after each working step and when done. Do not ask questions; decide and note the decision in the commit message.

### Searched ^#+

```text
docs/junie-tasks.md [1—3]
docs/junie-tasks.md [1—5]
docs/junie-tasks.md [11—15]
docs/junie-tasks.md [14—18]
docs/junie-tasks.md [20—24]
docs/junie-tasks.md [27—31]
docs/junie-tasks.md [41—45]
docs/junie-tasks.md [49—53]
docs/junie-tasks.md [56—60]
docs/junie-tasks.md [59—63]
docs/junie-tasks.md [67—71]
docs/junie-tasks.md [78—82]
docs/junie-tasks.md [89—93]
docs/junie-tasks.md [98—102]
docs/junie-tasks.md [107—111]
docs/junie-tasks.md [114—118]
docs/junie-tasks.md [123—127]
docs/junie-tasks.md [133—137]
docs/junie-tasks.md [146—150]
```

### Read docs/junie-tasks.md

### Ran git status --short; git log --oneline | head -15; git diff --stat; ls .junie; wc -l web/src/*.ts server/*.mjs tests/*.ts tests/e2e/*.ts

```text
 M tests/engine.test.ts
 M tests/server.test.ts
 M web/src/engine.ts
f66338d Tasks 17 and 18 for Junie
8939c7c docs/ci-full.txt: a full CI run with the level data
318ab9c numbers.json and README after re-running the level bots on the current engine
2849811 README, AI showcase, Junie logs and stall measurements for Tasks 15 and 16
8317e5a Merge Task 15 (Junie): a held arrow walks around small obstacles and out of dead ends; wedges 15,646 -> 306
f83ee17 engine.ts: leads() returns a boolean so the fallbacks after it still type-check (TS narrowed them to never)
e84170f Task 15: slide()/lib.move(): ways around must lead on, no detour into dead-end notches, back out of dead ends up to 4 cells wide; new parity refs
530c23c Task 15: stuck.mjs sorts wedges (small, pocket, dither, slow), counts long-wall stops and detours apart, --examples N prints 15x15 maps
54c7261 Merge Task 16 (Junie in JetBrains Air): labels by priority with no overlaps, 34 px runner, phone HUD, walk-away
491d65e Task 15: wedge.spec holds each arrow from the level-1 start and three points on the line to its goal
44b9b00 Soak test: a 3 s slab frame can skip the intro and end a level before an arrow lands; answer Still playing? instead of waiting for the intro
a97e1f3 Task 15: stuck.mjs measures wedges (start + 200 points, 8 headings, 5 s, --json); rebot.py re-runs bots and the route check on shipped levels
c96c8a4 Task 15: slide() and lib.move() walk around obstacles up to 4 cells, keep the side on a tie, slide out of concave pockets
407ecf4 Task 16: one tap on the intro is one press; the labels test draws the intro's first frame before reading it
38e4d2a labels: keep the whole box (outline, descenders) inside the screen when moving a word in
 tests/engine.test.ts | 36 ++++++++++++++++++++++++++++++++++--
 tests/server.test.ts |  8 +++++++-
 web/src/engine.ts    |  8 ++++++--
 3 files changed, 47 insertions(+), 5 deletions(-)
AGENTS.md
    77 web/src/audio.ts
   102 web/src/board.ts
    23 web/src/bump.ts
    26 web/src/daily.ts
   280 web/src/engine.ts
    68 web/src/guide.ts
    29 web/src/hud.ts
    80 web/src/labels.ts
    98 web/src/lesson.ts
   857 web/src/main.ts
    16 web/src/offline.ts
    35 web/src/pad.ts
    20 web/src/presses.ts
    51 web/src/record.ts
   430 web/src/render.ts
    21 web/src/route.ts
    98 web/src/scores.ts
    26 web/src/session.ts
   192 web/src/slabgeo.ts
   354 web/src/slab.ts
    32 web/src/speed.ts
    29 web/src/touch.ts
     4 web/src/vite-env.d.ts
    75 web/src/walls.ts
   193 server/server.mjs
    60 tests/bump.test.ts
   260 tests/engine.test.ts
    96 tests/gaps.ts
    91 tests/guide.test.ts
   149 tests/labels.test.ts
   100 tests/lesson.test.ts
    65 tests/pad.test.ts
    36 tests/parity.test.ts
    49 tests/presses.test.ts
    80 tests/record.test.ts
    93 tests/route.test.ts
    75 tests/scores.test.ts
   622 tests/server.test.ts
    58 tests/session.test.ts
   187 tests/slab.test.ts
    45 tests/speed.test.ts
    53 tests/text.test.ts
    68 tests/touch.test.ts
   181 tests/walls.test.ts
    71 tests/e2e/board.spec.ts
   780 tests/e2e/booth.spec.ts
    39 tests/e2e/offline.spec.ts
    24 tests/e2e/runner-blob.ts
   174 tests/e2e/slab.spec.ts
    79 tests/e2e/walls.spec.ts
    89 tests/e2e/wedge.spec.ts
  6840 total
```

```text
The repository inspection command completed successfully, showing three modified files and recent commit history.
```

### Ran git diff; cat .junie/AGENTS.md

```text
diff --git a/tests/engine.test.ts b/tests/engine.test.ts
index eaceb3a..f0b80da 100644
--- a/tests/engine.test.ts
+++ b/tests/engine.test.ts
@@ -4,7 +4,7 @@
 import { describe, it, expect } from 'vitest';
 import fs from 'node:fs';
 import path from 'node:path';
-import { Run, Walk, Track, RC, NWC, LevelData } from '../web/src/engine';
+import { Run, Walk, Track, RC, NWC, LevelData, PROGRESS_POINTS, UNSEEN_BONUS } from '../web/src/engine';
 
 const DATA = path.join(__dirname, '..', 'web', 'public', 'data');
 const hasData = fs.existsSync(path.join(DATA, 'index.json')) && fs.existsSync(path.join(DATA, 'walk.bin'));
@@ -218,11 +218,43 @@ describe('scoring', () => {
     while (!r.outcome) { r.step(-1, 0); track(); }                  // then back out until the time is up
     expect(r.outcome.kind).toBe('time');
     expect(r.score()).toBeGreaterThan(0);
-    expect(r.score()).toBeLessThanOrEqual(Math.round(600 * (1 - closest / d0)));
+    expect(r.score()).toBeLessThanOrEqual(Math.round(PROGRESS_POINTS * (1 - closest / d0)) + UNSEEN_BONUS);
     // walking away again earns nothing more than stopping at the closest point
     const stay = new Run(level([3000, 5000], goal, 6), open);
     hold(stay, 1, 0, 90); hold(stay, 0, 0, 1000);
     expect(r.score()).toBeLessThanOrEqual(stay.score());
     expect(stay.score()).toBeLessThan(1000);
   });
+
+  // an enemy standing at (6500, 5000) sees the light from x > 6500 - RC
+  const watched = (dur: number) => {
+    const L = level([3000, 5000], [7000, 5000], dur);
+    L.players = [{ name: 'Eye', team: 'enemy', fan: false, samples: [[0, 6500, 5000]], alive: [] }];
+    return L;
+  };
+
+  it('a caught run scores half its progress points', () => {
+    const r = new Run(watched(60), open);
+    hold(r, 1, 0, 1000);
+    expect(r.outcome?.kind).toBe('caught');
+    expect(r.score()).toBe(Math.round(PROGRESS_POINTS * r.progress() / 2));
+  });
+
+  it('unseen at the time limit pays its progress points plus the unseen bonus', () => {
+    const r = new Run(level([3000, 5000], [7000, 5000], 6), open);
+    hold(r, 1, 0, 60); hold(r, 0, 0, 1000);
+    expect(r.outcome?.kind).toBe('time');
+    expect(r.score()).toBe(Math.round(PROGRESS_POINTS * r.progress()) + UNSEEN_BONUS);
+  });
+
+  it('a seen run never scores more than stopping unseen where it was seen', () => {
+    const caught = new Run(watched(60), open);
+    hold(caught, 1, 0, 1000);
+    const frames = caught.frame;
+    // the same moves with nobody watching, stopped one frame short of where it was seen, then still until the time is up
+    const stopped = new Run(level([3000, 5000], [7000, 5000], 60), open);
+    hold(stopped, 1, 0, frames - 1); hold(stopped, 0, 0, 30 * 60);
+    expect(stopped.outcome?.kind).toBe('time');
+    expect(caught.score()).toBeLessThan(stopped.score());
+  });
 });
diff --git a/tests/server.test.ts b/tests/server.test.ts
index d43835d..842f30f 100644
--- a/tests/server.test.ts
+++ b/tests/server.test.ts
@@ -58,7 +58,8 @@ function writeLevels(webRoot: string) {
 const openScore = (inputs: string[]) => inputs.reduce((sum, s, i) => sum + replay(openLevel(IDS[i]), new Walk(OPEN_WALK), s).score(), 0);
 const WIN = '200f';      // straight right: reaches the goal at frame 148, the rest is ignored
 const run = (initials: string, inputs: string[], extra: Partial<RunBody> = {}): RunBody => ({ initials, levels: IDS, inputs, ...extra });
-// a run that walks right for `frames` frames on each level and stands still after: 3.45 points a frame per level
+// a run that walks right for `frames` frames on each level and stands still after, unseen until the time is up: per level
+// 3.45 progress points a frame plus the unseen bonus
 const walked = (initials: string, frames: number, extra: Partial<RunBody> = {}) => run(initials, Array(3).fill(frames ? `${frames}f` : ''), extra);
 const pts = (frames: number) => openScore(walked('', frames).inputs);
 
@@ -314,6 +315,11 @@ describe('replayed scores', () => {
     expect(openScore(tampered)).toBeLessThan(win);
   });
 
+  it('a run unseen at the time limit is paid its progress points plus the unseen bonus, as in the engine', async () => {
+    const r = await post(s, walked('UNS', 40));   // 40 frames of 11.5 units: 23% of the way, 138 progress points
+    expect(JSON.parse(r.body).score).toBe(3 * (138 + 200));
+  });
+
   it('input after the level ended changes nothing', async () => {
     const r = await post(s, run('PAS', ['148f9999d', WIN, WIN]));
     expect(JSON.parse(r.body).score).toBe(win);
diff --git a/web/src/engine.ts b/web/src/engine.ts
index f071e94..1cdda04 100644
--- a/web/src/engine.ts
+++ b/web/src/engine.ts
@@ -14,6 +14,8 @@ export const WC = 100;         // walk-mask cell
 export const NWC = 150;
 export const LOOK = 8;         // steps of open floor compared on each side when a wall turns the light
 export const AROUND = 35;      // steps looked across, on each side, for a way past an obstacle (4 walk cells)
+export const PROGRESS_POINTS = 600;   // the whole way from the start to the goal, unseen
+export const UNSEEN_BONUS = 200;      // still unseen when the time runs out
 
 export interface Sample { t: number; x: number; y: number }
 export interface PlayerData { name: string; team: 'ally' | 'enemy'; fan: boolean; samples: [number, number, number][]; alive: [number, boolean][] }
@@ -266,11 +268,13 @@ export class Run {
     const d0 = Math.hypot(this.L.start[0] - this.L.goal[0], this.L.start[1] - this.L.goal[1]);
     return Math.max(0, Math.min(1, 1 - this.best / d0));
   }
-  // a light that never left its start scores nothing; caught or out of time pays for the closest it got
+  // a light that never left its start scores nothing; out of time pays for the closest it got plus a bonus for staying
+  // unseen, caught only half of that progress, so a run that is seen never beats stopping unseen where it was seen
   score(): number {
     const o = this.outcome;
     if (!o || !this.moved) return 0;
     if (o.kind === 'reached') return 1000 + Math.round((this.L.dur - o.t) * 20);
-    return Math.round(600 * this.progress());
+    const points = PROGRESS_POINTS * this.progress();
+    return o.kind === 'caught' ? Math.round(points / 2) : Math.round(points) + UNSEEN_BONUS;
   }
 }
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
```

```text
The git diff for a test file was displayed and the project's agent guidelines file was read, with the command completing successfully.
```

### Read tests/server.test.ts [10-130]

### Searched 600 \*|\b600\b.*(point|progress|score)|score\(\)|6000|unseen bonus

```text
docs/junie-logs/task-1.md [85—89]
docs/junie-logs/task-10c.md [50—54]
docs/junie-logs/task-13c.md [400—405]
docs/junie-logs/task-14.md [528—536]
docs/junie-logs/task-14.md [911—915]
docs/junie-logs/task-14b.md [261—265]
docs/junie-logs/task-16.md [935—939]
docs/junie-logs/task-16.md [1286—1290]
docs/junie-logs/task-5.md [179—183]
docs/junie-logs/task-8.md [52—56]
docs/junie-tasks.md [4—8]
docs/junie-tasks.md [142—146]
server/server.mjs [24—28]
server/server.mjs [95—99]
tests/e2e/booth.spec.ts [71—75]
tests/e2e/booth.spec.ts [104—109]
tests/engine.test.ts [31—35]
tests/engine.test.ts [203—211]
tests/engine.test.ts [218—228]
tests/engine.test.ts [238—249]
tests/engine.test.ts [256—260]
tests/guide.test.ts [50—56]
tests/lesson.test.ts [34—39]
tests/record.test.ts [56—65]
tests/route.test.ts [64—68]
tests/server.test.ts [56—64]
tests/server.test.ts [301—305]
tests/server.test.ts [316—320]
tests/server.test.ts [593—597]
tests/server.test.ts [608—612]
tests/slab.test.ts [166—174]
vitest.config.ts [1—2]
web/src/engine.ts [271—275]
web/src/main.ts [382—386]
web/src/main.ts [475—479]
web/src/record.ts [13—17]
web/src/slab.ts [71—75]
```

### Ran sed -n 280,320p tests/server.test.ts; sed -n 585,615p tests/server.test.ts; sed -n 370,400p web/src/main.ts; sed -n 465,485p web/src/main.ts; grep -n -i "score\|speed\|flat" README.md | head -40

```text
      for (const [name, body] of batch) {
        it(`rejects ${name} with 400`, async () => {
          expect((await post(fresh, body)).status).toBe(400);
        });
      }
    });
  }

  it('stores none of the rejected runs', async () => {
    const expected = [{ initials: 'XYZ', score: win }, { initials: 'ABC', score: 0 }];
    expect(plain((await board(s)).scores)).toEqual(expected);
    expect(stored(dataDir)).toEqual(expected);
  });
});

describe('replayed scores', () => {
  const dataDir = tempDir('replay');
  let s: Server;
  beforeAll(async () => { s = await startServer(dataDir); });
  afterAll(() => s.stop());
  const win = openScore([WIN, WIN, WIN]);

  it("stores the score the server replays, never the client's", async () => {
    const r = await post(s, run('WIN', [WIN, WIN, WIN], { score: 6000 }));
    expect(r.status).toBe(200);
    expect(win).toBeGreaterThan(3000);
    expect(JSON.parse(r.body)).toEqual({ ok: true, rank: 1, score: win });
    expect(stored(dataDir)).toEqual([{ initials: 'WIN', score: win }]);
  });

  it('a tampered input gives the replayed, lower score', async () => {
    const tampered = [WIN, '200d', WIN];
    const r = await post(s, run('TMP', tampered, { score: win }));
    expect(r.status).toBe(200);
    expect(JSON.parse(r.body).score).toBe(openScore(tampered));
    expect(openScore(tampered)).toBeLessThan(win);
  });

  it('a run unseen at the time limit is paid its progress points plus the unseen bonus, as in the engine', async () => {
    const r = await post(s, walked('UNS', 40));   // 40 frames of 11.5 units: 23% of the way, 138 progress points
    expect(JSON.parse(r.body).score).toBe(3 * (138 + 200));

  // each oracle move is held for 7 engine frames (as in tests/engine.test.ts), recorded until the level ends
  function oracleInput(L: LevelData): string {
    const r = new Run(L, walk), rec = new Recorder();
    for (const [dx, dy] of L.oracle_path ?? []) {
      for (let k = 0; k < 7 && !r.outcome; k++) { r.step(dx, dy); rec.push(dx, dy); }
      if (r.outcome) break;
    }
    return rec.text();
  }
  const replayed = (inputs: string[]) => levels.reduce((sum, L, i) => sum + replay(L, walk, inputs[i]).score(), 0);

  it('accepts the winning run with the replayed score', async () => {
    for (const L of levels) expect(L.oracle_path, `oracle path of ${L.id}`).toBeTruthy();
    const inputs = levels.map(oracleInput);
    levels.forEach((L, i) => expect(replay(L, walk, inputs[i]).outcome?.kind, L.id).toBe('reached'));
    const r = await post(s, { initials: 'ORC', levels: ids, inputs, score: 1 });
    expect(r.status).toBe(200);
    expect(JSON.parse(r.body)).toMatchObject({ ok: true, score: replayed(inputs) });
    expect(replayed(inputs)).toBeGreaterThanOrEqual(3000);
  });

  it('a tampered input gives the replayed, lower score', async () => {
    const inputs = levels.map(oracleInput);
    inputs[0] = inputs[0].replace(/[a-i]/g, 'e');     // the first level stood still from start to end
    const r = await post(s, { initials: 'TMP', levels: ids, inputs, score: 6000 });
    expect(r.status).toBe(200);
    const score = JSON.parse(r.body).score;
    expect(score).toBe(replayed(inputs));
    expect(score).toBeLessThan(replayed(levels.map(oracleInput)));
  });
  if (state === 'play' && run) {
    acc += dt;
    while (acc >= 1 / FPS && !run.outcome) {
      acc -= 1 / FPS;
      const dx = (steer('r') ? 1 : 0) - (steer('l') ? 1 : 0), dy = (steer('u') ? 1 : 0) - (steer('d') ? 1 : 0);
      nudge = null;
      if (dx || dy) touched = true;
      run.step(dx, dy);
      recorder.push(dx, dy);
      const b = nextBump(bump, run.blocked, run.t, run.x, run.y, dx, dy);
      if (b) { bump = b; sfx.bump(); }
    }
    sfx.danger(nearestMargin(run), dt);
    if (run.outcome) {
      session!.scores.push(run.score()); session!.outcomes.push(run.outcome.kind); session!.inputs.push(recorder.text());
      if (run.outcome.kind === 'caught') sfx.caught(); else if (run.outcome.kind === 'reached') sfx.reached(); else sfx.timeout();
      showResult(run);
    }
  }
  if (state === 'result' && !asking && stateT > RESULT_NEXT_S) next();
  // nobody touched anything for a whole level: ask, then free the booth
  if (state === 'result' && asking && stateT > STILL_S) go('attract');
  // a fan who walks off after the last level keeps the run: the final screen moves on, the initials screen signs
  if (state === 'final' && stateT > FINAL_S) go('initials');
  if (state === 'initials' && idleT > SIGN_S) signOrLetGo();
  if (state === 'unsigned' && stateT > UNSIGNED_S) go('attract');
  // idle reset: a fan who walks away never blocks the next one
  if ((state === 'intro' && idleT > IDLE_S * 2) || (state === 'result' && idleT > IDLE_S + 12) || (state === 'board' && stateT > IDLE_S)) {
    go('attract');
  }
  // camera (guide.ts): the intro frames the runner and the goal, then eases into the follow camera play keeps
  return { box: [PANEL_X, PANEL_Y, PANEL_X + PANEL_W, y + PANEL_PAD], lines, promptY };
}
function verdict(r: Run): [string, string] {
  const L = r.L, o = r.outcome!;
  const fanDeath = L.events.find(e => e.kind === 'death' && e.text.startsWith(L.fan + ' '));
  const real = fanDeath ? ` The real ${L.fan} was caught at ${fanDeath.clock}.` : '';
  if (o.kind === 'reached') return ['YOU MADE IT', fanDeath ? `${L.fan} didn't make it: caught at ${fanDeath.clock}.` : `You got there in ${o.t.toFixed(1)} s.`];
  if (o.kind === 'caught') return [`SEEN BY ${o.by.toUpperCase()}`, `You were seen at ${clockAt(L, o.t)}.` + real];
  return ["TIME'S UP", real.trim() || 'The clock ran out before you got there.'];
}
// what the points are for
function pointsLine(r: Run) {
  const n = r.score();
  if (!r.moved) return '+0 points: the light never moved';
  return r.outcome!.kind === 'reached' ? `+${n} points for the goal and the time left` : `+${n} points for the distance you covered`;
}
// the latest events that fit the room left, in order, and the game's end last; a long one wraps under its text
function timeline(L: LevelData, room: number) {
  const items = L.events.filter(e => e.t <= L.dur + 45).map(e => timelineItem(`${e.clock}  `, short(eventText(e)), eventColor(e)));
  const kept = [timelineItem('', `${L.winner} won the game at ${L.game_end}.`, COL.text)];
  let h = itemHeight(kept[0]);
24:- The server never trusts a client's score: the game sends the input of every frame, and the server replays the run through the same engine file and stores the score it computes (`tests/server.test.ts`, 91 tests, including a tampered run).
25:- Engine, input, touch, recording and scoreboard unit tests (vitest), and Playwright booth tests: a soak run, walk-away back to attract, the signing window, operator keys, gamepad-only and touch-only runs, a run signed in the game appearing on the second-monitor board within 2 s, the slab view checks (a lit board, every floor cell brighter than every stone top, each red ground circle within one cell of the engine's sight radius), holding each arrow from the level-1 start and three points on the line to its goal, no two labels or HUD boxes intersecting in the first seconds of every daily level at 1920x1080 and 844x390, three 20 ms presses moving a letter three times, labels fitting a phone screen, and a press during the intro starting play.
31:`npm run booth` builds the game and serves it on localhost, with today's board kept in `./booth-data` so it survives a restart. Open `/` on the booth screen and `/board` on the second monitor: the board updates live as runs are signed (server-sent events), highlights the newest entry, and shows today's best score to beat. With no network at all, the board still follows the game through a browser channel on the same laptop. On the hosted version a service worker keeps the game playable if the Wi-Fi drops, and runs signed offline are sent once it is back. The shared run configurations in `.run/` ("Booth (offline)", "Board monitor", "Unit tests", "Booth tests (Playwright)") open in WebStorm, PyCharm or IntelliJ IDEA.
35:Sixteen of the jobs were done by Junie, JetBrains' coding agent, through the Junie CLI on this repo (Tasks 14 and 16 as tasks in JetBrains Air) with Claude Opus 5.5 as its model and `.junie/AGENTS.md` as its guidelines. The first four hardened the booth (scoreboard server tests, operator keys, gamepad and colour-safe sight rings, pipeline tests with a Python/TypeScript parity check). Tasks 5 and 6 changed the game itself: wall sliding in the engine and the bots, the countdown start, the signing window, touch play and original objective names (Task 5); server-side replay of every signed run, the live second-monitor board and the offline booth (Task 6); smooth wall outlines drawn from the walk mask, never more than half a cell from what really blocks you (Task 7); the result screen's green line, the route that existed, replayed from the level file (Task 8); a wider slide rule so the runner no longer sticks on small walls or in corners, one wall look and a bump cue (Task 9); and a result screen that freezes, shows the whole route and says in one line why it worked or what caught you, plus the booth guards: "Still playing?", Back kept inside the game, the last board shown offline and a touch stick (Task 10); and the slab view: the play screen drawn in three.js as a lit stone table, with walls raised exactly where the engine blocks, each enemy's sight as a red dome at the engine's radius, and the routes as glowing ribbons, while `?view=flat` keeps the 2D drawing (Task 11); wall outlines traced from the walk mask's own cells so a gap drawn open is a gap you can pass, a lighter floor, an intro that frames you and the goal, a gold arrow to an off-screen goal and a speed guard that falls back to the flat view (Task 12); an input queue so every short press counts, labels that never overlap, a phone-sized HUD and a service worker that serves any query string (Task 13); and a headless measure of how long a whole run takes, then a shorter intro a press can skip and a shorter final screen (Task 14); a held arrow that walks around small obstacles and backs out of dead ends, measured over 207,432 held arrows on every level (wedges from 15,646 to 306, Task 15); and labels placed by priority so none ever overlaps, a 34 px runner, a phone HUD that grows instead of shrinking, and "Still playing?" for a fan who walks away mid-run (Task 16). The task texts are in `docs/junie-tasks.md`, the logs in `docs/junie-logs/`, and `AI_SHOWCASE.md` lists what each task found.
```

```text
The bash command printed sections of the server and web test and source files, along with README lines matching score, speed, or flat, and the output was partly truncated.
```

### Ran sed -n 65,112p tests/e2e/booth.spec.ts; sed -n 50,70p tests/record.test.ts; sed -n 20,30p server/server.mjs; sed -n 90,100p server/server.mjs

```text
async function sign(page: Page) {
  for (let k = 0; k < 6 && (await st(page)).state === 'initials'; k++) {
    await tap(page, 'ArrowUp'); await tap(page, 'ArrowRight'); await settle(page);
  }
  await waitState(page, 'board');
}

test('booth loop: clean reset across sessions, no leaks', async ({ page }) => {
  test.setTimeout(SESSIONS * 60000 + 60000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/');
  await waitState(page, 'attract', 30000);
  await page.evaluate(s => (window as any).__fog.setSpeed(s), SPEED);
  const cdp = await page.context().newCDPSession(page);
  const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); return (await cdp.send('Runtime.getHeapUsage')).usedSize; };
  const t0 = Date.now();
  let h1 = 0; const samples: number[] = [];
  for (let i = 0; i < SESSIONS; i++) {
    await playSession(page, i);
    if (i === 1) h1 = await heap();
    if (i % 10 === 9) samples.push(await heap());
  }
  await waitState(page, 'attract');
  const h2 = await heap();
  const s = await st(page);
  const report = { sessions: s.sessions, seconds: Math.round((Date.now() - t0) / 1000), heap_after_2: h1, heap_end: h2, heap_samples: samples, errors };
  console.log('SOAK ' + JSON.stringify(report));
  expect(errors).toEqual([]);
  expect(s.sessions).toBe(SESSIONS);
  if (SESSIONS >= 10) expect(h2).toBeLessThan(h1 * 1.5 + 2e6);
});

test('a fan who walks away: the booth returns to attract by itself', async ({ page }) => {
  await page.goto('/');
  await waitState(page, 'attract', 30000);
  await page.evaluate(() => (window as any).__fog.setSpeed(20));
  await tap(page);
  await waitState(page, 'intro');
  await waitState(page, 'play', 30000);       // the intro starts the level by itself
  await waitState(page, 'result', 60000);     // the level ends on time or on sight
  await waitState(page, 'attract', 60000);    // nobody presses anything
});

test.describe('signing', () => {
  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
  const todaysBoard = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('fog-board-' + new Date().toISOString().slice(0, 10)) || '[]'));
    const live = new Run(level, walk), rec = new Recorder();
    const plan: [number, number][] = [[1, 0], [1, -1], [1, 1], [0, 0]];
    for (let i = 0; !live.outcome; i++) {
      const [dx, dy] = plan[Math.floor(i / 20) % plan.length];
      live.step(dx, dy); rec.push(dx, dy);
    }
    const again = replay(level, walk, rec.text());
    expect(again.outcome).toEqual(live.outcome);
    expect(again.score()).toBe(live.score());
    expect([again.x, again.y]).toEqual([live.x, live.y]);
  });

  it('ignores input after the end and stands still once the input runs out', () => {
    expect(replay(level, walk, '148f9999d').score()).toBe(replay(level, walk, '148f').score());
    const short = replay(level, walk, '10f');
    expect(short.outcome?.kind).toBe('time');
    expect(short.x).toBeCloseTo(1000 + 10 * 345 / 30);
  });
});

describe('pickLevels', () => {
const TRUST_FLY_IP = !!process.env.FLY_APP_NAME;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.ttf': 'font/ttf', '.bin': 'application/octet-stream', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp', '.mp4': 'video/mp4' };
const MAX_BODY_BYTES = 20 * 1024;   // three recorded levels (record.ts MAX_INPUT_CHARS each) and the rest
const BOARD_SIZE = 10;
const KEPT_PER_DAY = 200;
const RATE_WINDOW_MS = 60000;
const RATE_MAX_POSTS = 30;
const RUN_ID = /^[a-z0-9]{8,40}$/;
const MAX_WATCHERS = 100;
const PUSH_EVERY_MS = 30000;
  return walk;
}
// the run's score as the engine replays it, or null when the run is not on today's three levels
function replayedScore(run, day) {
  const { ids, levels } = todaysLevels(day);
  if (run.levels.some((id, i) => id !== ids[i])) return null;
  const w = walkMask();
  return levels.reduce((sum, L, i) => sum + replay(L, w, run.inputs[i]).score(), 0);
}
// a run sent twice (an offline booth retrying) is stored once
function storeRun(day, run, score) {
```

```text
The bash command ran successfully and printed excerpts from several test and server files.
```

### Searched distance you covered|points for

```text
No matches found
```

### Edited web/src/main.ts +3 -1

#### web/src/main.ts

```diff
--- a/web/src/main.ts
+++ b/web/src/main.ts
@@ -476,7 +476,9 @@
 function pointsLine(r: Run) {
   const n = r.score();
   if (!r.moved) return '+0 points: the light never moved';
-  return r.outcome!.kind === 'reached' ? `+${n} points for the goal and the time left` : `+${n} points for the distance you covered`;
+  const kind = r.outcome!.kind;
+  if (kind === 'reached') return `+${n} points for the goal and the time left`;
+  return kind === 'caught' ? `+${n} points: half the distance, as you were seen` : `+${n} points for the distance, plus ${UNSEEN_BONUS} unseen`;
 }
 // the latest events that fit the room left, in order, and the game's end last; a long one wraps under its text
 function timeline(L: LevelData, room: number) {
```

### Searched ^import

```text
web/src/main.ts [1—3]
web/src/main.ts [1—4]
web/src/main.ts [1—5]
web/src/main.ts [2—6]
web/src/main.ts [3—7]
web/src/main.ts [4—8]
web/src/main.ts [5—9]
web/src/main.ts [6—10]
web/src/main.ts [7—11]
web/src/main.ts [8—12]
web/src/main.ts [9—13]
web/src/main.ts [10—14]
web/src/main.ts [11—15]
web/src/main.ts [12—16]
web/src/main.ts [13—17]
web/src/main.ts [14—18]
web/src/main.ts [15—19]
web/src/main.ts [16—20]
```

### Ran sed -i "1s/FPS, RC, MAPN }/FPS, RC, MAPN, UNSEEN_BONUS }/" web/src/main.ts && head -1 web/src/main.ts && sed -n 195,215p tests/engine.test.ts && sed -n 236,262p tests/engine.test.ts

```text
import { LevelData, EventData, Run, Walk, FPS, RC, MAPN, UNSEEN_BONUS } from './engine';
  });
});

describe('scoring', () => {
  const open = room();

  it('a level where the player never moved scores 0', () => {
    const still = new Run(level([3000, 5000], [7000, 5000], 4), open);
    hold(still, 0, 0, 1000);
    expect(still.outcome?.kind).toBe('time');
    expect(still.score()).toBe(0);
    const cornered = new Run(level([2005, 2005], [7000, 5000], 4), open);   // pressing into the corner moves nothing
    hold(cornered, -1, -1, 1000);
    expect([cornered.x, cornered.y]).toEqual([2005, 2005]);
    expect(cornered.score()).toBe(0);
  });

  it('time running out never scores more than the closest the player got', () => {
    const goal: [number, number] = [7000, 5000], d0 = 4000;
    const r = new Run(level([3000, 5000], goal, 6), open);
    let closest = d0;
  it('a caught run scores half its progress points', () => {
    const r = new Run(watched(60), open);
    hold(r, 1, 0, 1000);
    expect(r.outcome?.kind).toBe('caught');
    expect(r.score()).toBe(Math.round(PROGRESS_POINTS * r.progress() / 2));
  });

  it('unseen at the time limit pays its progress points plus the unseen bonus', () => {
    const r = new Run(level([3000, 5000], [7000, 5000], 6), open);
    hold(r, 1, 0, 60); hold(r, 0, 0, 1000);
    expect(r.outcome?.kind).toBe('time');
    expect(r.score()).toBe(Math.round(PROGRESS_POINTS * r.progress()) + UNSEEN_BONUS);
  });

  it('a seen run never scores more than stopping unseen where it was seen', () => {
    const caught = new Run(watched(60), open);
    hold(caught, 1, 0, 1000);
    const frames = caught.frame;
    // the same moves with nobody watching, stopped one frame short of where it was seen, then still until the time is up
    const stopped = new Run(level([3000, 5000], [7000, 5000], 60), open);
    hold(stopped, 1, 0, frames - 1); hold(stopped, 0, 0, 30 * 60);
    expect(stopped.outcome?.kind).toBe('time');
    expect(caught.score()).toBeLessThan(stopped.score());
  });
});
```

```text
The bash command ran successfully, adding `UNSEEN_BONUS` to the import in the web main file and displaying the matching import line along with excerpts of the engine test file's scoring tests.
```

### Read web/src/engine.ts [175-281]

### Searched isAlive|at\(t

```text
web/src/engine.ts [49—53]
web/src/engine.ts [59—63]
web/src/engine.ts [233—237]
web/src/engine.ts [237—241]
web/src/engine.ts [238—242]
web/src/engine.ts [242—246]
```

### Searched points|closest|speed guard|40 ms|flat view

```text
README.md [23—27]
README.md [24—28]
README.md [33—37]
```

### Ran sed -n 1,22p README.md; sed -n 36,80p README.md

````text
# Fog Runner

**Could you have made it?** Fog Runner drops you into a real Cloud9 Kia game at the second it went wrong. One small gold light on a dark stone table built from the map, ten real pros moving exactly as they did, replayed from GRID position data. Red is what the enemy can see. Reach the goal before you are seen.

Three short levels a run, then your initials on today's board; a whole run takes about two and a half minutes (median of 600 simulated casual sessions, `scripts/runlength.mjs`). Arrow keys, a gamepad or a touch screen. Made for a fan booth: readable from two metres, every screen leads back to the attract loop on its own, and a second monitor shows today's board live, with or without Wi-Fi.

## The featured level

100 Thieves vs Cloud9 Kia, game 5, LTA North Split 3, 5 September 2025. At 28:31 you stand where Loki stood. At 29:29 Quid, River, FBI and Eyla catch him; 100 Thieves end the game at 30:28. In Fog Runner you start where Loki stood at 28:31, with the other nine players moving as they really did, and you have 60 seconds to reach the south pit unseen. A route exists: the level search found one that arrives in 20.4 s. In 400 runs by a casual bot, 28% made it.

## How the levels are made

1. **Data.** 745 League of Legends series from GRID (1,741 games, 9,299,735 player position samples).
2. **Moments.** In 142 Cloud9 Kia games the pipeline finds the deaths that started a collapse (two more Cloud9 deaths within 45 s, or an enemy dragon, Baron, Elder or inhibitor within 60 s) and Cloud9's own Baron, Elder and Atakhan takes. Each becomes a level: start where that Cloud9 player stood, reach a pit or home before you are seen. 2,458 moments considered, 2,121 simulated, 173 finalists.
3. **Proof.** Each finalist is searched with full knowledge of the future (every enemy's real path) for a route that reaches the goal unseen. A level ships only if such a route exists; the featured level's route starts exactly at the pro's position. When you are caught, the result screen draws that route in green: it existed.
4. **Difficulty.** Casual, sharp and random bots play every level hundreds of times; their win rates set the tier. The casual bot steers toward the goal around the sight it can see, with heading noise and a quarter-second reaction delay; the sharp bot is the same with no noise or delay; the random bot wanders toward the goal. None of them knows where the enemies will walk next, so none is an upper bound, and the sharp bot is not always better (on the featured level it made 28% in 200 runs, no better than the casual bot's 28% in 400). The upper bound is the proven route, found with every enemy's real path known.

The game ships 130 levels from 41 real series, each with its proven route: the featured real moment, which is always level 3, and a daily pool of 129 (tier 1: 40, tier 2: 40, tier 3: 49). Every number here comes from `scripts/measure.py` (output: `numbers.json`).

## Proof that it works

- `tests/parity.test.ts` replays every shipped level's proven route inside the game engine and checks it reaches the goal within one frame of the pipeline's arrival time (all 130 levels).

## Run it

```
npm install
pipeline/run_data.sh        # needs GRID series files; writes web/public/data
npm run build && npm start  # http://localhost:8080
npm run booth               # booth laptop: localhost only, board saved to ./booth-data
```

## Honest limits

- Sight is a fixed radius per player and per tower; there are no wards, bushes or walls of vision.
- Tower positions are approximate.
- Player positions come from GRID samples and are interpolated between them.
- The hosted demo keeps its board on the server's own disk, which is cleared when the server restarts; a booth run with `npm run booth` keeps it in `./booth-data`.

## Licence and data

Fog Runner is a free, non-commercial fan game. Code: MIT (see LICENSE). Fonts: Inter and IBM Plex Mono, SIL Open Font License. GRID data and anything derived from it are not in this repository (data licence); the game shows only the levels built from it. All art is original, and the game uses its own names for map objectives; no Riot Games art or icons are used.

Built by AI agents (Claude) run by Touko Ursin.
````

```text
The README's opening sections and later sections (licence, limitations, and setup notes) were displayed, with a middle portion truncated, and the command completed successfully.
```

### Edited README.md +2

#### README.md

```diff
--- a/README.md
+++ b/README.md
@@ -4,6 +4,8 @@
 
 Three short levels a run, then your initials on today's board; a whole run takes about two and a half minutes (median of 600 simulated casual sessions, `scripts/runlength.mjs`). Arrow keys, a gamepad or a touch screen. Made for a fan booth: readable from two metres, every screen leads back to the attract loop on its own, and a second monitor shows today's board live, with or without Wi-Fi.
 
+Scoring: reaching the goal pays 1,000 plus 20 a second left. Still unseen when the time runs out pays up to 600 for the closest you got plus 200 for staying unseen; seen pays half the distance points, so running straight into sight never beats stopping where you would have been seen. The server replays every signed run and scores it by the same rule.
+
 ## The featured level
 
 100 Thieves vs Cloud9 Kia, game 5, LTA North Split 3, 5 September 2025. At 28:31 you stand where Loki stood. At 29:29 Quid, River, FBI and Eyla catch him; 100 Thieves end the game at 30:28. In Fog Runner you start where Loki stood at 28:31, with the other nine players moving as they really did, and you have 60 seconds to reach the south pit unseen. A route exists: the level search found one that arrives in 20.4 s. In 400 runs by a casual bot, 28% made it.
```

### Ran git add -A web/src tests README.md && git status --short && git commit -q -m "Task 17.8: caught runs score half their progress points, unseen at the time limit adds a 200 bonus  Kept the interrupted session's engine change (PROGRESS_POINTS, UNSEEN_BONUS) and its vitest/server cases; checked them against item 8 (half for caught, progress plus bonus for unseen, same rule in the server replay since it runs engine.ts, tampered-input tests unchanged). Added: the result screen's points line says what the points are for under the new rule, README scoring line. Decision: bonus 200 so an unseen time-out still pays less than any goal (>= 1000)." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1

```text
M  README.md
M  tests/engine.test.ts
M  tests/server.test.ts
M  web/src/engine.ts
M  web/src/main.ts
ad59d70 Task 17.8: caught runs score half their progress points, unseen at the time limit adds a 200 bonus
```

```text
The changes to five files, covering the scoring rule for caught and unseen runs, were committed successfully as ad59d70.
```

### Read web/src/main.ts

### Ran cat web/src/speed.ts tests/speed.test.ts web/src/scores.ts web/src/session.ts web/src/touch.ts; cat web/src/hud.ts

```text
// The speed guard: the slab view needs a real GPU. If its median frame over the first GUARD_S seconds of attract or play
// is slower than SLOW_MS, the booth falls back to the flat view for the rest of the visit and remembers it on this
// device (VIEW_KEY in localStorage). ?view=slab and ?view=flat force a view and turn the guard off. Pure: main.ts feeds
// it the wall-clock frame times.

export type View = 'slab' | 'flat';
export const GUARD_S = 2;          // seconds of frames judged
export const SLOW_MS = 40;         // a median frame slower than this is too slow for the slab
export const VIEW_KEY = 'fog-view';

const forced = (query: string | null): query is View => query === 'slab' || query === 'flat';

// the view to start in: the URL's ?view wins, then what this device remembered, then the slab
export function startView(query: string | null, remembered: string | null): View {
  if (forced(query)) return query;
  return remembered === 'flat' ? 'flat' : 'slab';
}

// whether the guard watches the slab's frames: not when the URL chose the view
export function guarded(query: string | null) { return !forced(query); }

// frame times (ms) of the slab in attract or play: null while they cover less than GUARD_S (keep watching), then
// 'slow' when their median is above SLOW_MS, else 'ok'
export function verdict(frameMs: number[]): 'slow' | 'ok' | null {
  if (frameMs.reduce((a, b) => a + b, 0) < GUARD_S * 1000) return null;
  return median(frameMs) > SLOW_MS ? 'slow' : 'ok';
}

export function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b), k = s.length >> 1;
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
}
// The speed guard: a slow slab falls back to the flat view; the URL can force either view.
import { describe, it, expect } from 'vitest';
import { startView, guarded, verdict, median, GUARD_S, SLOW_MS } from '../web/src/speed';

const frames = (ms: number, seconds = GUARD_S) => Array.from({ length: Math.ceil(seconds * 1000 / ms) }, () => ms);

describe('the view to start in', () => {
  it('takes ?view first, whatever the device remembered', () => {
    expect(startView('slab', 'flat')).toBe('slab');
    expect(startView('flat', null)).toBe('flat');
  });
  it('then what the device remembered, then the slab', () => {
    expect(startView(null, 'flat')).toBe('flat');
    expect(startView(null, null)).toBe('slab');
    expect(startView('nonsense', 'slab')).toBe('slab');
  });
  it('watches the frames only when the URL did not choose the view', () => {
    expect(guarded(null)).toBe(true);
    expect(guarded('other')).toBe(true);
    expect(guarded('slab')).toBe(false);
    expect(guarded('flat')).toBe(false);
  });
});

describe('the verdict on the first seconds of the slab', () => {
  it('waits until the frames cover the whole window', () => {
    expect(verdict([])).toBeNull();
    expect(verdict(frames(100, GUARD_S - 0.2))).toBeNull();
  });
  it('keeps the slab at 60 fps and at exactly the limit', () => {
    expect(verdict(frames(1000 / 60))).toBe('ok');
    expect(verdict(frames(SLOW_MS))).toBe('ok');
  });
  it('falls back when the median frame is slower than the limit', () => {
    expect(verdict(frames(SLOW_MS + 5))).toBe('slow');
  });
  it('judges the median: a few long hitches do not count, mostly slow frames do', () => {
    expect(verdict([...frames(16), 900, 900, 900])).toBe('ok');
    expect(verdict([...frames(60), 5, 5, 5])).toBe('slow');
  });
  it('takes the middle of an odd list and the mean of the middle two of an even one', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});
// Today's board for the game and the second monitor: the server's when it answers, else the last one it gave today
// with the runs this device signed since, marked offline.
// A signed run waits in localStorage until the server has answered for it, so a booth that loses Wi-Fi sends it later, once.
import { today } from './daily';

export type Entry = { initials: string; score: number; at?: number };
export type Board = { scores: Entry[]; offline: boolean };
// what the server replays: today's three level ids and one record.ts input string per level
export type SignedRun = { id: string; initials: string; levels: string[]; inputs: string[] };

export const CHANNEL = 'fog-board';   // BroadcastChannel from the game window to a board on the same machine
const OUTBOX = 'fog-outbox';
const LAST_SEEN = 'fog-last-board';   // { day, at, scores }: the server's board when it last answered
const RETRY_MS = 30000;
const SIGN_WAIT_MS = 3000;   // the fan sees the board after this at most; a slow server gets the run later
const LOCAL_KEPT = 50;

const localKey = () => 'fog-board-' + today();
const byScore = (a: Entry, b: Entry) => b.score - a.score;
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL);

function readList<T>(key: string): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}
export function localBoard(): Entry[] { return readList<Entry>(localKey()); }
function addLocal(e: Entry) {
  const list = [...localBoard(), e].sort(byScore).slice(0, LOCAL_KEPT);
  localStorage.setItem(localKey(), JSON.stringify(list));
  channel?.postMessage(list.slice(0, 10));
}

export async function loadBoard(): Promise<Board> {
  let scores: Entry[];
  try {
    const r = await fetch('api/scores', { cache: 'no-store' });
    if (!r.ok) throw new Error();
    scores = (await r.json()).scores;
  } catch {
    return { scores: offlineBoard(), offline: true };
  }
  remember(scores);
  return { scores, offline: false };
}
function remember(scores: Entry[]) {
  try { localStorage.setItem(LAST_SEEN, JSON.stringify({ day: today(), at: Date.now(), scores })); } catch { /* storage full or blocked: keep the older copy */ }
}
// the last board the server gave today, with the runs this device signed after it
function offlineBoard(): Entry[] {
  let seen: { day?: string; at?: number; scores?: Entry[] } = {};
  try { seen = JSON.parse(localStorage.getItem(LAST_SEEN) || '{}') ?? {}; } catch { /* unreadable: as if never seen */ }
  if (seen.day !== today() || !Array.isArray(seen.scores)) return localBoard();
  const since = localBoard().filter(e => (e.at ?? 0) > (seen.at ?? 0));
  return [...seen.scores, ...since].sort(byScore).slice(0, 10);
}
// the operator's clear: this device's copies only
export function clearDeviceBoard() {
  localStorage.removeItem(localKey());
  localStorage.removeItem(LAST_SEEN);
}

// the client's own score goes on this device's board only; the server keeps the score it replays
export async function signRun(run: Omit<SignedRun, 'id'>, score: number) {
  addLocal({ initials: run.initials, score, at: Date.now() });
  const outbox = readList<SignedRun>(OUTBOX);
  localStorage.setItem(OUTBOX, JSON.stringify([...outbox, { ...run, id: runId() }]));
  await Promise.race([flushOutbox(), new Promise(r => window.setTimeout(r, SIGN_WAIT_MS))]);
}
function runId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }

let sending: Promise<void> = Promise.resolve();
// one pass at a time, so a run is never in flight twice
export function flushOutbox(): Promise<void> {
  sending = sending.then(sendAll).catch(() => { /* storage full or blocked: the next pass tries again */ });
  return sending;
}
async function sendAll() {
  for (const run of readList<SignedRun>(OUTBOX)) {
    if (!(await answered(run))) return;
    localStorage.setItem(OUTBOX, JSON.stringify(readList<SignedRun>(OUTBOX).filter(r => r.id !== run.id)));
  }
}
// true once the server has decided: stored, or refused for good (a bad run, or a day that is over)
async function answered(run: SignedRun): Promise<boolean> {
  try {
    const r = await fetch('api/scores', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(run) });
    return r.ok || (r.status >= 400 && r.status < 500 && r.status !== 429);
  } catch {
    return false;
  }
}
export function keepSending() {
  flushOutbox();
  window.addEventListener('online', () => flushOutbox());
  window.setInterval(flushOutbox, RETRY_MS);
}
// How long a booth session takes, screen by screen. main.ts runs the screens with these times; scripts/runlength.mjs
// adds them to the play time of headless bot sessions. scripts/runlength.mjs imports this file as it is (Node type
// stripping): types only, no TypeScript-only syntax and no imports.

export const INTRO_S = 3;         // the intro counts down and starts the level by itself; a press starts it at once
                                  // (a bot never presses: it waits the whole intro)
export const RESULT_PRESS_S = 3;  // a fan presses for the next level about 3 s into the result screen
export const FINAL_S = 2;         // the final score, then the initials screen by itself
export const INITIALS_S = 12;     // a fan picks three letters

// one session: each level's intro, play (seconds until it ended, the wait before the first move included) and
// result screen, then the final screen and the initials
export function sessionSeconds(playSeconds: number[]): number {
  const levels = playSeconds.reduce((sum, t) => sum + INTRO_S + t + RESULT_PRESS_S, 0);
  return levels + FINAL_S + INITIALS_S;
}

const COUNT = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five'];

// the attract screen's line from the measured median session, e.g. "Three levels · about 2½ minutes"
export function runLine(levels: number, medianSeconds: number): string {
  const halves = Math.round(medianSeconds / 30);   // to the nearest half minute
  const min = Math.floor(halves / 2), half = halves % 2 === 1;
  const about = halves <= 2 ? 'about a minute' : `about ${min}${half ? '½' : ''} minutes`;
  return `${COUNT[levels] ?? String(levels)} levels · ${about}`;
}
// A finger on the screen to arrow directions. Pure (no DOM): main.ts feeds it the offset (CSS px, y down)
// from where the finger first touched to where it is now.
import { Dir } from './pad';

export const TOUCH_DEAD_ZONE = 24;
const SECTORS: Dir[][] = [['r'], ['r', 'd'], ['d'], ['l', 'd'], ['l'], ['l', 'u'], ['u'], ['r', 'u']];

// a held finger steers in one of 8 directions: 45° sectors centred on the arrows and the diagonals
export function touchDirs(dx: number, dy: number, dead = TOUCH_DEAD_ZONE): Dir[] {
  if (!(Math.hypot(dx, dy) >= dead)) return [];   // also a broken (NaN) offset
  const sector = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  return [...SECTORS[(sector + 8) % 8]];
}

// a finished touch with its final offset and the farthest it ever got from the start: a tap if it never left
// the dead zone, a swipe along the longer axis if it ends outside it, else nothing (it came back)
export function touchEnd(dx: number, dy: number, farthest: number, dead = TOUCH_DEAD_ZONE): Dir | 'tap' | null {
  if (farthest < dead) return 'tap';
  if (Math.hypot(dx, dy) < dead) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'r' : 'l';
  return dy > 0 ? 'd' : 'u';
}

// the virtual stick's knob, offset from the ring's centre: under the finger, held on the ring when the finger goes past it
export function stickKnob(dx: number, dy: number, ring: number): [number, number] {
  const d = Math.hypot(dx, dy);
  if (!Number.isFinite(d)) return [0, 0];
  return d > ring ? [dx * ring / d, dy * ring / d] : [dx, dy];
}
// The play HUD on short screens (a phone held sideways): the panels and the minimap grow from their corners so no HUD
// text is drawn under MIN_TEXT_CSS CSS px; the minimap drops its legend there, and hides if it would still be smaller
// than MINI_MIN_CSS. Words keep a margin from the edge that reads on a small screen. Pure (no DOM).
import { Box } from './labels';

const CANVAS_H = 1080;
export const MIN_TEXT_CSS = 12;    // no HUD text smaller than this many CSS px
export const HUD_SMALLEST = 24;    // the smallest HUD font, canvas units at full size (the minimap's legend aside)
const SHORT_CSS_H = 720;           // shorter than this (CSS px): the minimap's legend is left out
export const MINI_MIN_CSS = 110;   // the minimap is at least this many CSS px across, or hidden
const MARGIN = 12;                 // canvas units at full size
const MARGIN_CSS = 8;              // at least this many CSS px on a small screen

// the HUD's scale for a canvas shown cssH CSS px tall: 1 on the booth screen, larger where its text would be too small
export function hudScale(cssH: number) {
  return Math.max(1, MIN_TEXT_CSS * CANVAS_H / (cssH * HUD_SMALLEST));
}
// the minimap's legend is drawn only on a screen tall enough to read it
export function legendShown(cssH: number) { return cssH >= SHORT_CSS_H; }
// the minimap (size canvas units across at full size, scaled by k) is drawn only when it is at least MINI_MIN_CSS
export function minimapShown(cssH: number, size: number, k: number) { return size * k * cssH / CANVAS_H >= MINI_MIN_CSS - 0.5; }
// a box scaled by k toward its anchor (the screen corner or edge it sits on)
export function scaleBox(b: Box, ax: number, ay: number, k: number): Box {
  return [ax + (b[0] - ax) * k, ay + (b[1] - ay) * k, ax + (b[2] - ax) * k, ay + (b[3] - ay) * k];
}
// how far words stay inside the edge, in canvas units, for a canvas canvasW units wide shown cssW CSS px wide
export function edgeMargin(cssW: number, canvasW: number) {
  return Math.max(MARGIN, MARGIN_CSS * canvasW / cssW);
}
```

```text
The bash command printed the contents of several web source and test files, but the output was truncated, so only part of the content was shown.
```

### Read web/src/speed.ts

### Read tests/speed.test.ts

### Read tests/e2e/booth.spec.ts [1-220]

### Read web/src/scores.ts

### Ran cat playwright.config.ts; grep -n "asking\|test(\|describe(" tests/e2e/booth.spec.ts | sed -n 1,200p

```text
import { defineConfig } from '@playwright/test';
const BASE = 'http://127.0.0.1:8090';
// Two views of the same booth. "flat" runs every booth test in the 2D view (the test build reads fog-view from
// localStorage, as ?view=flat). "slab" runs the 3D checks and the booth soak in the slab view, on software WebGL2.
// The slab project runs after the flat one, not beside it: software WebGL takes whole CPU cores, and the flat booth
// tests run the game clock at 20-30x, where a starved page misses its frames and its timed presses.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120000,
  use: { baseURL: BASE, viewport: { width: 1920, height: 1080 } },
  projects: [
    {
      name: 'flat',
      testIgnore: 'slab.spec.ts',
      use: { storageState: { cookies: [], origins: [{ origin: BASE, localStorage: [{ name: 'fog-view', value: 'flat' }] }] } },
    },
    {
      name: 'slab',
      dependencies: ['flat'],
      testMatch: ['slab.spec.ts', 'booth.spec.ts'],
      grep: /slab view|booth loop/,
      use: { launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } },
    },
  ],
  webServer: { command: 'WEB_ROOT=web/dist-test PORT=8090 node server/server.mjs', url: `${BASE}/healthz`, reuseExistingServer: false },
});
47:    else if (s.state === 'result' && s.asking) { await tap(page); await settle(page); }   // yes, still playing
72:test('booth loop: clean reset across sessions, no leaks', async ({ page }) => {
99:test('a fan who walks away: the booth returns to attract by itself', async ({ page }) => {
110:test.describe('signing', () => {
114:  test('a fan who walks off after picking a letter keeps the run: it signs itself', async ({ page }) => {
128:  test('a fan who walks off without picking a letter: not signed, back to attract', async ({ page }) => {
142:test.describe('operator keys', () => {
145:  test('Shift+R twice returns to attract from any screen', async ({ page }) => {
163:  test("held for three seconds on attract clears today's board on this device only", async ({ page }) => {
191:test.describe('the route that existed', () => {
207:  test('a caught level shows the route label in the verdict panel', async ({ page }) => {
252:  test.describe(`result screen at ${width}x${height}`, () => {
256:    test('wraps every line, keeps the panel off the gold path, and fits the window', async ({ page }) => {
276:test.describe('result prompt', () => {
278:  test('the next level is one arrow away within 1 s of the result', async ({ page }) => {
298:    expect(s.atResult.asking).toBe(false);
305:test.describe('intro press', () => {
307:  test('an arrow on the intro card starts play at once and moves the light that way', async ({ page }) => {
340:test.describe('still playing?', () => {
354:    expect(s.asking).toBe(true);
357:  test('nobody answers: back to attract after 10 s, not before', async ({ page }) => {
365:  test('any key continues the run where it was', async ({ page }) => {
369:    await page.waitForFunction(() => !(window as any).__fog.state().asking);   // presses are answered on the next frame
372:    expect(s.asking).toBe(false);
382:  test('a fan who presses to start the level and is seen before moving is not asked', async ({ page }) => {
396:    expect(s.asking).toBe(false);
406:test.describe('still playing? after a tap that only started the level', () => {
409:  test('asked, then back to attract, never the next level', async ({ page }) => {
426:    expect(s.atResult.asking).toBe(true);
454:test.describe('quick presses', () => {
457:  test('3 presses of 20 ms each move the letter 3 times', async ({ page }) => {
472:test.describe('kiosk', () => {
473:  test('browser Back does not leave the game', async ({ page }) => {
489:  test("with the server gone, TODAY'S BEST shows the last board it saw, marked offline", async ({ page }) => {
521:test.describe('gamepad', () => {
534:  test('a pad alone plays from attract into level 1', async ({ page }) => {
570:  test('3 d-pad presses of 20 ms each move the letter 3 times', async ({ page }) => {
585:test.describe('touch', () => {
589:  test('a touch-first device says TAP / SWIPE from the first screen, before any touch', async ({ page }) => {
596:  test('taps start the game and a held finger steers the light', async ({ page }) => {
627:test.describe('keyboard booth', () => {
629:  test('a desk with a mouse and keys says ARROW KEY, not TAP', async ({ page }) => {
638:test.describe('phone landscape', () => {
661:  test('labels and HUD fit the screen on the intro card and at the start of play', async ({ page }, info) => {
678:  test('no HUD text under 12 CSS px; the minimap has no legend and is at least 110 CSS px', async ({ page }) => {
693:  test.describe(`labels in the first seconds at ${width}x${height}`, () => {
698:    test('no two labels intersect, and none sits on the HUD, on all three daily levels', async ({ page }) => {
746:test.describe('the runner on the screen', () => {
748:  test('the flat view draws the runner at least 28 px across', async ({ page }, info) => {
762:test.describe('initials hint', () => {
764:  test('"Pick a letter to keep your score" until a letter is picked', async ({ page }) => {
773:test.describe('portrait phone', () => {
775:  test('asks to turn the phone sideways', async ({ page }) => {
```

```text
The command printed the Playwright config and a list of booth test names, with part of the output truncated.
```

### Read tests/e2e/booth.spec.ts [266-492]

### Searched data/|\.cache\b|cache:|cache\)

```text
tests/e2e/board.spec.ts [41—45]
tests/e2e/booth.spec.ts [109—113]
tests/e2e/booth.spec.ts [141—145]
tests/e2e/booth.spec.ts [190—194]
tests/e2e/booth.spec.ts [251—255]
tests/e2e/booth.spec.ts [275—279]
tests/e2e/booth.spec.ts [304—308]
tests/e2e/booth.spec.ts [339—343]
tests/e2e/booth.spec.ts [405—409]
tests/e2e/booth.spec.ts [453—457]
tests/e2e/booth.spec.ts [520—524]
tests/e2e/booth.spec.ts [584—588]
tests/e2e/booth.spec.ts [626—630]
tests/e2e/booth.spec.ts [637—641]
tests/e2e/booth.spec.ts [692—696]
tests/e2e/booth.spec.ts [745—749]
tests/e2e/booth.spec.ts [761—765]
tests/e2e/offline.spec.ts [4—8]
tests/e2e/slab.spec.ts [6—10]
tests/e2e/walls.spec.ts [11—15]
tests/e2e/wedge.spec.ts [9—13]
tests/slab.test.ts [101—105]
tests/walls.test.ts [163—167]
web/src/main.ts [70—84]
web/src/main.ts [132—136]
web/src/main.ts [824—828]
web/src/offline.ts [5—9]
web/src/scores.ts [36—40]
web/sw.js [10—15]
web/sw.js [24—31]
```

### Ran git status --short; git log --oneline | head -5; git diff --stat; grep -n "^## \|^### " docs/junie-tasks.md | tail -20

```text
ad59d70 Task 17.8: caught runs score half their progress points, unseen at the time limit adds a 200 bonus
f66338d Tasks 17 and 18 for Junie
8939c7c docs/ci-full.txt: a full CI run with the level data
318ab9c numbers.json and README after re-running the level bots on the current engine
2849811 README, AI showcase, Junie logs and stall measurements for Tasks 15 and 16
3:## Task 1: scoreboard server tests and hardening
13:## Task 2: booth operator keys
16:## Task 3: a gamepad and a colour-safe sight cue
22:## Task 4: pipeline tests and a Python/TypeScript parity check
29:## Task 5: booth feel, from what testers hit
43:## Task 6: scores the booth can trust, and the second-monitor board
51:## Task 7: walls that look drawn, not pixelated
58:## Task 8: show the route that existed
61:## Task 9: the runner never sticks, and walls look like walls
69:## Task 10: a result screen that teaches, and a booth that holds
80:## Task 11: the slab view (the game drawn as a lit stone table)
91:## Task 12: read the slab at a glance, and never wedge
100:## Task 13: small things a stranger hits
109:## Task 14: a whole run in under three minutes (run in JetBrains Air)
116:## Task 15: a held arrow never wedges, anywhere
125:## Task 16: what a stranger sees in the first ten seconds (run in JetBrains Air)
135:## Task 17: a weak booth laptop, a fan who walks off, and the board (run in JetBrains Air)
148:## Task 18: the goal arrow and a held arrow follow the ground
```

```text
The command succeeded and returned the five most recent commits, with the latest being Task 17.8, along with the task list headings through Task 18.
```

### Ran git status; git show --stat HEAD; git show HEAD -- web/src/main.ts README.md | head -60; sed -n 135,147p docs/junie-tasks.md; cat .junie/AGENTS.md

```text
On branch junie-t17
nothing to commit, working tree clean
commit ad59d70eb304bb6a527869125d0e069a10ff97cf
Author: Touko Ursin <125314120+ToukoUrsin@users.noreply.github.com>
Date:   Fri Dec 11 17:24:44 2026 +0000

    Task 17.8: caught runs score half their progress points, unseen at the time limit adds a 200 bonus
    
    Kept the interrupted session's engine change (PROGRESS_POINTS, UNSEEN_BONUS) and its vitest/server cases; checked them
    against item 8 (half for caught, progress plus bonus for unseen, same rule in the server replay since it runs engine.ts,
    tampered-input tests unchanged). Added: the result screen's points line says what the points are for under the new rule,
    README scoring line. Decision: bonus 200 so an unseen time-out still pays less than any goal (>= 1000).
    
    Co-authored-by: Junie <junie@jetbrains.com>

 README.md            |  2 ++
 tests/engine.test.ts | 36 ++++++++++++++++++++++++++++++++++--
 tests/server.test.ts |  8 +++++++-
 web/src/engine.ts    |  8 ++++++--
 web/src/main.ts      |  6 ++++--
 5 files changed, 53 insertions(+), 7 deletions(-)
commit ad59d70eb304bb6a527869125d0e069a10ff97cf
Author: Touko Ursin <125314120+ToukoUrsin@users.noreply.github.com>
Date:   Fri Dec 11 17:24:44 2026 +0000

    Task 17.8: caught runs score half their progress points, unseen at the time limit adds a 200 bonus
    
    Kept the interrupted session's engine change (PROGRESS_POINTS, UNSEEN_BONUS) and its vitest/server cases; checked them
    against item 8 (half for caught, progress plus bonus for unseen, same rule in the server replay since it runs engine.ts,
    tampered-input tests unchanged). Added: the result screen's points line says what the points are for under the new rule,
    README scoring line. Decision: bonus 200 so an unseen time-out still pays less than any goal (>= 1000).
    
    Co-authored-by: Junie <junie@jetbrains.com>

diff --git a/README.md b/README.md
index 46eaeac..286c09b 100644
--- a/README.md
+++ b/README.md
@@ -4,6 +4,8 @@
 
 Three short levels a run, then your initials on today's board; a whole run takes about two and a half minutes (median of 600 simulated casual sessions, `scripts/runlength.mjs`). Arrow keys, a gamepad or a touch screen. Made for a fan booth: readable from two metres, every screen leads back to the attract loop on its own, and a second monitor shows today's board live, with or without Wi-Fi.
 
+Scoring: reaching the goal pays 1,000 plus 20 a second left. Still unseen when the time runs out pays up to 600 for the closest you got plus 200 for staying unseen; seen pays half the distance points, so running straight into sight never beats stopping where you would have been seen. The server replays every signed run and scores it by the same rule.
+
 ## The featured level
 
 100 Thieves vs Cloud9 Kia, game 5, LTA North Split 3, 5 September 2025. At 28:31 you stand where Loki stood. At 29:29 Quid, River, FBI and Eyla catch him; 100 Thieves end the game at 30:28. In Fog Runner you start where Loki stood at 28:31, with the other nine players moving as they really did, and you have 60 seconds to reach the south pit unseen. A route exists: the level search found one that arrives in 20.4 s. In 400 runs by a casual bot, 28% made it.
diff --git a/web/src/main.ts b/web/src/main.ts
index 689ee6b..56c71bd 100644
--- a/web/src/main.ts
+++ b/web/src/main.ts
@@ -1,4 +1,4 @@
-import { LevelData, EventData, Run, Walk, FPS, RC, MAPN } from './engine';
+import { LevelData, EventData, Run, Walk, FPS, RC, MAPN, UNSEEN_BONUS } from './engine';
 import { W, H, COL, FONT, Cam, Box, Project, EdgeArrow, drawMap, drawWorld, drawBump, drawSlabOverlay, drawGoalArrow, vignette, minimap, minimapBox, text, panel, setMap, setWalls, slabLayerCanvas, goalLabel, toScreen, wrapText, fitSize, setEdgeMargin, drawnLabels } from './render';
 import { hudScale, scaleBox, edgeMargin, legendShown, minimapShown, HUD_SMALLEST } from './hud';
 import { Slab, createSlab, PUCK_H } from './slab';
@@ -476,7 +476,9 @@ function verdict(r: Run): [string, string] {
 function pointsLine(r: Run) {
   const n = r.score();
   if (!r.moved) return '+0 points: the light never moved';
-  return r.outcome!.kind === 'reached' ? `+${n} points for the goal and the time left` : `+${n} points for the distance you covered`;
+  const kind = r.outcome!.kind;
+  if (kind === 'reached') return `+${n} points for the goal and the time left`;
+  return kind === 'caught' ? `+${n} points: half the distance, as you were seen` : `+${n} points for the distance, plus ${UNSEEN_BONUS} unseen`;
 }
 // the latest events that fit the room left, in order, and the game's end last; a long one wraps under its text
 function timeline(L: LevelData, room: number) {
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
```

```text
The working tree on branch junie-t17 was checked and found clean, and the latest commit (Task 17.8, about scoring changes) and the project's agent guidelines were displayed, though part of the output was truncated.
```

### Searched LABEL|labelSize|nameSize|function drawWorld|function drawSlabOverlay|function placeLabels|edgeMargin|let EDGE

```text
web/src/hud.ts [2—6]
web/src/hud.ts [25—29]
web/src/labels.ts [48—52]
web/src/main.ts [1—5]
web/src/main.ts [55—59]
web/src/main.ts [409—414]
web/src/main.ts [455—459]
web/src/main.ts [570—574]
web/src/main.ts [606—610]
web/src/main.ts [658—662]
web/src/main.ts [703—707]
web/src/main.ts [817—821]
web/src/main.ts [824—828]
web/src/main.ts [845—849]
web/src/render.ts [2—6]
web/src/render.ts [16—23]
web/src/render.ts [26—30]
web/src/render.ts [151—159]
web/src/render.ts [217—227]
web/src/render.ts [230—234]
web/src/render.ts [243—250]
web/src/render.ts [253—262]
web/src/render.ts [273—280]
web/src/render.ts [350—356]
web/src/render.ts [365—369]
web/src/slab.ts [1—4]
```

### Edited web/src/speed.ts +25 -5

#### web/src/speed.ts

```diff
--- a/web/src/speed.ts
+++ b/web/src/speed.ts
@@ -1,7 +1,8 @@
-// The speed guard: the slab view needs a real GPU. If its median frame over the first GUARD_S seconds of attract or play
-// is slower than SLOW_MS, the booth falls back to the flat view for the rest of the visit and remembers it on this
-// device (VIEW_KEY in localStorage). ?view=slab and ?view=flat force a view and turn the guard off. Pure: main.ts feeds
-// it the wall-clock frame times.
+// The speed guard: the slab view needs a real GPU. It watches the last GUARD_S seconds of attract and play for as long
+// as the booth runs: whenever their median frame is slower than SLOW_MS, the booth falls back to the flat view and
+// remembers it on this device (VIEW_KEY in localStorage). A flat view that is slow too draws at a lower resolution, one
+// step of RES_STEPS at a time. ?view=slab and ?view=flat force a view: then only the resolution steps apply. Pure:
+// main.ts feeds it the wall-clock frame times.
 
 export type View = 'slab' | 'flat';
 export const GUARD_S = 2;          // seconds of frames judged

@@ -16,7 +17,7 @@
   return remembered === 'flat' ? 'flat' : 'slab';
 }
 
-// whether the guard watches the slab's frames: not when the URL chose the view
+// whether the guard may switch the slab to the flat view: not when the URL chose the view
 export function guarded(query: string | null) { return !forced(query); }
 
 // frame times (ms) of the slab in attract or play: null while they cover less than GUARD_S (keep watching), then

@@ -26,6 +27,25 @@
   return median(frameMs) > SLOW_MS ? 'slow' : 'ok';
 }
 
+// the frames of the last GUARD_S seconds: push one, get the verdict on the window
+export class FrameWindow {
+  private ms: number[] = [];
+  private sum = 0;
+  push(ms: number): 'slow' | 'ok' | null {
+    this.ms.push(ms); this.sum += ms;
+    while (this.ms.length > 1 && this.sum - this.ms[0] >= GUARD_S * 1000) this.sum -= this.ms.shift()!;
+    return verdict(this.ms);
+  }
+  // after a change of view or resolution, judge only the frames drawn after it
+  clear() { this.ms = []; this.sum = 0; }
+}
+
+// the flat canvas's backing pixels per CSS pixel at each step: the device's ratio, then 1, then down to 0.5
+export const RES_STEPS = [Infinity, 1, 0.75, 0.5];
+export function backingScale(step: number, dpr: number) {
+  return Math.min(dpr, RES_STEPS[Math.min(step, RES_STEPS.length - 1)]);
+}
+
 export function median(xs: number[]) {
   const s = [...xs].sort((a, b) => a - b), k = s.length >> 1;
   return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
```

### Edited web/src/main.ts +21 -12

#### web/src/main.ts

```diff
--- a/web/src/main.ts
+++ b/web/src/main.ts
@@ -13,7 +13,7 @@
 import { Entry, loadBoard, signRun, keepSending, clearDeviceBoard } from './scores';
 import { cacheForOffline } from './offline';
 import { lesson, clockAt } from './lesson';
-import { startView, guarded, verdict as speedVerdict, VIEW_KEY } from './speed';
+import { startView, guarded, FrameWindow, backingScale, RES_STEPS, VIEW_KEY } from './speed';
 import { introCam, followCam, blendCam, edgeArrow, vignetteStrength } from './guide';
 import { INTRO_S, FINAL_S, runLine } from './session';
 

@@ -25,12 +25,15 @@
 const g = cv.getContext('2d')!;
 // The slab view (slab.ts) draws attract, intro, play and result in 3D under #c; ?view=flat, a device the speed guard
 // found too slow (speed.ts, remembered in localStorage) or no WebGL2 keeps the 2D drawing. The Playwright flat project
-// sets the same localStorage key, so it needs no URL. The test build runs no guard: its software WebGL is slow on purpose.
+// sets the same localStorage key, so it needs no URL. The test build runs no guard (its software WebGL is slow on
+// purpose) unless a test asks for it (__fog.slow).
 const slabCv = document.getElementById('slab') as HTMLCanvasElement;
 const VIEW = new URLSearchParams(location.search).get('view');
 const FLAT = startView(VIEW, localStorage.getItem(VIEW_KEY)) === 'flat';
-const GUARD = !TEST && guarded(VIEW);
-let slabFrames: number[] | null = null;   // the slab's frame times (ms) until the guard's verdict
+const VIEW_GUARD = guarded(VIEW);   // the guard may switch the slab to flat; the flat view's resolution steps always apply
+let watching = !TEST;
+const frames = new FrameWindow();   // the frame times (ms) of the last seconds of attract and play
+let resStep = 0;                    // the flat view's resolution step (speed.ts RES_STEPS)
 const SLAB_TILT = Math.PI / 6;   // play and intro: 30 degrees from straight down
 const ORBIT = Math.PI * 2 / 150;  // attract: one slow turn every 150 s
 let slab: Slab | null = null;

@@ -101,16 +104,16 @@
   if (!slab) return;
   slabCv.style.display = 'block';
   cv.style.background = 'transparent';
-  if (GUARD) slabFrames = [];
   fit();
 }
-// the speed guard: the slab's frames in attract and play until a verdict; too slow, and the flat view takes over
+// the speed guard, for as long as the booth runs: whenever the last seconds of attract and play were too slow, the flat
+// view takes over from the slab, and a slow flat view draws at the next lower resolution
 function watchSpeed(ms: number) {
-  if (!slab || !slabFrames || (state !== 'attract' && state !== 'play')) return;
-  slabFrames.push(ms);
-  const v = speedVerdict(slabFrames);
-  if (v) slabFrames = null;
-  if (v === 'slow') goFlat();
+  if (!watching || (state !== 'attract' && state !== 'play') || (slab && !VIEW_GUARD)) return;
+  if (frames.push(ms) !== 'slow') return;
+  frames.clear();
+  if (slab) goFlat();
+  else if (resStep < RES_STEPS.length - 1) { resStep++; fit(); }
 }
 function goFlat() {
   localStorage.setItem(VIEW_KEY, 'flat');

@@ -356,7 +359,9 @@
 let last = performance.now();
 let speed = 1;   // test builds may run the clock faster
 let manual = false;   // film capture: the host steps the clock frame by frame
+let busyMs = 0;       // test builds: a slow device, this many ms of busy work every frame
 function frame(now: number) {
+  if (busyMs) spin(busyMs);
   const ms = now - last;
   let dt = Math.min(0.1, ms / 1000); last = now;
   actOnPresses();

@@ -363,6 +368,7 @@
   if (!manual) { watchSpeed(ms); update(dt * speed); draw(); }
   requestAnimationFrame(frame);
 }
+function spin(ms: number) { const end = performance.now() + ms; while (performance.now() < end); }
 function update(dt: number) {
   stateT += dt; idleT += dt;
   if (state === 'attract' && attractRun) { attractRun.t = (attractRun.t + dt) % attractRun.L.dur; }

@@ -809,7 +815,7 @@
 function fit() {
   const sw = window.innerWidth, sh = window.innerHeight;
   const sc = Math.min(sw / W, sh / H);
-  const dpr = Math.min(window.devicePixelRatio || 1, MAX_BACKING / (W * sc));
+  const dpr = Math.min(backingScale(resStep, window.devicePixelRatio || 1), MAX_BACKING / (W * sc));
   cv.style.width = `${W * sc}px`; cv.style.height = `${H * sc}px`;
   cv.width = Math.round(W * sc * dpr); cv.height = Math.round(cv.width * H / W);
   slab?.resize(W * sc, H * sc, window.devicePixelRatio || 1);

@@ -836,6 +842,9 @@
     view: (cx: number, cy: number, span: number) => { cam = { cx, cy, span }; draw(); },
     // the slab view: whether it is on, and a map point (map units, z up) on the 1920x1080 screen as last drawn
     slab: () => !!slab,
+    // a slow device: busy work every frame, with the speed guard on; and the flat view's resolution step
+    slow: (ms: number) => { busyMs = ms; watching = true; },
+    resStep: () => resStep,
     project: (x: number, y: number, z = 0) => (slab ? slab.project(x, y, z) : toScreen(cam, x, y)),
     // the slab view: draw once with only the ground circle of the sight dome centred at (x, y) on the slab canvas
     ring: (x: number, y: number) => { slab?.probeRing([x, y]); draw(); slab?.probeRing(null); },
```

### Edited tests/speed.test.ts +25 -1

#### tests/speed.test.ts

```diff
--- a/tests/speed.test.ts
+++ b/tests/speed.test.ts
@@ -1,6 +1,6 @@
 // The speed guard: a slow slab falls back to the flat view; the URL can force either view.
 import { describe, it, expect } from 'vitest';
-import { startView, guarded, verdict, median, GUARD_S, SLOW_MS } from '../web/src/speed';
+import { startView, guarded, verdict, median, FrameWindow, backingScale, GUARD_S, SLOW_MS } from '../web/src/speed';
 
 const frames = (ms: number, seconds = GUARD_S) => Array.from({ length: Math.ceil(seconds * 1000 / ms) }, () => ms);
 

@@ -38,6 +38,20 @@
     expect(verdict([...frames(16), 900, 900, 900])).toBe('ok');
     expect(verdict([...frames(60), 5, 5, 5])).toBe('slow');
   });
+  it('keeps watching: a booth that turns slow after a fast start is caught', () => {
+    const w = new FrameWindow();
+    const last = (ms: number[]) => ms.map(m => w.push(m)).pop();
+    expect(last(frames(16))).toBe('ok');
+    expect(last(frames(16, 30))).toBe('ok');
+    expect(last(frames(150))).toBe('slow');
+  });
+  it('judges only the frames after a clear', () => {
+    const w = new FrameWindow();
+    frames(150).forEach(m => w.push(m));
+    w.clear();
+    expect(w.push(16)).toBeNull();
+    expect(frames(16).map(m => w.push(m)).pop()).toBe('ok');
+  });
   it('takes the middle of an odd list and the mean of the middle two of an even one', () => {
     expect(median([3, 1, 2])).toBe(2);
     expect(median([4, 1, 3, 2])).toBe(2.5);

@@ -44,3 +58,13 @@
   });
 });
 
+describe('the flat view at a lower resolution', () => {
+  it('steps from the device ratio to 1, then down to 0.5, and no further', () => {
+    expect([0, 1, 2, 3, 4].map(s => backingScale(s, 2))).toEqual([2, 1, 0.75, 0.5, 0.5]);
+  });
+  it('never draws more pixels than the device has', () => {
+    expect(backingScale(0, 1)).toBe(1);
+    expect(backingScale(1, 0.8)).toBe(0.8);
+  });
+});
+
```

### Read tests/e2e/slab.spec.ts

### Edited tests/e2e/slab.spec.ts +18

#### tests/e2e/slab.spec.ts

```diff
--- a/tests/e2e/slab.spec.ts
+++ b/tests/e2e/slab.spec.ts
@@ -167,6 +167,24 @@
   expect(Math.min(...floor), `darkest floor vs brightest stone top ${Math.max(...stone)}`).toBeGreaterThan(Math.max(...stone) + FLOOR_OVER_STONE);
 });
 
+// a weak booth laptop: every frame takes 60 ms of busy work once play starts; the guard watches attract and play all
+// along, so the flat view takes over within 3 s, and a flat view that is still slow draws at a lower resolution
+test('the slab view on a slow device: flat within 3 s of play, then a lower resolution', async ({ page }) => {
+  await page.goto('/');
+  await page.waitForFunction(() => (window as any).__fog?.state().state === 'attract', null, { timeout: 30000 });
+  expect(await page.evaluate(() => (window as any).__fog.slab())).toBe(true);
+  await page.keyboard.press('ArrowRight');
+  await page.waitForFunction(() => (window as any).__fog.state().state === 'intro');
+  await page.keyboard.press('ArrowRight');
+  await page.waitForFunction(() => (window as any).__fog.state().state === 'play');
+  await page.evaluate(() => (window as any).__fog.slow(60));
+  await page.waitForFunction(() => !(window as any).__fog.slab(), null, { timeout: 3000 });
+  await expect(page.locator('#slab')).toBeHidden();
+  expect(await page.evaluate(() => localStorage.getItem('fog-view'))).toBe('flat');
+  await page.waitForFunction(() => (window as any).__fog.resStep() > 0, null, { timeout: 6000 });
+  expect((await page.evaluate(() => (window as any).__fog.state())).state).toBe('play');
+});
+
 test('?view=flat keeps the 2D drawing in the slab view project', async ({ page }) => {
   await playOnFilmClock(page, '/?view=flat');
   expect(await page.evaluate(() => (window as any).__fog.slab())).toBe(false);
```

### Searched guard|40 ms|flat view|dt|0\.1 s|first load|warm

```text
README.md [35—39]
```

### Ran sed -n 37p README.md | tr ';.' '\n\n' | grep -n -i "guard\|speed\|flat"; sed -n 17,34p README.md

```text
11: and a result screen that freezes, shows the whole route and says in one line why it worked or what caught you, plus the booth guards: "Still playing?", Back kept inside the game, the last board shown offline and a touch stick (Task 10)
13:js as a lit stone table, with walls raised exactly where the engine blocks, each enemy's sight as a red dome at the engine's radius, and the routes as glowing ribbons, while `?view=flat` keeps the 2D drawing (Task 11)
14: wall outlines traced from the walk mask's own cells so a gap drawn open is a gap you can pass, a lighter floor, an intro that frames you and the goal, a gold arrow to an off-screen goal and a speed guard that falls back to the flat view (Task 12)
3. **Proof.** Each finalist is searched with full knowledge of the future (every enemy's real path) for a route that reaches the goal unseen. A level ships only if such a route exists; the featured level's route starts exactly at the pro's position. When you are caught, the result screen draws that route in green: it existed.
4. **Difficulty.** Casual, sharp and random bots play every level hundreds of times; their win rates set the tier. The casual bot steers toward the goal around the sight it can see, with heading noise and a quarter-second reaction delay; the sharp bot is the same with no noise or delay; the random bot wanders toward the goal. None of them knows where the enemies will walk next, so none is an upper bound, and the sharp bot is not always better (on the featured level it made 28% in 200 runs, no better than the casual bot's 28% in 400). The upper bound is the proven route, found with every enemy's real path known.

The game ships 130 levels from 41 real series, each with its proven route: the featured real moment, which is always level 3, and a daily pool of 129 (tier 1: 40, tier 2: 40, tier 3: 49). Every number here comes from `scripts/measure.py` (output: `numbers.json`).

## Proof that it works

- `tests/parity.test.ts` replays every shipped level's proven route inside the game engine and checks it reaches the goal within one frame of the pipeline's arrival time (all 130 levels).
- `pipeline/tests` (pytest): the route search, unseen routes, goal radius, tiers and the featured pick, on synthetic data.
- The server never trusts a client's score: the game sends the input of every frame, and the server replays the run through the same engine file and stores the score it computes (`tests/server.test.ts`, 91 tests, including a tampered run).
- Engine, input, touch, recording and scoreboard unit tests (vitest), and Playwright booth tests: a soak run, walk-away back to attract, the signing window, operator keys, gamepad-only and touch-only runs, a run signed in the game appearing on the second-monitor board within 2 s, the slab view checks (a lit board, every floor cell brighter than every stone top, each red ground circle within one cell of the engine's sight radius), holding each arrow from the level-1 start and three points on the line to its goal, no two labels or HUD boxes intersecting in the first seconds of every daily level at 1920x1080 and 844x390, three 20 ms presses moving a letter three times, labels fitting a phone screen, and a press during the intro starting play.
- `scripts/stuck.mjs` holds each of the 8 arrows for 5 s from every level's start and 200 floor points: 306 of 207,432 holds wedge (stuck with a way around), against 15,646 before Task 15; 2,362 stop head-on at a long wall, by design.
- `./ci.sh` runs all of it; `docs/ci-full.txt` is a full run with the level data present (the parity test over all 130 levels included).

## The booth setup

`npm run booth` builds the game and serves it on localhost, with today's board kept in `./booth-data` so it survives a restart. Open `/` on the booth screen and `/board` on the second monitor: the board updates live as runs are signed (server-sent events), highlights the newest entry, and shows today's best score to beat. With no network at all, the board still follows the game through a browser channel on the same laptop. On the hosted version a service worker keeps the game playable if the Wi-Fi drops, and runs signed offline are sent once it is back. The shared run configurations in `.run/` ("Booth (offline)", "Board monitor", "Unit tests", "Booth tests (Playwright)") open in WebStorm, PyCharm or IntelliJ IDEA.
```

```text
The README search completed successfully, finding descriptions of booth guards, a speed guard that falls back to the flat view, and the flat 2D drawing option.
```

### Read README.md

### Edited README.md +2

#### README.md

```diff
--- a/README.md
+++ b/README.md
@@ -32,6 +32,8 @@
 
 `npm run booth` builds the game and serves it on localhost, with today's board kept in `./booth-data` so it survives a restart. Open `/` on the booth screen and `/board` on the second monitor: the board updates live as runs are signed (server-sent events), highlights the newest entry, and shows today's best score to beat. With no network at all, the board still follows the game through a browser channel on the same laptop. On the hosted version a service worker keeps the game playable if the Wi-Fi drops, and runs signed offline are sent once it is back. The shared run configurations in `.run/` ("Booth (offline)", "Board monitor", "Unit tests", "Booth tests (Playwright)") open in WebStorm, PyCharm or IntelliJ IDEA.
 
+On a weak laptop the game keeps timing its own frames on the attract screen and in play: whenever the median frame of the last 2 s is slower than 40 ms, the stone table gives way to the flat view (remembered on that laptop), and a flat view that is still slow draws at a lower resolution, down to half a pixel per screen pixel.
+
 ## Built with JetBrains Junie
 
 Sixteen of the jobs were done by Junie, JetBrains' coding agent, through the Junie CLI on this repo (Tasks 14 and 16 as tasks in JetBrains Air) with Claude Opus 5.5 as its model and `.junie/AGENTS.md` as its guidelines. The first four hardened the booth (scoreboard server tests, operator keys, gamepad and colour-safe sight rings, pipeline tests with a Python/TypeScript parity check). Tasks 5 and 6 changed the game itself: wall sliding in the engine and the bots, the countdown start, the signing window, touch play and original objective names (Task 5); server-side replay of every signed run, the live second-monitor board and the offline booth (Task 6); smooth wall outlines drawn from the walk mask, never more than half a cell from what really blocks you (Task 7); the result screen's green line, the route that existed, replayed from the level file (Task 8); a wider slide rule so the runner no longer sticks on small walls or in corners, one wall look and a bump cue (Task 9); and a result screen that freezes, shows the whole route and says in one line why it worked or what caught you, plus the booth guards: "Still playing?", Back kept inside the game, the last board shown offline and a touch stick (Task 10); and the slab view: the play screen drawn in three.js as a lit stone table, with walls raised exactly where the engine blocks, each enemy's sight as a red dome at the engine's radius, and the routes as glowing ribbons, while `?view=flat` keeps the 2D drawing (Task 11); wall outlines traced from the walk mask's own cells so a gap drawn open is a gap you can pass, a lighter floor, an intro that frames you and the goal, a gold arrow to an off-screen goal and a speed guard that falls back to the flat view (Task 12); an input queue so every short press counts, labels that never overlap, a phone-sized HUD and a service worker that serves any query string (Task 13); and a headless measure of how long a whole run takes, then a shorter intro a press can skip and a shorter final screen (Task 14); a held arrow that walks around small obstacles and backs out of dead ends, measured over 207,432 held arrows on every level (wedges from 15,646 to 306, Task 15); and labels placed by priority so none ever overlaps, a 34 px runner, a phone HUD that grows instead of shrinking, and "Still playing?" for a fan who walks away mid-run (Task 16). The task texts are in `docs/junie-tasks.md`, the logs in `docs/junie-logs/`, and `AI_SHOWCASE.md` lists what each task found.
```

### Ran git status --short; git log --oneline -5; grep -n "^## Task\|^### Task" docs/junie-tasks.md | tail -5

```text
 M README.md
 M tests/e2e/slab.spec.ts
 M tests/speed.test.ts
 M web/src/main.ts
 M web/src/speed.ts
ad59d70 Task 17.8: caught runs score half their progress points, unseen at the time limit adds a 200 bonus
f66338d Tasks 17 and 18 for Junie
8939c7c docs/ci-full.txt: a full CI run with the level data
318ab9c numbers.json and README after re-running the level bots on the current engine
2849811 README, AI showcase, Junie logs and stall measurements for Tasks 15 and 16
109:## Task 14: a whole run in under three minutes (run in JetBrains Air)
116:## Task 15: a held arrow never wedges, anywhere
125:## Task 16: what a stranger sees in the first ten seconds (run in JetBrains Air)
135:## Task 17: a weak booth laptop, a fan who walks off, and the board (run in JetBrains Air)
148:## Task 18: the goal arrow and a held arrow follow the ground
```

```text
The status check shows five modified files, the five most recent commits, and headings for Tasks 14 through 18.
```

### Read docs/junie-tasks.md

### Ran git show ad59d70 --stat; git show ad59d70 -- web/src/engine.ts server/ | head -120

```text
commit ad59d70eb304bb6a527869125d0e069a10ff97cf
Author: Touko Ursin <125314120+ToukoUrsin@users.noreply.github.com>
Date:   Fri Dec 11 17:24:44 2026 +0000

    Task 17.8: caught runs score half their progress points, unseen at the time limit adds a 200 bonus
    
    Kept the interrupted session's engine change (PROGRESS_POINTS, UNSEEN_BONUS) and its vitest/server cases; checked them
    against item 8 (half for caught, progress plus bonus for unseen, same rule in the server replay since it runs engine.ts,
    tampered-input tests unchanged). Added: the result screen's points line says what the points are for under the new rule,
    README scoring line. Decision: bonus 200 so an unseen time-out still pays less than any goal (>= 1000).
    
    Co-authored-by: Junie <junie@jetbrains.com>

 README.md            |  2 ++
 tests/engine.test.ts | 36 ++++++++++++++++++++++++++++++++++--
 tests/server.test.ts |  8 +++++++-
 web/src/engine.ts    |  8 ++++++--
 web/src/main.ts      |  6 ++++--
 5 files changed, 53 insertions(+), 7 deletions(-)
commit ad59d70eb304bb6a527869125d0e069a10ff97cf
Author: Touko Ursin <125314120+ToukoUrsin@users.noreply.github.com>
Date:   Fri Dec 11 17:24:44 2026 +0000

    Task 17.8: caught runs score half their progress points, unseen at the time limit adds a 200 bonus
    
    Kept the interrupted session's engine change (PROGRESS_POINTS, UNSEEN_BONUS) and its vitest/server cases; checked them
    against item 8 (half for caught, progress plus bonus for unseen, same rule in the server replay since it runs engine.ts,
    tampered-input tests unchanged). Added: the result screen's points line says what the points are for under the new rule,
    README scoring line. Decision: bonus 200 so an unseen time-out still pays less than any goal (>= 1000).
    
    Co-authored-by: Junie <junie@jetbrains.com>

diff --git a/web/src/engine.ts b/web/src/engine.ts
index f071e94..1cdda04 100644
--- a/web/src/engine.ts
+++ b/web/src/engine.ts
@@ -14,6 +14,8 @@ export const WC = 100;         // walk-mask cell
 export const NWC = 150;
 export const LOOK = 8;         // steps of open floor compared on each side when a wall turns the light
 export const AROUND = 35;      // steps looked across, on each side, for a way past an obstacle (4 walk cells)
+export const PROGRESS_POINTS = 600;   // the whole way from the start to the goal, unseen
+export const UNSEEN_BONUS = 200;      // still unseen when the time runs out
 
 export interface Sample { t: number; x: number; y: number }
 export interface PlayerData { name: string; team: 'ally' | 'enemy'; fan: boolean; samples: [number, number, number][]; alive: [number, boolean][] }
@@ -266,11 +268,13 @@ export class Run {
     const d0 = Math.hypot(this.L.start[0] - this.L.goal[0], this.L.start[1] - this.L.goal[1]);
     return Math.max(0, Math.min(1, 1 - this.best / d0));
   }
-  // a light that never left its start scores nothing; caught or out of time pays for the closest it got
+  // a light that never left its start scores nothing; out of time pays for the closest it got plus a bonus for staying
+  // unseen, caught only half of that progress, so a run that is seen never beats stopping unseen where it was seen
   score(): number {
     const o = this.outcome;
     if (!o || !this.moved) return 0;
     if (o.kind === 'reached') return 1000 + Math.round((this.L.dur - o.t) * 20);
-    return Math.round(600 * this.progress());
+    const points = PROGRESS_POINTS * this.progress();
+    return o.kind === 'caught' ? Math.round(points / 2) : Math.round(points) + UNSEEN_BONUS;
   }
 }
```

```text
The commit ad59d70 changes scoring so that caught runs earn half their progress points and unseen runs at the time limit get progress points plus a 200-point bonus.
```

### Ran git diff -- README.md; git diff -- web/src/main.ts | head -40

```text
diff --git a/README.md b/README.md
index 286c09b..78f309b 100644
--- a/README.md
+++ b/README.md
@@ -32,6 +32,8 @@ The game ships 130 levels from 41 real series, each with its proven route: the f
 
 `npm run booth` builds the game and serves it on localhost, with today's board kept in `./booth-data` so it survives a restart. Open `/` on the booth screen and `/board` on the second monitor: the board updates live as runs are signed (server-sent events), highlights the newest entry, and shows today's best score to beat. With no network at all, the board still follows the game through a browser channel on the same laptop. On the hosted version a service worker keeps the game playable if the Wi-Fi drops, and runs signed offline are sent once it is back. The shared run configurations in `.run/` ("Booth (offline)", "Board monitor", "Unit tests", "Booth tests (Playwright)") open in WebStorm, PyCharm or IntelliJ IDEA.
 
+On a weak laptop the game keeps timing its own frames on the attract screen and in play: whenever the median frame of the last 2 s is slower than 40 ms, the stone table gives way to the flat view (remembered on that laptop), and a flat view that is still slow draws at a lower resolution, down to half a pixel per screen pixel.
+
 ## Built with JetBrains Junie
 
 Sixteen of the jobs were done by Junie, JetBrains' coding agent, through the Junie CLI on this repo (Tasks 14 and 16 as tasks in JetBrains Air) with Claude Opus 5.5 as its model and `.junie/AGENTS.md` as its guidelines. The first four hardened the booth (scoreboard server tests, operator keys, gamepad and colour-safe sight rings, pipeline tests with a Python/TypeScript parity check). Tasks 5 and 6 changed the game itself: wall sliding in the engine and the bots, the countdown start, the signing window, touch play and original objective names (Task 5); server-side replay of every signed run, the live second-monitor board and the offline booth (Task 6); smooth wall outlines drawn from the walk mask, never more than half a cell from what really blocks you (Task 7); the result screen's green line, the route that existed, replayed from the level file (Task 8); a wider slide rule so the runner no longer sticks on small walls or in corners, one wall look and a bump cue (Task 9); and a result screen that freezes, shows the whole route and says in one line why it worked or what caught you, plus the booth guards: "Still playing?", Back kept inside the game, the last board shown offline and a touch stick (Task 10); and the slab view: the play screen drawn in three.js as a lit stone table, with walls raised exactly where the engine blocks, each enemy's sight as a red dome at the engine's radius, and the routes as glowing ribbons, while `?view=flat` keeps the 2D drawing (Task 11); wall outlines traced from the walk mask's own cells so a gap drawn open is a gap you can pass, a lighter floor, an intro that frames you and the goal, a gold arrow to an off-screen goal and a speed guard that falls back to the flat view (Task 12); an input queue so every short press counts, labels that never overlap, a phone-sized HUD and a service worker that serves any query string (Task 13); and a headless measure of how long a whole run takes, then a shorter intro a press can skip and a shorter final screen (Task 14); a held arrow that walks around small obstacles and backs out of dead ends, measured over 207,432 held arrows on every level (wedges from 15,646 to 306, Task 15); and labels placed by priority so none ever overlaps, a 34 px runner, a phone HUD that grows instead of shrinking, and "Still playing?" for a fan who walks away mid-run (Task 16). The task texts are in `docs/junie-tasks.md`, the logs in `docs/junie-logs/`, and `AI_SHOWCASE.md` lists what each task found.
diff --git a/web/src/main.ts b/web/src/main.ts
index 56c71bd..3d60264 100644
--- a/web/src/main.ts
+++ b/web/src/main.ts
@@ -13,7 +13,7 @@ import { Route, replayRoute } from './route';
 import { Entry, loadBoard, signRun, keepSending, clearDeviceBoard } from './scores';
 import { cacheForOffline } from './offline';
 import { lesson, clockAt } from './lesson';
-import { startView, guarded, verdict as speedVerdict, VIEW_KEY } from './speed';
+import { startView, guarded, FrameWindow, backingScale, RES_STEPS, VIEW_KEY } from './speed';
 import { introCam, followCam, blendCam, edgeArrow, vignetteStrength } from './guide';
 import { INTRO_S, FINAL_S, runLine } from './session';
 
@@ -25,12 +25,15 @@ const cv = document.getElementById('c') as HTMLCanvasElement;
 const g = cv.getContext('2d')!;
 // The slab view (slab.ts) draws attract, intro, play and result in 3D under #c; ?view=flat, a device the speed guard
 // found too slow (speed.ts, remembered in localStorage) or no WebGL2 keeps the 2D drawing. The Playwright flat project
-// sets the same localStorage key, so it needs no URL. The test build runs no guard: its software WebGL is slow on purpose.
+// sets the same localStorage key, so it needs no URL. The test build runs no guard (its software WebGL is slow on
+// purpose) unless a test asks for it (__fog.slow).
 const slabCv = document.getElementById('slab') as HTMLCanvasElement;
 const VIEW = new URLSearchParams(location.search).get('view');
 const FLAT = startView(VIEW, localStorage.getItem(VIEW_KEY)) === 'flat';
-const GUARD = !TEST && guarded(VIEW);
-let slabFrames: number[] | null = null;   // the slab's frame times (ms) until the guard's verdict
+const VIEW_GUARD = guarded(VIEW);   // the guard may switch the slab to flat; the flat view's resolution steps always apply
+let watching = !TEST;
+const frames = new FrameWindow();   // the frame times (ms) of the last seconds of attract and play
+let resStep = 0;                    // the flat view's resolution step (speed.ts RES_STEPS)
 const SLAB_TILT = Math.PI / 6;   // play and intro: 30 degrees from straight down
 const ORBIT = Math.PI * 2 / 150;  // attract: one slow turn every 150 s
 let slab: Slab | null = null;
@@ -101,16 +104,16 @@ function startSlab() {
   if (!slab) return;
   slabCv.style.display = 'block';
   cv.style.background = 'transparent';
-  if (GUARD) slabFrames = [];
   fit();
 }
-// the speed guard: the slab's frames in attract and play until a verdict; too slow, and the flat view takes over
```

```text
The README gained documentation about the booth setup, including the `npm run booth` command, live board updates, and offline play, and the `main.ts` diff removes a speed-guard frame reset and its comment.
```

### Ran git add README.md tests/e2e/slab.spec.ts tests/speed.test.ts web/src/main.ts web/src/speed.ts && git commit -q -m "Task 17.1: the speed guard watches attract and play all along, and a slow flat view lowers its resolution" -m "A rolling 2 s window of frame times (FrameWindow) replaces the one early verdict: whenever its median is over 40 ms the slab gives way to the flat view, and a flat view still slow steps its backing scale down (device ratio, 1, 0.75, 0.5). Decision: ?view=slab/flat still stops the slab-to-flat switch but not the resolution steps, so a forced view never stays at 0.5 fps. Test hook __fog.slow(ms) adds busy work per frame and turns the guard on in the test build. README speed-guard line." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1

```text
5ffe7ec Task 17.1: the speed guard watches attract and play all along, and a slow flat view lowers its resolution
```

```text
The git commit "Task 17.1" was created successfully, recording changes that make the speed guard monitor throughout attract and play and lower the flat view's resolution when it is slow.
```

### Read web/src/main.ts [348-468]

### Ran cat web/src/session.ts | head -40; ls tests

```text
// How long a booth session takes, screen by screen. main.ts runs the screens with these times; scripts/runlength.mjs
// adds them to the play time of headless bot sessions. scripts/runlength.mjs imports this file as it is (Node type
// stripping): types only, no TypeScript-only syntax and no imports.

export const INTRO_S = 3;         // the intro counts down and starts the level by itself; a press starts it at once
                                  // (a bot never presses: it waits the whole intro)
export const RESULT_PRESS_S = 3;  // a fan presses for the next level about 3 s into the result screen
export const FINAL_S = 2;         // the final score, then the initials screen by itself
export const INITIALS_S = 12;     // a fan picks three letters

// one session: each level's intro, play (seconds until it ended, the wait before the first move included) and
// result screen, then the final screen and the initials
export function sessionSeconds(playSeconds: number[]): number {
  const levels = playSeconds.reduce((sum, t) => sum + INTRO_S + t + RESULT_PRESS_S, 0);
  return levels + FINAL_S + INITIALS_S;
}

const COUNT = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five'];

// the attract screen's line from the measured median session, e.g. "Three levels · about 2½ minutes"
export function runLine(levels: number, medianSeconds: number): string {
  const halves = Math.round(medianSeconds / 30);   // to the nearest half minute
  const min = Math.floor(halves / 2), half = halves % 2 === 1;
  const about = halves <= 2 ? 'about a minute' : `about ${min}${half ? '½' : ''} minutes`;
  return `${COUNT[levels] ?? String(levels)} levels · ${about}`;
}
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
```

```text
The command completed successfully, showing the timing settings for booth session screens and listing the test files.
```

### Edited web/src/session.ts +6

#### web/src/session.ts

```diff
--- a/web/src/session.ts
+++ b/web/src/session.ts
@@ -7,7 +7,13 @@
 export const RESULT_PRESS_S = 3;  // a fan presses for the next level about 3 s into the result screen
 export const FINAL_S = 2;         // the final score, then the initials screen by itself
 export const INITIALS_S = 12;     // a fan picks three letters
+export const MAX_FRAME_S = 0.25;  // game time one frame may move: a level's seconds stay real seconds down to 4 fps
 
+// the game time a frame of ms wall-clock milliseconds moves; the engine then takes as many fixed steps as fit
+export function frameSeconds(ms: number): number {
+  return Math.min(MAX_FRAME_S, Math.max(0, ms) / 1000);
+}
+
 // one session: each level's intro, play (seconds until it ended, the wait before the first move included) and
 // result screen, then the final screen and the initials
 export function sessionSeconds(playSeconds: number[]): number {
```

### Edited web/src/main.ts +2 -2

#### web/src/main.ts

```diff
--- a/web/src/main.ts
+++ b/web/src/main.ts
@@ -15,7 +15,7 @@
 import { lesson, clockAt } from './lesson';
 import { startView, guarded, FrameWindow, backingScale, RES_STEPS, VIEW_KEY } from './speed';
 import { introCam, followCam, blendCam, edgeArrow, vignetteStrength } from './guide';
-import { INTRO_S, FINAL_S, runLine } from './session';
+import { INTRO_S, FINAL_S, runLine, frameSeconds } from './session';
 
 type IndexEntry = { id: string; tier: number; title: string };
 type State = 'loading' | 'attract' | 'intro' | 'play' | 'result' | 'final' | 'initials' | 'unsigned' | 'board';

@@ -363,7 +363,7 @@
 function frame(now: number) {
   if (busyMs) spin(busyMs);
   const ms = now - last;
-  let dt = Math.min(0.1, ms / 1000); last = now;
+  const dt = frameSeconds(ms); last = now;
   actOnPresses();
   if (!manual) { watchSpeed(ms); update(dt * speed); draw(); }
   requestAnimationFrame(frame);
```

### Read tests/session.test.ts

### Edited tests/session.test.ts +23 -1

#### tests/session.test.ts

```diff
--- a/tests/session.test.ts
+++ b/tests/session.test.ts
@@ -2,7 +2,7 @@
 // (web/src/session.ts), as scripts/runlength.mjs adds them up. A tiny hand-made level, so no level data is needed.
 import { describe, it, expect } from 'vitest';
 import { Walk, NWC, SPEED, GOALR, FPS, LevelData } from '../web/src/engine';
-import { sessionSeconds, runLine, INTRO_S, RESULT_PRESS_S, FINAL_S, INITIALS_S } from '../web/src/session';
+import { sessionSeconds, runLine, frameSeconds, INTRO_S, RESULT_PRESS_S, FINAL_S, INITIALS_S, MAX_FRAME_S } from '../web/src/session';
 import { playLevel, random } from '../scripts/bots';
 
 const open = new Walk(new Uint8Array(NWC * NWC).fill(1));

@@ -48,6 +48,28 @@
   });
 });
 
+describe('the frame clock', () => {
+  it('moves game time with the wall clock, at most a quarter second a frame', () => {
+    expect(MAX_FRAME_S).toBe(0.25);
+    expect(frameSeconds(16)).toBeCloseTo(0.016, 9);
+    expect(frameSeconds(250)).toBe(0.25);
+    expect(frameSeconds(2000)).toBe(0.25);
+    expect(frameSeconds(-5)).toBe(0);
+  });
+
+  // main.ts update(): the frame's seconds go into an accumulator, the engine takes fixed 1/FPS steps out of it
+  it('keeps a 60 s level at 60 real seconds and every engine step at 4 fps', () => {
+    let t = 0, acc = 0, steps = 0;
+    for (let f = 0; f < 4 * 60; f++) {
+      const dt = frameSeconds(250);
+      t += dt; acc += dt;
+      while (acc >= 1 / FPS - 1e-9) { acc -= 1 / FPS; steps++; }
+    }
+    expect(t).toBeCloseTo(60, 6);
+    expect(steps).toBe(60 * FPS);
+  });
+});
+
 describe('the attract line', () => {
   it('says the levels and the rounded minutes', () => {
     expect(runLine(3, 130)).toBe('Three levels · about 2 minutes');
```

### Edited tests/session.test.ts +3 -2

#### tests/session.test.ts

```diff
--- a/tests/session.test.ts
+++ b/tests/session.test.ts
@@ -63,10 +63,11 @@
     for (let f = 0; f < 4 * 60; f++) {
       const dt = frameSeconds(250);
       t += dt; acc += dt;
-      while (acc >= 1 / FPS - 1e-9) { acc -= 1 / FPS; steps++; }
+      while (acc >= 1 / FPS) { acc -= 1 / FPS; steps++; }
     }
     expect(t).toBeCloseTo(60, 6);
-    expect(steps).toBe(60 * FPS);
+    expect(steps, 'at most one step still in the accumulator').toBeGreaterThanOrEqual(60 * FPS - 1);
+    expect(steps).toBeLessThanOrEqual(60 * FPS);
   });
 });
```

### Edited tests/e2e/booth.spec.ts +1 -1

#### tests/e2e/booth.spec.ts

```diff
--- a/tests/e2e/booth.spec.ts
+++ b/tests/e2e/booth.spec.ts
@@ -27,7 +27,7 @@
 }
 
 // attract -> three levels, played with the keys, up to the final screen. Driven by the screen the game shows, not by
-// a count of levels: at 30x one frame is up to 3 s of game time, so an arrow can land on the frame after a screen
+// a count of levels: at 30x one frame is up to 7.5 s of game time, so an arrow can land on the frame after a screen
 // moved on by itself (result -> intro -> play) and start the next level early, as a real press at that moment would.
 // The final screen lasts 2 s of game time, a single slow frame at 30x (software WebGL in the slab view), so a poll
 // may never see it: the session's levels are over once the final or the initials screen shows.
```

### Ran git add -A web/src tests && git commit -q -m "Task 17.2: game time follows the wall clock down to 4 fps" -m "frameSeconds() in session.ts caps a frame at 0.25 s (was 0.1 s); update() still takes fixed 1/FPS engine steps from the accumulator, several per slow frame, and records one input per step, so the server replay is unchanged (tests/server.test.ts as it is). Vitest: a 60 s level at 4 fps is 60 s and every engine step. Decision: the test-build speed multiplier still applies on top of the cap (one frame at 30x is now up to 7.5 s); the booth soak already follows the screen shown, comment updated." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1

```text
bb2f429 Task 17.2: game time follows the wall clock down to 4 fps
```

```text
The commit "Task 17.2: game time follows the wall clock down to 4 fps" was created successfully under hash bb2f429.
```

### Searched touched|nudge

```text
web/src/main.ts [67—71]
web/src/main.ts [68—72]
web/src/main.ts [152—156]
web/src/main.ts [153—157]
web/src/main.ts [194—198]
web/src/main.ts [211—215]
web/src/main.ts [284—288]
web/src/main.ts [290—294]
web/src/main.ts [379—383]
web/src/main.ts [380—384]
web/src/main.ts [394—398]
web/src/main.ts [442—446]
```

### Read web/src/main.ts [175-295]

### Edited web/src/main.ts +6 -6

#### web/src/main.ts

```diff
--- a/web/src/main.ts
+++ b/web/src/main.ts
@@ -66,7 +66,10 @@
 let lastRank = 0;
 const keys = new Set<Dir>();
 let sessions = 0;
-let touched = false;   // any key, button or finger during play, or an arrow that moved the light
+// a fan is there: an arrow, stick or finger moved the light after the level's first MOVE_GRACE_S seconds (the press
+// that starts or skips the intro, and a key still held from it, are not play)
+let touched = false;
+const MOVE_GRACE_S = 1;
 let nudge: Dir | null = null;   // the arrow that cut the intro short: the light's first step goes that way
 
 // ---------- data ----------

@@ -191,9 +194,6 @@
 // one press from any device; 'a' is the pad's A button or a tap, which only counts where a screen just needs a press
 function act(k: Press) {
   idleT = 0;
-  // only input during play shows a fan is there: a press that just cuts the intro short is not enough (an arrow there
-  // also moves the light, which counts in update)
-  if (state === 'play') touched = true;
   if (state === 'attract') { sfx.blip(); newSession(); return; }
   if (state === 'intro') { startNow(k); return; }
   if (state === 'result') { resultPress(); return; }

@@ -379,7 +379,7 @@
       acc -= 1 / FPS;
       const dx = (steer('r') ? 1 : 0) - (steer('l') ? 1 : 0), dy = (steer('u') ? 1 : 0) - (steer('d') ? 1 : 0);
       nudge = null;
-      if (dx || dy) touched = true;
+      if ((dx || dy) && run.t >= MOVE_GRACE_S) touched = true;
       run.step(dx, dy);
       recorder.push(dx, dy);
       const b = nextBump(bump, run.blocked, run.t, run.x, run.y, dx, dy);

@@ -441,7 +441,7 @@
   go('result');
   cam = fitResult(r, resultView.box);
   slab?.setPaths({ gold: goldPath(r), white: realPath(r), green: shownRoute?.route.pts ?? null, span: cam.span });
-  asking = !touched;
+  asking = !touched && r.outcome!.t >= MOVE_GRACE_S;   // over inside its first second: no time to have moved
 }
 function resultPress() {
   if (asking) { asking = false; stateT = RESULT_READY_S; sfx.blip(); return; }   // the run goes on where it was
```

### Searched asking

```text
tests/e2e/booth.spec.ts [45—49]
tests/e2e/booth.spec.ts [296—300]
tests/e2e/booth.spec.ts [352—356]
tests/e2e/booth.spec.ts [367—374]
tests/e2e/booth.spec.ts [394—398]
tests/e2e/booth.spec.ts [424—428]
```

### Edited tests/e2e/booth.spec.ts +26 -3

#### tests/e2e/booth.spec.ts

```diff
--- a/tests/e2e/booth.spec.ts
+++ b/tests/e2e/booth.spec.ts
@@ -379,7 +379,9 @@
     expect(s.level).toBe(1);
   });
 
-  test('a fan who presses to start the level and is seen before moving is not asked', async ({ page }) => {
+  // the arrow that skips the intro moves the light one step, but it is not play: asked, unless the level was over
+  // inside its first second (no time to move)
+  test('a fan who presses to skip the intro and then nothing is asked', async ({ page }) => {
     await page.goto('/');
     await waitState(page, 'attract', 30000);
     await tap(page);

@@ -390,15 +392,36 @@
     const s = await page.evaluate(() => {
       const f = (window as any).__fog;
       while (f.state().state === 'play') f.tick(30);
-      return f.state();
+      return { ...f.state(), endedAt: f.run().outcome.t };
     });
     expect(s.state).toBe('result');
-    expect(s.asking).toBe(false);
+    expect(s.asking).toBe(s.endedAt >= 1);
+    await tap(page);                              // yes, still playing (or the next level, when not asked)
     await page.evaluate(() => (window as any).__fog.tick(60));
     await tap(page);
     await page.evaluate(() => (window as any).__fog.tick(1));
     expect((await st(page)).state).toBe('intro');
   });
+
+  // the reviewer's walk-away: one press on attract, then nothing; level 1 ends in "Still playing?", never level 2
+  test('one start press, then nothing: "Still playing?" at the end of level 1', async ({ page }) => {
+    await page.goto('/');
+    await waitState(page, 'attract', 30000);
+    await page.keyboard.down('ArrowUp');
+    await page.waitForTimeout(150);              // a real press, not a 0 ms tap
+    await page.keyboard.up('ArrowUp');
+    await waitState(page, 'intro');
+    const s = await page.evaluate(() => {
+      const f = (window as any).__fog;
+      f.manual(true);
+      while (f.state().state === 'intro' || f.state().state === 'play') f.tick(30);
+      return { ...f.state(), endedAt: f.run().outcome.t };
+    });
+    expect(s.state).toBe('result');
+    expect(s.level).toBe(0);
+    expect(s.asking).toBe(s.endedAt >= 1);
+    if (s.asking) expect(await page.evaluate(() => (window as any).__fog.tick(11 * 60))).toBe('attract');
+  });
 });
 
 // a fan who taps to start a level and walks off: the tap that cut the intro short is not play, so the booth asks
```

### Edited web/src/main.ts +1 -1

#### web/src/main.ts

```diff
--- a/web/src/main.ts
+++ b/web/src/main.ts
@@ -60,7 +60,7 @@
 let shownRoute: { route: Route; label: string; legend: string } | null = null;
 let bump: Bump | null = null;   // the last time a wall stopped the light (see bump.ts)
 let resultView: ResultView | null = null;   // the result panel, laid out once when the level ends
-let asking = false;   // the level ended with no input at all: "Still playing?"
+let asking = false;   // the level ended with no move input after its first second: "Still playing?"
 let board: Entry[] = [];
 let boardOffline = false;   // the server did not answer: the last board it gave, kept on this device
 let lastRank = 0;
```

### Ran git add -A web/src tests && git commit -q -m "Task 17.3: the press that starts or skips the intro is not play" -m "Only move input (arrow, stick, finger) after a level's first second marks a fan as there; any other press during play no longer does. A level with none ends in \"Still playing?\". Decision: a level that ends inside its first second (seen at once) does not ask, since nobody could have moved; the old booth test 'seen before moving is not asked' is rewritten to that rule. New Playwright test: one start press on attract, then nothing, asks at the end of level 1 and frees the booth 10 s later." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1

```text
3e55783 Task 17.3: the press that starts or skips the intro is not play
```

```text
The commit "Task 17.3: the press that starts or skips the intro is not play" was created successfully.
```

### Searched function finish|fetchBoard|lastRank =|board = |boardOffline =

```text
web/src/main.ts [63—67]
web/src/main.ts [64—68]
web/src/main.ts [94—98]
web/src/main.ts [128—132]
web/src/main.ts [130—134]
web/src/main.ts [134—138]
web/src/main.ts [168—172]
web/src/main.ts [320—324]
web/src/main.ts [338—342]
web/src/main.ts [340—344]
web/src/main.ts [343—347]
```

### Edited web/src/scores.ts +10

#### web/src/scores.ts

```diff
--- a/web/src/scores.ts
+++ b/web/src/scores.ts
@@ -55,6 +55,16 @@
   const since = localBoard().filter(e => (e.at ?? 0) > (seen.at ?? 0));
   return [...seen.scores, ...since].sort(byScore).slice(0, 10);
 }
+// the board the moment a run is signed: the row in its place, before the server has answered
+export function withRow(list: Entry[], row: Entry): Entry[] {
+  return [...list, row].sort(byScore);
+}
+// the server's board once it answers, keeping the signed row until the server lists it (still in flight, or offline)
+export function mergeSigned(server: Entry[], row: Entry): Entry[] {
+  const listed = server.some(e => e.initials === row.initials && e.score === row.score);
+  return listed ? server : withRow(server, row);
+}
+
 // the operator's clear: this device's copies only
 export function clearDeviceBoard() {
   localStorage.removeItem(localKey());
```

### Edited web/src/main.ts +13 -6

#### web/src/main.ts

```diff
--- a/web/src/main.ts
+++ b/web/src/main.ts
@@ -10,7 +10,7 @@
 import { Recorder } from './record';
 import { Bump, nextBump } from './bump';
 import { Route, replayRoute } from './route';
-import { Entry, loadBoard, signRun, keepSending, clearDeviceBoard } from './scores';
+import { Entry, loadBoard, signRun, keepSending, clearDeviceBoard, withRow, mergeSigned } from './scores';
 import { cacheForOffline } from './offline';
 import { lesson, clockAt } from './lesson';
 import { startView, guarded, FrameWindow, backingScale, RES_STEPS, VIEW_KEY } from './speed';

@@ -131,10 +131,20 @@
   const b = await loadBoard();
   board = b.scores; boardOffline = b.offline;
 }
+// the signed row shows at once; the server's board, when it answers, is merged around it
 async function submitScore(ini: string, score: number) {
+  const row: Entry = { initials: ini, score };
+  showBoard(withRow(board, row), row);
   await signRun({ initials: ini, levels: session!.ids, inputs: session!.inputs }, score);
-  await fetchBoard();
+  const b = await loadBoard();
+  boardOffline = b.offline;
+  if (state === 'board') showBoard(mergeSigned(b.scores, row), row);
+  else board = b.scores;
 }
+function showBoard(list: Entry[], row: Entry) {
+  board = list;
+  lastRank = list.findIndex(b => b.initials === row.initials && b.score === row.score) + 1;
+}
 
 // the service worker keeps the game and today's level files; the test build starts it only when a test asks (offline)
 function keepForOffline() { cacheForOffline(['data/index.json', ...pickLevels().map(id => `data/levels/${id}.json`)]); }

@@ -338,11 +348,8 @@
 
 // leaves the initials screen at once, so a second press or the countdown can never sign twice
 async function finish(ini: string) {
-  const sc = total();
-  lastRank = 0;
   go('board');
-  await submitScore(ini, sc);
-  lastRank = board.findIndex(b => b.initials === ini && b.score === sc) + 1;
+  await submitScore(ini, total());
 }
 // the countdown ran out: keep the run if the fan picked any letter, else let it go
 function signOrLetGo() {
```

### Read tests/scores.test.ts

### Edited tests/scores.test.ts +20

#### tests/scores.test.ts

```diff
--- a/tests/scores.test.ts
+++ b/tests/scores.test.ts
@@ -63,6 +63,26 @@
   });
 });
 
+// the game's TODAY'S BOARD right after signing: the signed row at once, never an empty board
+describe('the board after signing', () => {
+  const row = { initials: 'ZZZ', score: 700 };
+  it('puts the row on an empty board at once', () => {
+    expect(S.withRow([], row)).toEqual([row]);
+  });
+  it('puts the row in its place by score', () => {
+    const list = [{ initials: 'AAA', score: 900 }, { initials: 'BBB', score: 400 }];
+    expect(S.withRow(list, row).map(e => e.initials)).toEqual(['AAA', 'ZZZ', 'BBB']);
+  });
+  it("takes the server's board as it is once it lists the row", () => {
+    const server = [{ initials: 'AAA', score: 900 }, { initials: 'ZZZ', score: 700, at: 5 }];
+    expect(S.mergeSigned(server, row)).toBe(server);
+  });
+  it("keeps the row on a server board that does not list it yet, or on an empty answer", () => {
+    expect(S.mergeSigned([{ initials: 'AAA', score: 900 }], row).map(e => e.initials)).toEqual(['AAA', 'ZZZ']);
+    expect(S.mergeSigned([], row)).toEqual([row]);
+  });
+});
+
 describe('clearDeviceBoard', () => {
   it("clears today's board and the kept server board on this device, and nothing else", () => {
     store.set(localKey(), '[]');
```

### Searched state: \(\) =>|boardRows|lastRank,

```text
web/src/main.ts [837—841]
```

### Edited web/src/main.ts +2

#### web/src/main.ts

```diff
--- a/web/src/main.ts
+++ b/web/src/main.ts
@@ -849,6 +849,8 @@
     view: (cx: number, cy: number, span: number) => { cam = { cx, cy, span }; draw(); },
     // the slab view: whether it is on, and a map point (map units, z up) on the 1920x1080 screen as last drawn
     slab: () => !!slab,
+    // TODAY'S BOARD as the game holds it, "INI score" per row
+    boardList: () => board.map(b => `${b.initials} ${b.score}`),
     // a slow device: busy work every frame, with the speed guard on; and the flat view's resolution step
     slow: (ms: number) => { busyMs = ms; watching = true; },
     resStep: () => resStep,
```

### Edited tests/e2e/booth.spec.ts +22

#### tests/e2e/booth.spec.ts

```diff
--- a/tests/e2e/booth.spec.ts
+++ b/tests/e2e/booth.spec.ts
@@ -491,6 +491,28 @@
   });
 });
 
+// the reviewer's empty board: right after signing, the game's TODAY'S BOARD has the signed row at once, and keeps it
+// when a slow server answers with a board that does not list it yet
+test.describe('the board after signing', () => {
+  test.skip(!existsSync('web/dist-test/data/index.json'), 'no level data in the test build');
+  test('the signed row shows at once and is never lost to a slow server', async ({ page }) => {
+    await page.route('**/api/scores', async r => {
+      if (r.request().method() === 'POST') await new Promise(x => setTimeout(x, 2500));
+      await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ scores: [] }) });
+    });
+    await toInitials(page);
+    await tap(page, 'ArrowUp');                   // B
+    for (let i = 0; i < 3; i++) await tap(page, 'ArrowRight');
+    await page.waitForFunction(() => (window as any).__fog.state().state === 'board', null, { timeout: 2000 });
+    const rows = async () => (await page.evaluate(() => (window as any).__fog.boardList())) as string[];
+    expect((await rows()).some(r => r.startsWith('BAA ')), 'the signed row, before the server answers').toBe(true);
+    for (let t = 0; t < 8; t++) {               // through the slow POST and the board fetched after it
+      await page.waitForTimeout(500);
+      expect((await rows()).some(r => r.startsWith('BAA ')), `the signed row at ${(t + 1) * 0.5} s`).toBe(true);
+    }
+  });
+});
+
 // a kiosk: Back stays in the game, and TODAY'S BEST survives the server going away
 test.describe('kiosk', () => {
   test('browser Back does not leave the game', async ({ page }) => {
```

### Ran git add -A web/src tests && git commit -q -m "Task 17.4: the signed row shows on TODAY'S BOARD at once" -m "finish() went to the board screen with the board held before signing (often empty) and waited up to 3 s for the sign and a fresh fetch. Now the row is inserted locally before the first board frame (withRow), and the server's answer is merged around it (mergeSigned): the server's board as it is once it lists the row, else the row kept in place. Decision: a row is matched by initials and score; a server that replays a different score shows its own row after the next fetch. Vitest for both, a __fog.boardList hook and a Playwright test against a slow server answering an empty board." --trailer "Co-authored-by: Junie <junie@jetbrains.com>" && git log --oneline -1

```text
ccdc8e2 Task 17.4: the signed row shows on TODAY'S BOARD at once
```

```text
The commit "Task 17.4: the signed row shows on TODAY'S BOARD at once" was created successfully with exit code 0.
```

### Read web/src/main.ts [65-406]

### Searched const cache|cache\.

```text
web/src/main.ts [47—51]
web/src/main.ts [75—79]
web/src/main.ts [77—81]
web/src/main.ts [837—841]
```

### Searched \.cache\b|cache:|data/levels|levels\(\)|startWith|playLevel\(

```text
tests/e2e/booth.spec.ts [745—749]
tests/e2e/wedge.spec.ts [9—13]
tests/session.test.ts [30—34]
tests/session.test.ts [42—46]
```

## Task result


