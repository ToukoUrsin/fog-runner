// The booth scoreboard server (server/server.mjs), run as a real child process on a free port.
// Each block gets its own server and DATA_DIR, so one block's POSTs never count against another's rate limit;
// a block that needs more than RATE_MAX_POSTS spreads them over fresh servers on the same DATA_DIR.
// The server's clock is pinned by tests/support/clock.cjs, so "today" never rolls over mid-test.
// A score is a recorded run the server replays: most blocks use three made-up open-field levels (no GRID data),
// and one block replays the oracle's winning path on the real levels when they are present.
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { fork, ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { Run, Walk, LevelData, NWC, RC, NEAR_POINTS, ASSIST_POINTS } from '../web/src/engine.ts';
import { Recorder, replay, rewindsFor, pingStepper, pingsText, HeardPing, MAX_INPUT_CHARS, MAX_LEVEL_PINGS } from '../web/src/record.ts';
import { pickLevels } from '../web/src/daily.ts';

const SERVER = path.join(__dirname, '..', 'server', 'server.mjs');
const CLOCK = path.join(__dirname, 'support', 'clock.cjs');
const REAL_ROOT = path.join(__dirname, '..', 'web', 'public');
const DAY = '2026-03-14';
const NEXT_DAY = '2026-03-15';
const NOON = `${DAY}T12:00:00.000Z`;
const SECRET = 'TOP SECRET, NOT FOR THE BOOTH';

type Entry = { initials: string; score: number };
type RunBody = { initials: string; levels: string[]; inputs: string[]; pings?: string[]; id?: string; score?: number };
type Server = {
  url: string;
  port: number;
  alive: () => boolean;
  log: string;   // the start line it printed
  setClock: (iso: string) => Promise<void>;
  stop: () => Promise<void>;
};

const temps: string[] = [];
function tempDir(name: string): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `fog-${name}-`));
  temps.push(d);
  return d;
}
afterAll(() => { for (const d of temps) fs.rmSync(d, { recursive: true, force: true }); });

// ---------- three open-field levels: no players, no towers, the goal 2000 units right of the start ----------
const IDS = ['open-1', 'open-2', 'open-3'];
const OPEN_WALK = new Uint8Array(NWC * NWC).fill(1);
function openLevel(id: string): LevelData {
  return { id, start: [1000, 1000], goal: [3000, 1000], dur: 20, players: [], towers: [], events: [], oracle_path: null } as unknown as LevelData;
}
// the open level with one enemy standing 30 units outside sight of the straight walk to the goal, halfway along it
function nearLevel(id: string): LevelData {
  return { ...openLevel(id), players: [{ name: 'Busio', team: 'enemy', fan: false, samples: [[0, 2000, 1000 + RC + 30]], alive: [] }] };
}
function writeLevels(webRoot: string, make = openLevel) {
  const data = path.join(webRoot, 'data');
  fs.mkdirSync(path.join(data, 'levels'), { recursive: true });
  const levels = IDS.map((id, i) => ({ id, tier: i + 1, title: id }));
  fs.writeFileSync(path.join(data, 'index.json'), JSON.stringify({ levels, featured: null, attract: IDS[0] }));
  fs.writeFileSync(path.join(data, 'walk.bin'), OPEN_WALK);
  for (const id of IDS) fs.writeFileSync(path.join(data, 'levels', `${id}.json`), JSON.stringify(make(id)));
}
// what the server should store for these inputs on the open levels
const openScore = (inputs: string[]) => inputs.reduce((sum, s, i) => sum + replay(openLevel(IDS[i]), new Walk(OPEN_WALK), s, rewindsFor(i)).score(), 0);
const WIN = '200f';      // straight right: reaches the goal at frame 148, the rest is ignored
const run = (initials: string, inputs: string[], extra: Partial<RunBody> = {}): RunBody => ({ initials, levels: IDS, inputs, ...extra });
// a run that walks right for `frames` frames on each level and stands still after, unseen until the time is up: per level
// 3.45 progress points a frame, nothing for the time survived
const walked = (initials: string, frames: number, extra: Partial<RunBody> = {}) => run(initials, Array(3).fill(frames ? `${frames}f` : ''), extra);
// the same walk after standing still for `wait` frames first: the same score as walked, other inputs (Task 69.2: the
// server refuses a run whose inputs copy one on today's board)
const waited = (initials: string, wait: number, frames: number) => run(initials, Array(3).fill(`${wait}e${frames}f`));
const pts = (frames: number) => openScore(walked('', frames).inputs);

// A web root with two files, the open levels, a secret next to it and a sibling folder whose name starts with the root's name.
function makeSite(withLevels: boolean, make = openLevel): { webRoot: string } {
  const top = tempDir('site');
  const webRoot = path.join(top, 'web');
  fs.mkdirSync(webRoot);
  fs.mkdirSync(path.join(webRoot, 'sub'));
  fs.writeFileSync(path.join(webRoot, 'index.html'), '<h1>fog runner</h1>');
  fs.writeFileSync(path.join(webRoot, 'board.html'), '<h1>today on the board</h1>');
  fs.writeFileSync(path.join(webRoot, 'app.js'), 'export const ok = 1;');
  fs.writeFileSync(path.join(webRoot, 'map.webp'), Buffer.from('RIFF\0\0\0\0WEBPVP8 '));
  fs.writeFileSync(path.join(top, 'secret.txt'), SECRET);
  fs.mkdirSync(path.join(top, 'web-private'));
  fs.writeFileSync(path.join(top, 'web-private', 'secret.txt'), SECRET);
  if (withLevels) writeLevels(webRoot, make);
  return { webRoot };
}
const SITE = makeSite(true);

// pairing: PAIRING and BOOTH_CODE for the server (Task 39.2); none is a booth server with a code of its own
async function startServer(dataDir: string, now = NOON, webRoot = SITE.webRoot, pairing: NodeJS.ProcessEnv = {}): Promise<Server> {
  const env: NodeJS.ProcessEnv = { ...process.env, PORT: '0', DATA_DIR: dataDir, WEB_ROOT: webRoot, FAKE_NOW: now };
  for (const k of ['FLY_APP_NAME', 'PAIRING', 'BOOTH_CODE', 'STAFF_KEY']) delete env[k];
  Object.assign(env, pairing);
  const child: ChildProcess = fork(SERVER, [], { env, execArgv: ['--require', CLOCK], silent: true });
  let out = '';
  const port = await new Promise<number>((resolve, reject) => {
    let err = '';
    child.stdout!.on('data', (d: Buffer) => {
      out += d.toString();
      const m = /fog-runner on (\d+).*\n/.exec(out);
      if (m) resolve(Number(m[1]));
    });
    child.stderr!.on('data', (d: Buffer) => { err += d.toString(); });
    child.once('exit', code => reject(new Error(`server exited early (${code}): ${err}`)));
  });
  const alive = () => child.exitCode === null && child.signalCode === null;
  return {
    url: `http://127.0.0.1:${port}`,
    port,
    alive,
    log: out,
    setClock: iso => new Promise<void>(resolve => {
      child.once('message', () => resolve());
      child.send({ now: iso });
    }),
    stop: () => new Promise<void>(resolve => {
      if (!alive()) return resolve();
      child.once('exit', () => resolve());
      child.kill();
    }),
  };
}

// Strings are sent as they are; anything else is sent as JSON.
async function post(s: Server, body: unknown, headers: Record<string, string> = {}): Promise<{ status: number; body: string }> {
  const r = await fetch(s.url + '/api/scores', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  return { status: r.status, body: await r.text() };
}
async function board(s: Server): Promise<{ day: string; scores: Entry[] }> {
  const r = await fetch(s.url + '/api/scores');
  expect(r.status).toBe(200);
  return r.json();
}
const plain = (scores: Entry[]): Entry[] => scores.map(({ initials, score }) => ({ initials, score }));
function stored(dataDir: string, day = DAY): Entry[] {
  return plain(JSON.parse(fs.readFileSync(path.join(dataDir, `scores-${day}.json`), 'utf8')));
}
async function healthy(s: Server): Promise<void> {
  const r = await fetch(s.url + '/healthz');
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ ok: true });
  expect(s.alive()).toBe(true);
}
// fetch() resolves "..", so traversal attempts go through node:http, which sends the path untouched.
function rawGet(s: Server, rawPath: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port: s.port, path: rawPath, agent: false }, res => {
      let body = '';
      res.on('data', (d: Buffer) => { body += d.toString(); });
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body }));
    });
    req.on('error', reject);
  });
}
// fetch() undoes Content-Encoding, so the bytes on the wire are read through node:http
function bytesGet(s: Server, p: string, acceptEncoding: string) {
  return new Promise<{ status: number; type?: string; encoding?: string; vary?: string; body: Buffer }>((resolve, reject) => {
    const headers = acceptEncoding ? { 'accept-encoding': acceptEncoding } : {};
    const req = http.get({ host: '127.0.0.1', port: s.port, path: p, agent: false, headers }, res => {
      const chunks: Buffer[] = [];
      res.on('data', (d: Buffer) => chunks.push(d));
      res.on('end', () => resolve({
        status: res.statusCode ?? 0, type: res.headers['content-type'], encoding: res.headers['content-encoding'],
        vary: res.headers.vary, body: Buffer.concat(chunks),
      }));
    });
    req.on('error', reject);
  });
}
// A JSON run body padded to exactly `bytes` bytes.
function paddedBody(bytes: number): string {
  const base = JSON.stringify({ ...walked('PAD', 10), pad: '' });
  return base.replace('"pad":""', `"pad":"${'x'.repeat(bytes - base.length)}"`);
}
// distinct initials for the i-th run: the board lists each initials once
const letters = (i: number) => 'O' + String.fromCharCode(65 + Math.floor(i / 26), 65 + (i % 26));
const LIMIT = 32 * 1024;
const RATE_MAX_POSTS = 30;   // server.mjs: POSTs per IP per minute
// GET /api/scores/stream through node:http; next(n) waits for the n-th board pushed, nextLive(n) for the n-th live
// chase message (event: live, Task 35.4), nextCalls(n) for the n-th split of the line's calls (event: calls, Task 36.2),
// nextPings(n) for the n-th change of the line's pings (event: pings, Task 39.1)
type Pushed = { day: string; scores: (Entry & { at: number })[]; now: number };
function watch(s: Server) {
  const boards: Pushed[] = [];
  const lives: unknown[] = [];
  const calls: unknown[] = [];
  const pings: unknown[] = [];
  let wake = () => {};
  let type = '';
  const req = http.get({ host: '127.0.0.1', port: s.port, path: '/api/scores/stream', agent: false }, res => {
    type = res.headers['content-type'] ?? '';
    let buf = '';
    res.on('data', (d: Buffer) => {
      buf += d.toString();
      for (let i = buf.indexOf('\n\n'); i >= 0; i = buf.indexOf('\n\n')) {
        const lines = buf.slice(0, i).split('\n');
        const data = lines.find(l => l.startsWith('data: '));
        buf = buf.slice(i + 2);
        const list = lines.includes('event: live') ? lives : lines.includes('event: calls') ? calls : lines.includes('event: pings') ? pings : boards;
        if (data) { list.push(JSON.parse(data.slice(6))); wake(); }
      }
    });
  });
  req.on('error', () => {});
  const nth = <T>(list: T[], n: number) => new Promise<T>(resolve => {
    const check = () => { if (list.length >= n) resolve(list[n - 1]); else wake = check; };
    check();
  });
  return {
    next: (n: number) => nth(boards, n), nextLive: (n: number) => nth(lives, n), nextCalls: (n: number) => nth(calls, n),
    nextPings: (n: number) => nth(pings, n),
    lives: () => lives.length, calls: () => calls.length, type: () => type, close: () => req.destroy(),
  };
}

describe('GET /api/scores', () => {
  let s: Server;
  beforeAll(async () => { s = await startServer(tempDir('top')); });
  afterAll(() => s.stop());

  it('starts the day empty', async () => {
    expect(await board(s)).toEqual({ day: DAY, scores: [] });
  });

  it("returns today's top 10, high to low", async () => {
    const frames = [10, 100, 3, 50, 140, 1, 30, 70, 5, 120, 20, 60];
    for (const [i, f] of frames.entries()) {
      const r = await post(s, walked('ABCDEFGHIJKL'.slice(i, i + 1).repeat(3), f));
      expect(r.status).toBe(200);
    }
    const b = await board(s);
    expect(b.day).toBe(DAY);
    expect(b.scores.map(e => e.score)).toEqual(frames.map(pts).sort((a, c) => c - a).slice(0, 10));
    expect(b.scores[0]).toMatchObject({ initials: 'EEE', score: pts(140) });
  });

  it('reports the rank and the replayed score of a new run', async () => {
    const r = await post(s, walked('RNK', 130));
    expect(r.status).toBe(200);
    expect(pts(140)).toBeGreaterThan(pts(130));
    expect(pts(130)).toBeGreaterThan(pts(120));
    expect(JSON.parse(r.body)).toEqual({ ok: true, rank: 2, score: pts(130) });
  });

  it('shows initials, score and time only for runs sent without an id', async () => {
    for (const e of (await board(s)).scores) expect(Object.keys(e).sort()).toEqual(['at', 'initials', 'score']);
  });

  it('answers other methods with 405', async () => {
    const r = await fetch(s.url + '/api/scores', { method: 'DELETE' });
    expect(r.status).toBe(405);
    expect((await board(s)).scores.length).toBe(10);
  });
});

describe('POST /api/scores validation', () => {
  const dataDir = tempDir('valid');
  let s: Server;
  beforeAll(async () => { s = await startServer(dataDir); });
  afterAll(() => s.stop());

  const win = openScore([WIN, WIN, WIN]);
  it('accepts three letters and uppercases them', async () => {
    expect((await post(s, walked('abc', 10))).status).toBe(200);
    expect((await post(s, run('XyZ', [WIN, WIN, WIN]))).status).toBe(200);
    expect(plain((await board(s)).scores)).toEqual([{ initials: 'XYZ', score: win }, { initials: 'ABC', score: pts(10) }]);
  });

  const ok = { levels: IDS, inputs: ['10f', '10f', '10f'] };
  const inputs = (one: unknown) => ({ ...ok, initials: 'INP', inputs: ['10f', one, '10f'] });
  const bad: [string, unknown][] = [
    ['two letters', { ...ok, initials: 'AB' }],
    ['four letters', { ...ok, initials: 'ABCD' }],
    ['a digit', { ...ok, initials: 'A1C' }],
    ['a space', { ...ok, initials: 'A C' }],
    ['padding around letters', { ...ok, initials: ' AB' }],
    ['punctuation', { ...ok, initials: 'AB?' }],
    ['a non-ASCII letter', { ...ok, initials: 'ÄBC' }],
    ['empty initials', { ...ok, initials: '' }],
    ['numeric initials', { ...ok, initials: 123 }],
    ['null initials', { ...ok, initials: null }],
    ['missing initials', ok],
    ['a score and no run', { initials: 'OLD', score: 100 }],
    ['missing levels', { initials: 'LVL', inputs: ok.inputs }],
    ['levels as a string', { ...ok, initials: 'LVL', levels: IDS.join(',') }],
    ['two levels', { ...ok, initials: 'LVL', levels: IDS.slice(0, 2) }],
    ['four levels', { ...ok, initials: 'LVL', levels: [...IDS, IDS[0]] }],
    ['a numeric level id', { ...ok, initials: 'LVL', levels: [IDS[0], 2, IDS[2]] }],
    ['missing inputs', { initials: 'INP', levels: IDS }],
    ['two inputs', { ...ok, initials: 'INP', inputs: ['10f', '10f'] }],
    ['a numeric input', inputs(10)],
    ['a null input', inputs(null)],
    ['an unknown direction', inputs('10x')],
    ['an uppercase direction', inputs('10F')],
    ['a zero count', inputs('0f')],
    ['a leading zero', inputs('05f')],
    ['a count over 9999', inputs('10000f')],
    ['a direction without a count', inputs('f')],
    ['a count without a direction', inputs('10')],
    ['a negative count', inputs('-5f')],
    ['spaces', inputs('10 f')],
    [`an input over ${MAX_INPUT_CHARS} characters`, inputs('1e1f'.repeat(MAX_INPUT_CHARS / 4 + 1))],
    ['a short run id', { ...ok, initials: 'IDS', id: 'abc' }],
    ['an uppercase run id', { ...ok, initials: 'IDS', id: 'ABCDEFGH12' }],
    ['a numeric run id', { ...ok, initials: 'IDS', id: 12345678 }],
  ];
  // more cases than one IP may POST in a minute, so each batch gets a fresh server on the same DATA_DIR
  for (let first = 0; first < bad.length; first += RATE_MAX_POSTS) {
    const batch = bad.slice(first, first + RATE_MAX_POSTS);
    describe(`cases ${first + 1} to ${first + batch.length}`, () => {
      let fresh: Server;
      beforeAll(async () => { fresh = await startServer(dataDir); });
      afterAll(() => fresh.stop());
      for (const [name, body] of batch) {
        it(`rejects ${name} with 400`, async () => {
          expect((await post(fresh, body)).status).toBe(400);
        });
      }
    });
  }

  it('stores none of the rejected runs', async () => {
    const expected = [{ initials: 'XYZ', score: win }, { initials: 'ABC', score: pts(10) }];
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

  it('a run unseen at the time limit is paid its progress points only, as in the engine', async () => {
    const r = await post(s, walked('UNS', 40));   // 40 frames of 11.5 units: 23% of the way, 138 progress points
    expect(JSON.parse(r.body).score).toBe(3 * 138);
  });

  it('input after the level ended changes nothing', async () => {
    const late = '1e200f';   // level 3 a frame later than WIN, so this run is not a copy of it
    const r = await post(s, run('PAS', ['148f9999d', WIN, late]));
    expect(r.status).toBe(200);
    expect(JSON.parse(r.body).score).toBe(openScore([WIN, WIN, late]));
  });

  it("refuses level ids that are not today's three with 400", async () => {
    for (const levels of [['open-1', 'open-2', 'nope'], [...IDS].reverse(), ['open-1', 'open-1', 'open-1']]) {
      expect((await post(s, run('IDS', [WIN, WIN, WIN], { levels }))).status).toBe(400);
    }
    expect(plain((await board(s)).scores).some(e => e.initials === 'IDS')).toBe(false);
  });

  it('stores a run sent twice (an offline booth retrying) once', async () => {
    const body = walked('TWC', 41, { id: 'retry0001' });
    const first = JSON.parse((await post(s, body)).body);
    const again = JSON.parse((await post(s, body)).body);
    expect(again).toEqual(first);
    expect(stored(dataDir).filter(e => e.initials === 'TWC')).toHaveLength(1);
  });
});

// Task 69.2, the judges' cases: "A run's inputs can be re-posted under a new id and new initials." and "POST
// /api/scores with empty inputs returned 200 rank 4 (rescored to 0)"
describe('runs the board refuses', () => {
  const dataDir = tempDir('refused');
  let s: Server;
  beforeAll(async () => { s = await startServer(dataDir); });
  afterAll(() => s.stop());
  const error = (r: { body: string }) => JSON.parse(r.body).error;

  it('refuses a run with no input, or one that scores 0, with 400 and the reason', async () => {
    const empty = await post(s, walked('EMP', 0));
    expect(empty.status).toBe(400);
    expect(error(empty)).toBe('no input');
    const still = await post(s, run('STL', ['5e', '5e', '5e']));
    expect(still.status).toBe(400);
    expect(error(still)).toBe('the run scores 0');
  });

  it("refuses a copy of a run on today's board under a new id and initials, input after the level ended included", async () => {
    const first = await post(s, run('ORG', [WIN, WIN, WIN], { id: 'original01' }));
    expect(first.status).toBe(200);
    for (const copy of [run('CPY', [WIN, WIN, WIN], { id: 'copycat001' }), run('CPZ', ['148f9999d', WIN, '200f5e'])]) {
      const r = await post(s, copy);
      expect(r.status).toBe(400);
      expect(error(r)).toBe("the same inputs as a run on today's board");
    }
  });

  it('still stores a retry of the same run once, and a run that differs on one level', async () => {
    const again = await post(s, run('ORG', [WIN, WIN, WIN], { id: 'original01' }));
    expect(again.status).toBe(200);
    expect((await post(s, run('ONE', [WIN, WIN, '1e200f']))).status).toBe(200);
    expect(stored(dataDir).map(e => e.initials).sort()).toEqual(['ONE', 'ORG']);
  });

  it('keeps what it compares off the board', async () => {
    for (const e of (await board(s)).scores) expect(Object.keys(e)).not.toContain('moves');
  });
});

// Task 23, the reviewer's case: "my ZZZ run was replaced by another tester's ZZZ". Every run is its own row, top 10
// by score, ties by the earlier run, in the game and on the server alike.
describe('one board: the server and the game list the same rows', () => {
  const dataDir = tempDir('onerow');
  let s: Server;
  let S: typeof import('../web/src/scores.ts');
  beforeAll(async () => {
    s = await startServer(dataDir);
    vi.stubGlobal('BroadcastChannel', undefined);
    S = await import('../web/src/scores.ts');
  });
  afterAll(() => { vi.unstubAllGlobals(); return s.stop(); });
  const runs = [['ZZZ', 100], ['AAA', 50], ['ZZZ', 90], ['BBB', 120], ['AAA', 60], ['ZZZ', 100], ['AAA', 50]] as const;

  it('each signed row merges into the game board as the server merges it: one row per run', async () => {
    let game: Entry[] = [];
    for (const [i, [initials, frames]] of runs.entries()) {
      expect((await post(s, waited(initials, i + 1, frames))).status).toBe(200);
      const server = (await board(s)).scores as (Entry & { at: number })[];
      // as main.ts signs it, on the booth's clock: here the server's (pinned by clock.cjs), half a second before it stored the run
      const row = { initials, score: pts(frames), at: Math.max(...server.map(e => e.at)) - 500 };
      game = S.withRow(game, row);
      expect(plain(game)).toEqual(plain(server));
      expect(S.mergeSigned(server, row), 'the server lists the signed run: it is not added twice').toBe(server);
    }
    const best = [['BBB', 120], ['ZZZ', 100], ['ZZZ', 100], ['ZZZ', 90], ['AAA', 60], ['AAA', 50], ['AAA', 50]] as const;
    expect(plain(game)).toEqual(best.map(([initials, f]) => ({ initials, score: pts(f) })));
  });

  it('lists a tie with the earlier run first', async () => {
    const zzz = (await board(s)).scores.filter(e => e.score === pts(100)) as (Entry & { at: number })[];
    expect(zzz).toHaveLength(2);
    expect(zzz[0].at).toBeLessThanOrEqual(zzz[1].at);
  });

  it('keeps every run on disk', () => {
    expect(stored(dataDir)).toHaveLength(runs.length);
  });

  it('reports the rank of the run itself, a lower run with the same initials too', async () => {
    const r = JSON.parse((await post(s, walked('ZZZ', 10))).body);
    expect(r).toEqual({ ok: true, rank: runs.length + 1, score: pts(10) });
  });

  it('a tie ranks below the earlier run with the same score', async () => {
    const r = JSON.parse((await post(s, walked('CCC', 100))).body);
    expect(r).toEqual({ ok: true, rank: 4, score: pts(100) });
  });

  it('shows the top 10 by score', async () => {
    for (const [initials, frames] of [['DDD', 5], ['EEE', 4]] as const) expect((await post(s, walked(initials, frames))).status).toBe(200);
    const b = (await board(s)).scores;
    expect(b).toHaveLength(10);
    expect(b.map(e => e.score)).toEqual([...b.map(e => e.score)].sort((x, y) => y - x));
    expect(stored(dataDir)).toHaveLength(runs.length + 4);
  });
});

// Task 59.4: "after signing, the game's own TODAY'S BOARD listed my one run twice; /api/scores had one" (the booth's
// clock minutes off the server's). The server lists each run with the id it was sent with; the game finds it by that.
describe('the board lists each run with its run id', () => {
  let s: Server;
  let S: typeof import('../web/src/scores.ts');
  beforeAll(async () => {
    s = await startServer(tempDir('runid'));
    vi.stubGlobal('BroadcastChannel', undefined);
    S = await import('../web/src/scores.ts');
  });
  afterAll(() => { vi.unstubAllGlobals(); return s.stop(); });

  it('a run sent with an id is listed with it, once, and the game does not add its signed row again', async () => {
    expect((await post(s, walked('ONE', 60, { id: 'booth0001' }))).status).toBe(200);
    expect((await post(s, walked('TWO', 30))).status).toBe(200);
    expect((await post(s, walked('ONE', 60, { id: 'booth0001' }))).status).toBe(200);   // an offline retry
    const server = (await board(s)).scores as (Entry & { at: number; run?: string })[];
    expect(server.map(e => [e.initials, e.run])).toEqual([['ONE', 'booth0001'], ['TWO', undefined]]);
    const row = { initials: 'ONE', score: pts(60), at: server[0].at - 5 * 60000, run: 'booth0001' };   // a booth 5 min slow
    const game = S.mergeSigned(server, row);
    expect(game).toBe(server);
    expect(S.rankOf(game, row)).toBe(1);
  });
});

describe('a replayed run with a near miss', () => {
  let s: Server;
  beforeAll(async () => { s = await startServer(tempDir('near'), NOON, makeSite(true, nearLevel).webRoot); });
  afterAll(() => s.stop());

  // as the game plays it: right held until the level ends, each engine frame recorded
  function played(id: string): { live: Run; input: string } {
    const live = new Run(nearLevel(id), new Walk(OPEN_WALK)), rec = new Recorder();
    while (!live.outcome) { live.step(1, 0); rec.push(1, 0); }
    return { live, input: rec.text() };
  }

  it('scores the same on the server as in the game, near miss points included', async () => {
    const games = IDS.map(played);
    for (const g of games) expect(g.live.nearMisses.map(n => n.name)).toEqual(['Busio']);
    const inGame = games.reduce((sum, g) => sum + g.live.score(), 0);
    expect(inGame).toBe(openScore([WIN, WIN, WIN]) + 3 * NEAR_POINTS);
    const r = await post(s, run('NMS', games.map(g => g.input)));
    expect(r.status).toBe(200);
    expect(JSON.parse(r.body).score).toBe(inGame);
  });
});

// Task 61.2: the open level with one enemy standing 200 units outside sight of the straight walk, halfway along it; a
// phone pings him as the level starts, so walking right past him is a line assist
const ASSIST_AT: [number, number] = [2000, 1000 + RC + 200];
function assistLevel(id: string): LevelData {
  return { ...openLevel(id), players: [{ name: 'Busio', team: 'enemy', fan: false, samples: [[0, ...ASSIST_AT]], alive: [] }] };
}
describe('a replayed run with line assists', () => {
  let s: Server;
  const site = makeSite(true, assistLevel);
  beforeAll(async () => { s = await startServer(tempDir('assist'), NOON, site.webRoot); });
  afterAll(() => s.stop());

  const PINGS: HeardPing[] = [[0, ...ASSIST_AT, 1], [0, ...ASSIST_AT, 2]];
  // as the game plays it: the pings heard, right held until the level ends, each engine frame recorded
  function played(id: string): { live: Run; input: string } {
    const live = new Run(assistLevel(id), new Walk(OPEN_WALK)), rec = new Recorder(), step = pingStepper(live, PINGS);
    while (!live.outcome) { step(1, 0); rec.push(1, 0); }
    return { live, input: rec.text() };
  }

  it('scores the assists from the recorded pings, as the game did; without them it scores none', async () => {
    const games = IDS.map(played);
    for (const g of games) expect(g.live.assists.map(a => [a.name, a.phones])).toEqual([['Busio', 2]]);
    const inGame = games.reduce((sum, g) => sum + g.live.score(), 0);
    expect(inGame).toBe(openScore([WIN, WIN, WIN]) + 3 * ASSIST_POINTS);
    const withPings = await post(s, run('LAS', games.map(g => g.input), { pings: Array(3).fill(pingsText(PINGS)) }));
    expect(withPings.status).toBe(200);
    expect(JSON.parse(withPings.body).score).toBe(inGame);
    // the same inputs again would be a copy of LAS (Task 69.2), so the run without pings goes to a server of its own
    const other = await startServer(tempDir('assist-nop'), NOON, site.webRoot);
    try {
      const without = await post(other, run('NOP', games.map(g => g.input)));
      expect(JSON.parse(without.body).score).toBe(inGame - 3 * ASSIST_POINTS);
    } finally {
      await other.stop();
    }
  });

  it('answers pings that are not three recorded ping texts with 400', async () => {
    const inputs = [WIN, WIN, WIN];
    for (const pings of [['', ''], ['', '', 'x'], ['5:1:1:1;4:1:1:1', '', ''], 'none'])
      expect((await post(s, { ...run('BAD', inputs), pings })).status).toBe(400);
  });
});

// Task 50.2: the open level with one enemy 100 units inside sight of the straight walk to the goal: walking right is
// seen near x = 2030; 200 units lower the walk passes it unseen
function seenLevel(id: string): LevelData {
  return { ...openLevel(id), players: [{ name: 'Busio', team: 'enemy', fan: false, samples: [[0, 2500, 1000 + RC - 100]], alive: [] }] };
}
describe('a replayed run with the rewind on level 1', () => {
  let s: Server;
  beforeAll(async () => { s = await startServer(tempDir('rewind'), NOON, makeSite(true, seenLevel).webRoot); });
  afterAll(() => s.stop());

  // as the game plays level i: right until seen; after a rewind 18 frames down (200 units), then right to the goal
  function played(id: string, i: number): { live: Run; input: string } {
    const live = new Run(seenLevel(id), new Walk(OPEN_WALK), rewindsFor(i)), rec = new Recorder();
    const hold = (dx: number, dy: number, until: () => boolean) => {
      while (!live.outcome && !until()) { live.step(dx, dy); rec.push(dx, dy); }
    };
    hold(1, 0, () => live.rewound !== null);
    let down = 18;
    hold(0, -1, () => down-- === 0);
    hold(1, 0, () => false);
    return { live, input: rec.text() };
  }

  it('scores the same on the server as in the game: level 1 rewound and reached, the others caught', async () => {
    const games = IDS.map(played);
    expect(games.map(g => g.live.outcome?.kind)).toEqual(['reached', 'caught', 'caught']);
    expect(games[0].live.rewound).not.toBeNull();
    expect(replay(seenLevel(IDS[0]), new Walk(OPEN_WALK), games[0].input).outcome?.kind).toBe('caught');
    const inGame = games.reduce((sum, g) => sum + g.live.score(), 0);
    const r = await post(s, run('RWD', games.map(g => g.input)));
    expect(r.status).toBe(200);
    expect(JSON.parse(r.body).score).toBe(inGame);
  });
});

describe('a server without level data', () => {
  let s: Server;
  beforeAll(async () => { s = await startServer(tempDir('nolevels'), NOON, makeSite(false).webRoot); });
  afterAll(() => s.stop());

  it('answers a run with 503, stores nothing and stays up', async () => {
    expect((await post(s, walked('NOD', 10))).status).toBe(503);
    expect((await board(s)).scores).toEqual([]);
    await healthy(s);
  });
});

describe('POST /api/scores bodies', () => {
  const dataDir = tempDir('body');
  let s: Server;
  beforeAll(async () => { s = await startServer(dataDir); });
  afterAll(() => s.stop());

  for (const body of ['not json', '', '{"initials":"ABC",', 'null', '[]', '"ABC"', '42']) {
    it(`answers ${JSON.stringify(body)} with 400`, async () => {
      expect((await post(s, body)).status).toBe(400);
    });
  }

  it('the limit fits three of the longest inputs with the most pings', () => {
    const most = Array.from({ length: MAX_LEVEL_PINGS }, (_, k): HeardPing => [100000 + k, 14999, 14999, 9999]);
    const longest = run('MAX', Array(3).fill('1e1f'.repeat(MAX_INPUT_CHARS / 4)), { id: 'x'.repeat(40), pings: Array(3).fill(pingsText(most)) });
    expect(Buffer.byteLength(JSON.stringify(longest))).toBeLessThan(LIMIT);
  });

  it('accepts a body of exactly 32 KB', async () => {
    const body = paddedBody(LIMIT);
    expect(Buffer.byteLength(body)).toBe(LIMIT);
    expect((await post(s, body)).status).toBe(200);
  });

  it('answers a body over 32 KB with 400', async () => {
    const body = paddedBody(LIMIT + 1);
    expect(Buffer.byteLength(body)).toBe(LIMIT + 1);
    expect((await post(s, body)).status).toBe(400);
  });

  it('answers a very large body with 400', async () => {
    expect((await post(s, paddedBody(2000000))).status).toBe(400);
  });

  it('stored only the 32 KB run and is still up', async () => {
    expect(stored(dataDir)).toEqual([{ initials: 'PAD', score: pts(10) }]);
    await healthy(s);
  });
});

describe('POST /api/scores rate limit', () => {
  const dataDir = tempDir('rate');
  let s: Server;
  beforeAll(async () => { s = await startServer(dataDir); });
  afterAll(() => s.stop());

  it(`allows ${RATE_MAX_POSTS} POSTs a minute from one IP and answers the next with 429`, async () => {
    for (let i = 0; i < RATE_MAX_POSTS; i++) expect((await post(s, walked(letters(i), i + 1))).status).toBe(200);
    expect((await post(s, run('ZZZ', [WIN, WIN, WIN]))).status).toBe(429);
  });

  it('is not fooled by a forged fly-client-ip header off Fly', async () => {
    expect((await post(s, run('ZZZ', [WIN, WIN, WIN]), { 'fly-client-ip': '10.1.2.3' })).status).toBe(429);
  });

  it('stores nothing that was refused, and reads still work', async () => {
    const all = stored(dataDir);
    expect(all.length).toBe(RATE_MAX_POSTS);
    expect(all.some(e => e.initials === 'ZZZ')).toBe(false);
    expect((await board(s)).scores.length).toBe(10);
  });
});

describe('persistence', () => {
  it(`writes DATA_DIR/scores-YYYY-MM-DD.json and survives a restart`, async () => {
    const dataDir = tempDir('persist');
    const first = await startServer(dataDir);
    for (const [initials, frames] of [['ONE', 10], ['TWO', 100], ['SIX', 60]] as const) {
      expect((await post(first, walked(initials, frames))).status).toBe(200);
    }
    await first.stop();
    const expected = [{ initials: 'TWO', score: pts(100) }, { initials: 'SIX', score: pts(60) }, { initials: 'ONE', score: pts(10) }];
    expect(stored(dataDir)).toEqual(expected);

    const second = await startServer(dataDir);
    try {
      expect(await board(second).then(b => ({ day: b.day, scores: plain(b.scores) }))).toEqual({ day: DAY, scores: expected });
    } finally {
      await second.stop();
    }
  });

  it('starts an empty board when the UTC day changes, keeping yesterday on disk', async () => {
    const dataDir = tempDir('midnight');
    const s = await startServer(dataDir, `${DAY}T23:59:00.000Z`);
    try {
      expect((await post(s, walked('OLD', 90))).status).toBe(200);
      await s.setClock(`${NEXT_DAY}T00:00:05.000Z`);
      expect(await board(s)).toEqual({ day: NEXT_DAY, scores: [] });
      expect((await post(s, walked('NEW', 10))).status).toBe(200);
      expect(plain((await board(s)).scores)).toEqual([{ initials: 'NEW', score: pts(10) }]);
      expect(stored(dataDir, DAY)).toEqual([{ initials: 'OLD', score: pts(90) }]);
      expect(stored(dataDir, NEXT_DAY)).toEqual([{ initials: 'NEW', score: pts(10) }]);
    } finally {
      await s.stop();
    }
  });

  it('a restart on a later day starts empty too', async () => {
    const dataDir = tempDir('nextday');
    fs.writeFileSync(path.join(dataDir, `scores-${DAY}.json`), JSON.stringify([{ initials: 'OLD', score: 900, at: 0 }]));
    const s = await startServer(dataDir, `${NEXT_DAY}T08:00:00.000Z`);
    try {
      expect(await board(s)).toEqual({ day: NEXT_DAY, scores: [] });
    } finally {
      await s.stop();
    }
  });

  it('a damaged scores file reads as an empty board, not a crash', async () => {
    const dataDir = tempDir('damaged');
    fs.writeFileSync(path.join(dataDir, `scores-${DAY}.json`), '{"not":"a list"}');
    const s = await startServer(dataDir);
    try {
      expect(await board(s)).toEqual({ day: DAY, scores: [] });
      expect((await post(s, walked('FIX', 5))).status).toBe(200);
      expect(stored(dataDir)).toEqual([{ initials: 'FIX', score: pts(5) }]);
      await healthy(s);
    } finally {
      await s.stop();
    }
  });
});

// Task 24, the reviewer's case: "the hosted board lost my signed run within minutes (the server restarted)". A server
// without DATA_DIR keeps the board in memory only, so a restart loses it; the device asks which of its runs the server
// holds (GET /api/scores?have=) and posts the others again (web/src/scores.ts resendLost).
async function held(s: Server, ids: string): Promise<string[]> {
  const r = await fetch(`${s.url}/api/scores?have=${ids}`);
  expect(r.status).toBe(200);
  return (await r.json()).have;
}
describe('a signed run survives a server restart', () => {
  const body = walked('RST', 80, { id: 'restart001' });

  it('a restart without DATA_DIR loses the run, a re-post brings it back as one row', async () => {
    const first = await startServer('');
    try {
      expect((await post(first, body)).status).toBe(200);
      expect(await held(first, 'restart001')).toEqual(['restart001']);
    } finally {
      await first.stop();
    }
    const second = await startServer('');
    try {
      expect(await held(second, 'restart001,othervalid1')).toEqual([]);
      expect(JSON.parse((await post(second, body)).body)).toEqual({ ok: true, rank: 1, score: pts(80) });
      expect(JSON.parse((await post(second, body)).body)).toEqual({ ok: true, rank: 1, score: pts(80) });
      expect(plain((await board(second)).scores)).toEqual([{ initials: 'RST', score: pts(80) }]);
      expect(await held(second, 'restart001,othervalid1')).toEqual(['restart001']);
    } finally {
      await second.stop();
    }
  });

  it('answers the board as well, and ignores ids that are not run ids', async () => {
    const s = await startServer('');
    try {
      await post(s, body);
      const r = await (await fetch(`${s.url}/api/scores?have=restart001,BAD,${'x'.repeat(41)},,../x`)).json();
      expect(r.day).toBe(DAY);
      expect(plain(r.scores)).toEqual([{ initials: 'RST', score: pts(80) }]);
      expect(r.have).toEqual(['restart001']);
      expect(await held(s, '')).toEqual([]);
      expect(Object.keys(await board(s)).sort()).toEqual(['day', 'scores']);
    } finally {
      await s.stop();
    }
  });
});

describe('static files and health', () => {
  let s: Server;
  beforeAll(async () => { s = await startServer(tempDir('static')); });
  afterAll(() => s.stop());

  it('answers /healthz with 200', async () => {
    await healthy(s);
  });

  it('serves index.html at /', async () => {
    const r = await fetch(s.url + '/');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toContain('text/html');
    expect(await r.text()).toContain('fog runner');
  });

  it('serves the second-monitor board at /board', async () => {
    const r = await fetch(s.url + '/board');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toContain('text/html');
    expect(await r.text()).toContain('today on the board');
  });

  it('serves other files with their type', async () => {
    const r = await fetch(s.url + '/app.js');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('text/javascript');
  });

  it('answers a missing file or a folder with 404', async () => {
    expect((await fetch(s.url + '/missing.js')).status).toBe(404);
    expect((await fetch(s.url + '/sub')).status).toBe(404);
  });

  // the cold load (Task 27.4): text and the walk grid go compressed to a browser that asks, as it is to one that does not
  it('sends text and the walk grid compressed, Brotli before gzip, and plain without Accept-Encoding', async () => {
    const want = fs.readFileSync(path.join(SITE.webRoot, 'data', 'walk.bin'));
    const br = await bytesGet(s, '/data/walk.bin', 'gzip, deflate, br');
    expect([br.encoding, br.vary]).toEqual(['br', 'accept-encoding']);
    expect(br.body.length).toBeLessThan(want.length / 10);
    expect(zlib.brotliDecompressSync(br.body).equals(want)).toBe(true);
    const gz = await bytesGet(s, '/data/index.json', 'gzip');
    expect(gz.encoding).toBe('gzip');
    expect(zlib.gunzipSync(gz.body).toString('utf8')).toBe(fs.readFileSync(path.join(SITE.webRoot, 'data', 'index.json'), 'utf8'));
    const none = await bytesGet(s, '/data/walk.bin', '');
    expect(none.encoding).toBeUndefined();
    expect(none.body.equals(want)).toBe(true);
  });

  it('sends the same compressed bytes twice, and leaves an image as it is', async () => {
    const a = await bytesGet(s, '/app.js', 'br'), b = await bytesGet(s, '/app.js', 'br');
    expect(b.body.equals(a.body)).toBe(true);
    expect(zlib.brotliDecompressSync(b.body).toString('utf8')).toBe('export const ok = 1;');
    const img = await bytesGet(s, '/map.webp', 'gzip, br');
    expect([img.status, img.type, img.encoding]).toEqual([200, 'image/webp', undefined]);
  });

  const escapes = [
    '/../secret.txt',
    '/../../secret.txt',
    '/%2e%2e/secret.txt',
    '/%2E%2E/%2E%2E/secret.txt',
    '/..%2fsecret.txt',
    '/..%2f..%2fsecret.txt',
    '/%2e%2e%2fsecret.txt',
    '/..%5csecret.txt',
    '/sub/..%2f..%2fsecret.txt',
    '/../web-private/secret.txt',
    '/..%2fweb-private%2fsecret.txt',
  ];
  for (const p of escapes) {
    it(`does not leave WEB_ROOT for ${p}`, async () => {
      const r = await rawGet(s, p);
      expect([400, 403, 404]).toContain(r.status);
      expect(r.body).not.toContain(SECRET);
    });
  }

  for (const p of ['/%E0%A4%A', '/%', '/%00', '/index.html%00.js']) {
    it(`answers the malformed path ${p} with 400 and stays up`, async () => {
      expect((await rawGet(s, p)).status).toBe(400);
      await healthy(s);
    });
  }
});

describe('GET /api/scores/stream', () => {
  let s: Server;
  beforeAll(async () => { s = await startServer(tempDir('stream')); });
  afterAll(() => s.stop());

  it('pushes the board on connect and again on each new score', async () => {
    const w = watch(s);
    try {
      expect(await w.next(1)).toEqual({ day: DAY, scores: [], now: expect.any(Number) });
      expect(w.type()).toBe('text/event-stream');
      expect((await post(s, walked('SSE', 50))).status).toBe(200);
      const pushed = await w.next(2);
      expect(plain(pushed.scores)).toEqual([{ initials: 'SSE', score: pts(50) }]);
      // Task 35.2: the server's clock comes with each push, so /board can tell the run just signed by its time
      expect(pushed.now - pushed.scores[0].at).toBeGreaterThanOrEqual(0);
      expect(pushed.now - pushed.scores[0].at).toBeLessThan(5000);
    } finally {
      w.close();
    }
  });

  it('answers other methods with 405 and keeps serving after a watcher leaves', async () => {
    expect((await fetch(s.url + '/api/scores/stream', { method: 'POST' })).status).toBe(405);
    expect((await post(s, walked('AFT', 5))).status).toBe(200);
    await healthy(s);
  });
});

// Task 35.4: the game's live chase message, re-sent at once to every /board watching; the server keeps nothing
describe('POST /api/live', () => {
  let s: Server;
  beforeAll(async () => { s = await startServer(tempDir('live'), NOON, SITE.webRoot, { BOOTH_CODE: 'RELY' }); });
  afterAll(() => s.stop());

  const liveRun = { id: 'open-1', level: 0, levels: 3, phase: 'play', data: 'data/', runner: [1200, 1000], trail: [], enemies: [{ name: 'Busio', x: 2000, y: 2300 }] };
  const message = (seq: number, run: unknown = liveRun) => ({ src: 'game1', seq, run });
  const postLive = (body: unknown) => fetch(s.url + '/api/live', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body),
  });

  // with the booth code of the booth that follows the game (Task 39.2), so /board puts it in its QR code
  it('sends the message on to every watcher as it came, with its booth code, and answers 204', async () => {
    const a = watch(s), b = watch(s);
    try {
      await a.next(1); await b.next(1);
      const r = await postLive(message(1));
      expect(r.status).toBe(204);
      expect(await a.nextLive(1)).toEqual({ ...message(1), b: 'RELY' });
      expect(await b.nextLive(1)).toEqual({ ...message(1), b: 'RELY' });
      expect((await postLive(message(2, null))).status).toBe(204);
      expect(await a.nextLive(2)).toEqual({ ...message(2, null), b: 'RELY' });
    } finally {
      a.close(); b.close();
    }
  });

  it('keeps nothing: a board connecting later hears only the board, and GET /api/scores is unchanged', async () => {
    expect((await postLive(message(3))).status).toBe(204);
    const w = watch(s);
    try {
      expect(await w.next(1)).toEqual({ day: DAY, scores: [], now: expect.any(Number) });
      await new Promise(res => setTimeout(res, 300));
      expect(w.lives()).toBe(0);
      expect(await board(s)).toEqual({ day: DAY, scores: [] });
    } finally {
      w.close();
    }
  });

  const bad: [string, unknown][] = [
    ['not JSON', '{"src":'],
    ['no src', { seq: 1, run: null }],
    ['no seq', { src: 'g', run: null }],
    ['a fractional seq', { src: 'g', seq: 1.5, run: null }],
    ['a long src', { src: 'g'.repeat(41), seq: 1, run: null }],
    ['no run', { src: 'g', seq: 1 }],
    ['a run without enemies', message(1, { ...liveRun, enemies: undefined })],
    ['a map from elsewhere', message(1, { ...liveRun, data: 'https://example.com/' })],
    ['a body over 8 KB', message(1, { ...liveRun, trail: Array.from({ length: 1000 }, () => [12345, 12345]) })],
  ];
  for (const [why, body] of bad) {
    it(`refuses ${why} with 400 and sends nothing on`, async () => {
      const w = watch(s);
      try {
        await w.next(1);
        expect((await postLive(body)).status).toBe(400);
        await new Promise(res => setTimeout(res, 100));
        expect(w.lives()).toBe(0);
      } finally {
        w.close();
      }
    });
  }

  it('answers other methods with 405', async () => {
    expect((await fetch(s.url + '/api/live')).status).toBe(405);
  });

  it('takes ten a second from one game, and slows down a flood', async () => {
    const paced: number[] = [];
    for (let i = 0; i < 20; i++) {
      paced.push((await postLive(message(100 + i))).status);
      await new Promise(res => setTimeout(res, 100));
    }
    expect(paced.every(c => c === 204)).toBe(true);
    // 40 at once land in at most two of the server's seconds, 15 each at most
    const flood = await Promise.all(Array.from({ length: 40 }, (_, i) => postLive(message(200 + i)).then(r => r.status)));
    expect(flood.filter(c => c === 429).length).toBeGreaterThanOrEqual(10);
    // another game window behind the same router still gets through
    expect((await postLive({ ...message(1), src: 'game2' })).status).toBe(204);
    await new Promise(res => setTimeout(res, 1100));
    expect((await postLive(message(300))).status).toBe(204);
  });
});

// Task 36.2: the line's calls. Phones call each level MADE IT or CAUGHT while its intro plays; the server learns where the
// run stands from the game's live messages and keeps the calls of the current run only, in memory. A booth server
// (Task 39.2) keeps them under its one code, here BOOTH_CODE=TEST.
const BOOTH = { BOOTH_CODE: 'TEST' };
describe('the line calls each level (/api/calls)', () => {
  let s: Server;
  let dataDir: string;
  beforeAll(async () => { dataDir = tempDir('calls'); s = await startServer(dataDir, NOON, SITE.webRoot, BOOTH); });
  afterAll(() => s.stop());

  type View = { line: Record<string, unknown> | null; yours?: string | null; yourRight?: number };
  const sleep = (ms: number) => new Promise(res => setTimeout(res, ms));
  let seq = 0;
  // where the game stands, as live.ts liveRun sends it (only what the calls read, plus what /api/live requires)
  const at = (level: number, phase: string, outcome: string | null = null) => ({
    id: IDS[level], level, levels: 3, phase, data: 'data/', goalName: 'the goal', runner: [1000, 1000], trail: [], enemies: [], outcome,
  });
  // paced under the relay's 15 messages a second per game
  async function live(run: unknown, src = 'booth') {
    const r = await fetch(s.url + '/api/live', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ src, seq: ++seq, run }) });
    expect(r.status).toBe(204);
    await sleep(70);
  }
  const view = async (phone?: string): Promise<View> => (await fetch(s.url + '/api/calls?b=TEST' + (phone ? `&phone=${phone}` : ''))).json();
  // a call for the booth TEST unless the body names another code (b: undefined sends none)
  const call = (body: unknown) => fetch(s.url + '/api/calls', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify({ b: 'TEST', ...(body as object) }),
  });
  // a call on the level the line shows now
  async function callNow(phone: string, made: 'made' | 'caught') {
    const { line } = await view();
    const r = await call({ phone, run: line?.run, level: line?.level, call: made });
    return { status: r.status, body: await r.json() };
  }
  const phone = (i: number) => `phone${String(i).padStart(4, '0')}`;
  const split = async () => (await view()).line!;

  it('has nothing to call before a game plays', async () => {
    expect(await view()).toEqual({ line: null });
    expect((await call({ phone: phone(1), run: 1, level: 0, call: 'made' })).status).toBe(409);
  });

  it("opens a level's calls with its intro and takes one call per phone", async () => {
    await live(at(0, 'intro'));
    expect(await split()).toEqual({
      b: 'TEST', run: 1, level: 0, levels: 3, id: 'open-1', data: 'data/', goal: 'the goal', open: true, made: 0, caught: 0, outcome: null, right: null,
    });
    expect(await callNow(phone(1), 'made')).toEqual({ status: 200, body: { ok: true, yours: 'made' } });
    expect((await callNow(phone(2), 'caught')).status).toBe(200);
    expect(await callNow(phone(1), 'caught')).toEqual({ status: 409, body: { error: 'called', yours: 'made' } });
    expect(await split()).toMatchObject({ made: 1, caught: 1 });
    expect(await view(phone(1))).toMatchObject({ yours: 'made', yourRight: 0 });
    expect(await view(phone(3))).toMatchObject({ yours: null, yourRight: 0 });
  });

  it("closes the calls when the countdown ends, and the result settles who called it", async () => {
    await live(at(0, 'play'));
    expect(await split()).toMatchObject({ open: false, outcome: null, right: null });
    expect(await callNow(phone(3), 'made')).toEqual({ status: 409, body: { error: 'closed' } });
    expect(await split()).toMatchObject({ made: 1, caught: 1 });
    await live(at(0, 'result', 'reached'));
    expect(await split()).toMatchObject({ open: false, made: 1, caught: 1, outcome: 'made', right: 1 });
    expect(await view(phone(1))).toMatchObject({ yours: 'made', yourRight: 1 });
    expect(await view(phone(2))).toMatchObject({ yours: 'caught', yourRight: 0 });
  });

  it('gives each level its own calls, and refuses a call naming another level or run', async () => {
    await live(at(1, 'intro'));
    expect(await split()).toMatchObject({ run: 1, level: 1, id: 'open-2', open: true, made: 0, caught: 0, outcome: null });
    expect(await view(phone(1))).toMatchObject({ yours: null, yourRight: 1 });
    expect((await call({ phone: phone(1), run: 1, level: 0, call: 'caught' })).status).toBe(409);
    expect((await call({ phone: phone(1), run: 2, level: 1, call: 'caught' })).status).toBe(409);
    expect((await callNow(phone(1), 'caught')).status).toBe(200);
    await live(at(1, 'play'));
    // a fan out of time did not make it: CAUGHT called it right
    await live(at(1, 'result', 'time'));
    expect(await split()).toMatchObject({ made: 0, caught: 1, outcome: 'caught', right: 1 });
    expect(await view(phone(1))).toMatchObject({ yours: 'caught', yourRight: 2 });
  });

  it('clears every call on a new run', async () => {
    await live(at(2, 'intro'));
    expect((await callNow(phone(1), 'made')).status).toBe(200);
    await live(at(2, 'result', 'caught'));
    // the next fan's level 1 straight after a result (no attract between)
    await live(at(0, 'intro'));
    expect(await split()).toMatchObject({ run: 2, level: 0, open: true, made: 0, caught: 0, outcome: null, right: null });
    expect(await view(phone(1))).toMatchObject({ yours: null, yourRight: 0 });
    expect((await callNow(phone(1), 'made')).status).toBe(200);
    // and after the game said no run is playing
    await live(null);
    await live(at(0, 'intro'));
    expect(await split()).toMatchObject({ run: 3, level: 0, made: 0, caught: 0 });
  });

  it("sends the split to /board on its stream: on connect and on every change, not on a message that changes nothing", async () => {
    const w = watch(s);
    try {
      await w.next(1);
      expect(await w.nextCalls(1)).toEqual(await split());
      expect((await callNow(phone(9), 'made')).status).toBe(200);
      expect(await w.nextCalls(2)).toMatchObject({ run: 3, level: 0, open: true, made: 1, caught: 0 });
      await live(at(0, 'intro'));
      await sleep(100);
      expect(w.calls()).toBe(2);
      await live(at(0, 'play'));
      expect(await w.nextCalls(3)).toMatchObject({ open: false, made: 1 });
    } finally {
      w.close();
    }
  });

  it('takes at most 500 phones a level', async () => {
    await live(null);
    await live(at(0, 'intro'));
    const { run, level } = (await split()) as { run: number; level: number };
    const codes: number[] = [];
    for (let i = 0; i < 500; i += 50) {
      const batch = Array.from({ length: 50 }, (_, k) => call({ phone: phone(i + k), run, level, call: (i + k) % 2 ? 'caught' : 'made' }));
      codes.push(...(await Promise.all(batch)).map(r => r.status));
    }
    expect(codes.filter(c => c === 200).length).toBe(500);
    const late = await call({ phone: phone(500), run, level, call: 'made' });
    expect(late.status).toBe(409);
    expect(await late.json()).toEqual({ error: 'full' });
    expect(await split()).toMatchObject({ made: 250, caught: 250 });
  });

  it("follows one game: another game is taken up only when the first says no run is playing or goes quiet", async () => {
    const run = (await split()).run as number;
    await live(at(0, 'intro'), 'window2');
    expect(await split()).toMatchObject({ run, made: 250 });
    // the booth game quiet for more than 1.5 s
    await s.setClock(`${DAY}T12:30:00.000Z`);
    await live(at(0, 'intro'), 'window2');
    expect(await split()).toMatchObject({ run: run + 1, made: 0, open: true });
    await live(at(0, 'play'), 'booth');
    expect(await split()).toMatchObject({ run: run + 1, open: true });
    await live(null, 'window2');
    await live(at(1, 'play'), 'booth');
    expect(await split()).toMatchObject({ run: run + 2, level: 1, open: false });
  });

  it("shows a game its own line only: the split for the game the calls follow, nothing for another", async () => {
    const game = async (src: string) => (await fetch(s.url + `/api/calls?game=${src}`)).json();
    expect(await game('booth')).toEqual({ b: 'TEST', line: await split() });
    expect(await game('window2')).toEqual({ b: null, line: null });
    expect(await game('')).toEqual({ b: null, line: null });
  });

  it("tells /board where phones reach it (Task 36.3): its port, and a network address, never this machine's own", async () => {
    const where = await (await fetch(s.url + '/api/where')).json();
    expect(where.port).toBe(s.port);
    expect(where.code).toBe('TEST');
    if (where.host !== null) expect(where.host).not.toMatch(/^(127\.|localhost$|::1$)/);
  });

  const bad: [string, unknown][] = [
    ['not JSON', '{"phone":'],
    ['no phone', { run: 1, level: 0, call: 'made' }],
    ['a short phone id', { phone: 'abc', run: 1, level: 0, call: 'made' }],
    ['a phone id with capitals', { phone: 'PHONE0001', run: 1, level: 0, call: 'made' }],
    ['a call other than made or caught', { phone: phone(1), run: 1, level: 0, call: 'maybe' }],
    ['no run', { phone: phone(1), level: 0, call: 'made' }],
    ['a fractional level', { phone: phone(1), run: 1, level: 0.5, call: 'made' }],
    ['a body over 256 bytes', { phone: phone(1), run: 1, level: 0, call: 'made', pad: 'x'.repeat(300) }],
    ['no booth code', { b: undefined, phone: phone(1), run: 1, level: 0, call: 'made' }],
    ['a booth code in lower case', { b: 'test', phone: phone(1), run: 1, level: 0, call: 'made' }],
    ['a booth code with an O', { b: 'TOST', phone: phone(1), run: 1, level: 0, call: 'made' }],
    ['a booth code of five letters', { b: 'TESTS', phone: phone(1), run: 1, level: 0, call: 'made' }],
  ];
  for (const [why, body] of bad) {
    it(`refuses ${why} with 400`, async () => {
      expect((await call(body)).status).toBe(400);
    });
  }

  it("answers a code no booth has (none, mistyped) with 404, and takes no call for it", async () => {
    for (const q of ['', '?phone=phone0001', '?b=TESX&phone=phone0001', '?b=test']) {
      const r = await fetch(s.url + '/api/calls' + q);
      expect(r.status, q).toBe(404);
      expect(await r.json()).toEqual({ error: 'code' });
    }
    const { run, level } = (await split()) as { run: number; level: number };
    const r = await call({ b: 'TESX', phone: phone(1), run, level, call: 'made' });
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ error: 'code' });
  });

  it('shows a phone with a bad id the split alone, and answers other methods with 405', async () => {
    expect(Object.keys(await view('BAD'))).toEqual(['line']);
    expect((await fetch(s.url + '/api/calls', { method: 'PUT' })).status).toBe(405);
  });

  it('stores nothing: no file on disk, and a restart clears the calls', async () => {
    expect(fs.readdirSync(dataDir)).toEqual([]);
    await s.stop();
    s = await startServer(dataDir, NOON, SITE.webRoot, BOOTH);
    expect(await view()).toEqual({ line: null });
  });
});

// Task 41.4: the line gets time. A level's calls open with its intro card and stay open until 8 s into play (the live
// message's t), so a fan who starts level 1 at once does not shut the line out; a run seen first in play opens one too.
describe('the line gets time (/api/calls)', () => {
  let s: Server;
  beforeAll(async () => { s = await startServer(tempDir('grace'), NOON, SITE.webRoot, BOOTH); });
  afterAll(() => s.stop());

  let seq = 0;
  const at = (level: number, phase: string, t: number, outcome: string | null = null) => ({
    id: IDS[level], level, levels: 3, phase, data: 'data/', goalName: 'the goal', runner: [1000, 1000], trail: [], enemies: [], t, outcome,
  });
  async function live(run: unknown) {
    const r = await fetch(s.url + '/api/live', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ src: 'booth', seq: ++seq, run }) });
    expect(r.status).toBe(204);
    await new Promise(res => setTimeout(res, 70));
  }
  const split = async () => (await (await fetch(s.url + '/api/calls?b=TEST')).json()).line;
  async function call(phone: string) {
    const { run, level } = await split();
    const r = await fetch(s.url + '/api/calls', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ b: 'TEST', phone, run, level, call: 'made' }),
    });
    return { status: r.status, body: await r.json() };
  }

  it('keeps the calls open into the first 8 s of play (Task 56.6), then closes them for good', async () => {
    await live(at(0, 'intro', 0));
    await live(at(0, 'play', 0.2));
    expect(await split()).toMatchObject({ run: 1, level: 0, open: true });
    expect((await call('phone0001')).status).toBe(200);
    await live(at(0, 'play', 5));
    expect((await call('phone0002')).status).toBe(200);
    await live(at(0, 'play', 7.9));
    expect((await call('phone0004')).status).toBe(200);
    await live(at(0, 'play', 8.1));
    expect(await split()).toMatchObject({ open: false, made: 3 });
    expect(await call('phone0003')).toEqual({ status: 409, body: { error: 'closed' } });
  });

  it('closes them at once when the level ends inside the 8 s', async () => {
    await live(at(1, 'intro', 0));
    await live(at(1, 'play', 1.5, 'caught'));
    expect(await split()).toMatchObject({ level: 1, open: false });
  });

  it('opens them for a run first heard in play, and starts a new run on level 1 even with its intro missed', async () => {
    await live(at(2, 'result', 30, 'caught'));
    await live(at(0, 'play', 0.5));
    expect(await split()).toMatchObject({ run: 2, level: 0, open: true, made: 0 });
  });

  // Task 69.3: "It still accepted a MADE IT call after GO." The game says 7 s into play and then nothing more: the
  // calls close 8 s into play on the server's own clock all the same
  it('closes them exactly 8 s into play on its own clock, with no live message after', async () => {
    await live(at(1, 'intro', 0));
    await s.setClock(`${DAY}T13:00:00.000Z`);
    await live(at(1, 'play', 7));
    await s.setClock(`${DAY}T13:00:00.800Z`);
    expect((await call('phone0005')).status).toBe(200);
    await s.setClock(`${DAY}T13:00:01.100Z`);
    expect(await split()).toMatchObject({ level: 1, open: false, made: 1 });
    expect(await call('phone0006')).toEqual({ status: 409, body: { error: 'closed' } });
  });
});

// Task 39.1: the line pings the danger. While a level plays, a phone taps the live map; the game and /board ring the spot.
// One ping per phone every 4 s, at most 3 on screen, only while a level plays; nothing stored.
describe('the line pings the danger (/api/pings)', () => {
  let s: Server;
  let dataDir: string;
  beforeAll(async () => { dataDir = tempDir('pings'); s = await startServer(dataDir, NOON, SITE.webRoot, BOOTH); });
  afterAll(() => s.stop());

  type Pings = { run: number | null; level: number | null; id: string | null; pinged: number; live: Record<string, unknown> | null; pings: { id: number; x: number; y: number; by: number; age: number }[] };
  const sleep = (ms: number) => new Promise(res => setTimeout(res, ms));
  let seq = 0;
  const at = (level: number, phase: string, outcome: string | null = null) => ({
    id: IDS[level], level, levels: 3, phase, data: 'data/', goalName: 'the goal', runner: [1000, 1000], trail: [], enemies: [], outcome,
  });
  async function live(run: unknown, src = 'booth') {
    const r = await fetch(s.url + '/api/live', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ src, seq: ++seq, run }) });
    expect(r.status).toBe(204);
    await sleep(70);
  }
  // the clock moves on (the server's test clock jumps), and the game, still playing, says so again
  async function later(iso: string, run: unknown) {
    await s.setClock(`${DAY}T${iso}Z`);
    await live(run);
  }
  const seen = async (q = 'b=TEST'): Promise<Pings> => (await fetch(s.url + '/api/pings?' + q)).json();
  const phone = (i: number) => `phone${String(i).padStart(4, '0')}`;
  // a ping by the i-th phone on the level playing now (run and level as its last look showed them), at x, y
  async function ping(i: number, x = 5000, y = 6000, over: object = {}) {
    const { run, level } = await seen();
    const r = await fetch(s.url + '/api/pings', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ b: 'TEST', phone: phone(i), run, level, x, y, ...over }),
    });
    return { status: r.status, body: await r.json() };
  }
  const NONE = { run: null, level: null, id: null, pinged: 0, live: null, pings: [] };

  it('takes no ping before a level plays: none with no run, none in the intro', async () => {
    expect(await seen()).toEqual(NONE);
    expect((await ping(1, 5000, 6000, { run: 1, level: 0 })).body).toEqual({ error: 'closed' });
    await live(at(0, 'intro'));
    expect(await ping(1, 5000, 6000, { run: 1, level: 0 })).toEqual({ status: 409, body: { error: 'closed' } });
    expect((await seen()).pinged).toBe(0);
  });

  it('takes a ping while a level plays; the phone gets the live map, the game and /board the ring', async () => {
    const w = watch(s);
    try {
      await w.next(1);
      await later('13:00:00.000', at(0, 'play'));
      const r = await ping(1, 5000.4, 6000);
      expect(r).toMatchObject({ status: 200, body: { ok: true } });
      const phoneSees = await seen();
      expect(phoneSees).toMatchObject({ run: 1, level: 0, id: 'open-1', pinged: 1, live: { phase: 'play', runner: [1000, 1000] } });
      expect(phoneSees.pings).toEqual([{ id: r.body.id, x: 5000, y: 6000, by: 1, age: expect.any(Number) }]);
      expect(phoneSees.pings[0].age).toBeLessThan(2000);
      expect(await seen('game=booth')).toMatchObject({ run: 1, level: 0, pinged: 1, live: null, pings: [{ id: r.body.id, x: 5000, y: 6000 }] });
      expect(await w.nextPings(1)).toMatchObject({ b: 'TEST', run: 1, level: 0, pinged: 1, live: null, pings: [{ id: r.body.id, x: 5000, y: 6000 }] });
    } finally {
      w.close();
    }
  });

  it("shows another game window nothing of this booth's pings", async () => {
    expect(await seen('game=window2')).toEqual(NONE);
    expect(await seen('game=')).toEqual(NONE);
  });

  it('takes one ping per phone every 4 s', async () => {
    expect(await ping(1)).toMatchObject({ status: 429, body: { error: 'wait' } });
    await later('13:00:03.000', at(0, 'play'));
    const r = await ping(1);
    expect(r.status).toBe(429);
    expect(r.body.in).toBeGreaterThan(0);
    expect(r.body.in).toBeLessThanOrEqual(1500);
    await later('13:00:04.500', at(0, 'play'));
    expect((await ping(1)).status).toBe(200);
    expect((await seen()).pinged).toBe(2);
  });

  it('keeps at most 3 pings on screen, each for 2 s', async () => {
    await later('13:00:10.000', at(0, 'play'));
    expect((await seen()).pings).toEqual([]);
    for (const i of [11, 12, 13]) expect((await ping(i, 1000 * i, 1000)).status).toBe(200);
    expect(await ping(14)).toEqual({ status: 409, body: { error: 'full' } });
    expect((await seen()).pings.map(p => p.x)).toEqual([11000, 12000, 13000]);
    // Task 61.2: each phone's number on the level, in the order they first pinged it (phone 1 pinged it first)
    expect((await seen()).pings.map(p => p.by)).toEqual([2, 3, 4]);
    await later('13:00:13.000', at(0, 'play'));
    expect((await seen()).pings).toEqual([]);
    expect((await ping(14)).status).toBe(200);
    expect((await seen()).pinged).toBe(6);
  });

  it('refuses a ping for another level or run, and any ping once the level stops playing', async () => {
    await later('13:00:20.000', at(0, 'play'));
    expect((await ping(21, 5000, 6000, { level: 1 })).body).toEqual({ error: 'closed' });
    expect((await ping(21, 5000, 6000, { run: 2 })).body).toEqual({ error: 'closed' });
    await live(at(0, 'result', 'reached'));
    expect(await ping(21, 5000, 6000, { run: 1, level: 0 })).toEqual({ status: 409, body: { error: 'closed' } });
    // the result screen reads how many times the line pinged
    expect(await seen('game=booth')).toEqual({ ...NONE, pinged: 6 });
    await live(at(1, 'intro'));
    expect((await seen('game=booth')).pinged).toBe(0);
  });

  it('drops the pings when the game goes quiet in play', async () => {
    await later('13:01:00.000', at(1, 'play'));
    expect((await ping(31)).status).toBe(200);
    await s.setClock(`${DAY}T13:01:01.600Z`);
    expect(await seen()).toMatchObject({ run: null, live: null, pings: [] });
    expect((await ping(32, 5000, 6000, { run: 1, level: 1 })).body).toEqual({ error: 'closed' });
  });

  const bad: [string, object][] = [
    ['a spot off the map', { x: -1, y: 100 }],
    ['a spot past the map', { x: 100, y: 15001 }],
    ['a spot as text', { x: '100', y: 100 }],
    ['no spot', { x: undefined, y: undefined }],
    ['a bad phone id', { phone: 'BAD' }],
    ['no booth code', { b: undefined }],
    ['a fractional level', { level: 0.5 }],
  ];
  for (const [why, over] of bad) {
    it(`refuses ${why} with 400`, async () => {
      expect((await ping(41, 5000, 6000, { run: 1, level: 1, ...over })).status).toBe(400);
    });
  }

  it('answers a code no booth has with 404, and other methods with 405', async () => {
    expect((await fetch(s.url + '/api/pings?b=TESX')).status).toBe(404);
    expect((await ping(41, 5000, 6000, { b: 'TESX', run: 1, level: 1 })).status).toBe(404);
    expect((await fetch(s.url + '/api/pings', { method: 'PUT' })).status).toBe(405);
  });

  it('turns away more than 20 pings a second from one address', async () => {
    const post = () => fetch(s.url + '/api/pings', { method: 'POST', body: '{}' });
    const codes = (await Promise.all(Array.from({ length: 45 }, post))).map(r => r.status);
    expect(codes.filter(c => c === 429).length).toBeGreaterThanOrEqual(5);
    expect(codes.every(c => c === 429 || c === 400)).toBe(true);
  });

  it('stores nothing on disk', () => {
    expect(fs.readdirSync(dataDir)).toEqual([]);
  });
});

// Task 39.4: /staff for the events team. The server counts today's runs from the game's live messages, and the line's
// phones, calls and pings, and keeps the counts (no phone ids) as tally-<day>.json next to the day's board.
// Task 41.4: all three need the booth key, ?k=STAFF_KEY.
describe('the staff counts (/staff)', () => {
  let s: Server;
  const dataDir = tempDir('staff');
  const KEYED = { ...BOOTH, STAFF_KEY: 'booth key/1' };
  const K = `k=${encodeURIComponent(KEYED.STAFF_KEY)}`;
  beforeAll(async () => { s = await startServer(dataDir, `${DAY}T10:00:00.000Z`, SITE.webRoot, KEYED); });
  afterAll(() => s.stop());

  const sleep = (ms: number) => new Promise(res => setTimeout(res, ms));
  let seq = 0;
  const at = (level: number, phase: string, outcome: string | null = null) => ({
    id: IDS[level], level, levels: 3, phase, data: 'data/', goalName: 'the goal', runner: [1000, 1000], trail: [], enemies: [], outcome,
  });
  async function live(run: unknown, clock?: string) {
    if (clock) await s.setClock(`${DAY}T${clock}Z`);
    const r = await fetch(s.url + '/api/live', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ src: 'booth', seq: ++seq, run }) });
    expect(r.status).toBe(204);
    await sleep(70);
  }
  const look = (phone: string) => fetch(s.url + `/api/calls?b=TEST&phone=${phone}`);
  const send = (url: string, body: object) => fetch(s.url + url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ b: 'TEST', ...body }) });
  const staff = async () => (await fetch(s.url + `/api/staff?${K}`)).json();

  // run 1 at 10:00, 90 s: level 1's runner got out, caught on level 2; one call, one ping. Run 2 at 11:00, 30 s.
  // Task 47.6: each run starts on a set clock too, so its length is what the clock says and not 90 s less the time the
  // server took to start on a slow machine (it read 89 s)
  beforeAll(async () => {
    await live(at(0, 'intro'), '10:00:00.000');
    expect((await look('phone0001')).status).toBe(200);
    expect((await look('phone0002')).status).toBe(200);
    expect((await send('/api/calls', { phone: 'phone0001', run: 1, level: 0, call: 'made' })).status).toBe(200);
    await live(at(0, 'play'));
    expect((await send('/api/pings', { phone: 'phone0002', run: 1, level: 0, x: 5000, y: 6000 })).status).toBe(200);
    await live(at(0, 'result', 'reached'));
    await live(at(1, 'intro'));
    await live(at(1, 'result', 'caught'), '10:01:30.000');
    await live(null);
    await live(at(0, 'intro'), '11:00:00.000');
    await look('phone0001'); await look('phone0002');
    await live(at(0, 'result', 'caught'), '11:00:30.000');
  });

  it("counts today's runs, the levels got out, the median run, the phones, calls, pings and the line", async () => {
    const t = await staff();
    expect(t).toMatchObject({ day: DAY, runs: 2, out: [1, 0, 0], medianS: 60, phones: 2, calls: 1, pings: 1, peak: 2, peakHour: 10, lineNow: 2 });
    expect(t.hours[10]).toEqual({ hour: 10, runs: 1, out: [1, 0, 0], medianS: 90, phones: 2, calls: 1, pings: 1, peak: 2 });
    expect(t.hours[11]).toEqual({ hour: 11, runs: 1, out: [0, 0, 0], medianS: 30, phones: 0, calls: 0, pings: 0, peak: 2 });
  });

  it("downloads the day's CSV: a row per hour, then the day", async () => {
    const r = await fetch(s.url + `/api/staff.csv?${K}`);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toMatch(/^text\/csv/);
    expect(r.headers.get('content-disposition')).toBe(`attachment; filename="fog-runner-${DAY}.csv"`);
    const lines = (await r.text()).split('\r\n');
    expect(lines[0]).toMatch(/^day,hour_utc,runs,level_1_out,/);
    expect(lines[1 + 10]).toBe(`${DAY},10,1,1,0,0,100,0,0,90,2,1,1,2`);
    expect(lines[1 + 24]).toBe(`${DAY},all,2,1,0,0,50,0,0,60,2,1,1,2`);
  });

  it('shows the plain page, with no phone id or booth code on it', async () => {
    const r = await fetch(s.url + `/staff?${K}`);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toMatch(/^text\/html/);
    const html = await r.text();
    for (const words of ['Runs today', '50% (1)', 'Median run', '1:00', 'Peak line', '2 (at 10:00)', '11:00', `href="api/staff.csv?${K}"`]) expect(html).toContain(words);
    expect(html).not.toMatch(/phone0|TEST/);
  });

  it('shows nothing without the booth key, or with a wrong one, and says where the key is', async () => {
    for (const p of ['/staff', '/api/staff', '/api/staff.csv']) {
      for (const q of ['', '?k=', '?k=booth%20key', '?k=BOOTH%20KEY%2F1', `?${K}x`, '?key=booth%20key%2F1']) {
        const r = await fetch(s.url + p + q);
        expect(r.status, p + q).toBe(403);
        expect(await r.text(), p + q).not.toMatch(/Runs today|runs|hour_utc/);
      }
    }
    expect(await (await fetch(s.url + '/staff')).text()).toMatch(/\/staff\?k=KEY.*server log/);
  });

  it('is linked nowhere in the game, the board or the phone page', () => {
    for (const page of ['index.html', 'board.html', 'call.html']) {
      expect(fs.readFileSync(path.join(__dirname, '..', 'web', page), 'utf8'), page).not.toContain('staff');
    }
  });

  it("keeps the counts next to the day's board, with no phone id, and reads them back after a restart", async () => {
    await s.stop();
    const file = path.join(dataDir, `tally-${DAY}.json`);
    expect(fs.readFileSync(file, 'utf8')).not.toMatch(/phone0|TEST/);
    s = await startServer(dataDir, `${DAY}T11:10:00.000Z`, SITE.webRoot, KEYED);
    expect(await staff()).toMatchObject({ runs: 2, out: [1, 0, 0], phones: 2, calls: 1, pings: 1, peak: 2, lineNow: 0 });
  });

  it('starts a new day with nothing counted', async () => {
    await s.setClock(`${NEXT_DAY}T08:00:00.000Z`);
    expect(await staff()).toMatchObject({ day: NEXT_DAY, runs: 0, phones: 0, calls: 0, pings: 0, peak: 0, peakHour: null, medianS: null });
  });

  it('with no STAFF_KEY makes a key of its own at each start and prints it in the log', async () => {
    const keyOf = (t: Server) => /staff \/staff\?k=(\S+)/.exec(t.log)?.[1] ?? '';
    const a = await startServer(tempDir('staff-key'), NOON, SITE.webRoot, BOOTH);
    const b = await startServer(tempDir('staff-key'), NOON, SITE.webRoot, BOOTH);
    try {
      expect(keyOf(a)).toMatch(/^[\w-]{12,}$/);
      expect(keyOf(a)).not.toBe(keyOf(b));
      expect((await fetch(a.url + `/staff?k=${keyOf(a)}`)).status).toBe(200);
      expect((await fetch(a.url + `/api/staff?k=${keyOf(b)}`)).status).toBe(403);
    } finally { await a.stop(); await b.stop(); }
    expect(s.log).toContain(`staff /staff?${K}`);
  });
});

// The hosted image (Dockerfile) copies the game files the server imports one by one; a file left out stops the server.
describe('the Dockerfile', () => {
  it('copies every game file the server imports, and the files those import', () => {
    const root = path.join(__dirname, '..');
    const copied = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');
    const needed = new Set<string>();
    const imports = (file: string, from: RegExp) => [...fs.readFileSync(file, 'utf8').matchAll(from)].map(m => m[1]);
    const visit = (name: string) => {
      if (needed.has(name)) return;
      needed.add(name);
      for (const next of imports(path.join(root, 'web', 'src', name), /from '\.\/([\w-]+\.ts)'/g)) visit(next);
    };
    for (const f of fs.readdirSync(path.join(root, 'server')).filter(f => f.endsWith('.mjs'))) {
      for (const name of imports(path.join(root, 'server', f), /from '\.\.\/web\/src\/([\w-]+\.ts)'/g)) visit(name);
    }
    expect(needed.has('tally.ts')).toBe(true);
    for (const name of needed) expect(copied, name).toContain(`web/src/${name}`);
  });
});

// Task 39.2: booth pairing. A booth server without a good BOOTH_CODE makes its own; the hosted server (PAIRING=game)
// gives each game window its own code with its first run, so two visitors never share calls.
describe('booth codes (Task 39.2)', () => {
  const where = async (s: Server) => (await fetch(s.url + '/api/where')).json();

  it('a booth server with no BOOTH_CODE, or a bad one, makes a code of its own and keeps the calls under it', async () => {
    for (const pairing of [{}, { BOOTH_CODE: 'oops' }, { BOOTH_CODE: 'TOOL' }]) {
      const s = await startServer(tempDir('code'), NOON, SITE.webRoot, pairing);
      try {
        const { code } = await where(s);
        expect(code).toMatch(/^[A-HJ-NP-Z]{4}$/);
        expect((await fetch(s.url + `/api/calls?b=${code}`)).status).toBe(200);
      } finally {
        await s.stop();
      }
    }
  });

  it('a booth server takes a BOOTH_CODE given in any case', async () => {
    const s = await startServer(tempDir('code'), NOON, SITE.webRoot, { BOOTH_CODE: ' wxyz ' });
    try {
      expect((await where(s)).code).toBe('WXYZ');
    } finally {
      await s.stop();
    }
  });

  describe('on the hosted server', () => {
    let s: Server;
    beforeAll(async () => { s = await startServer(tempDir('hosted'), NOON, SITE.webRoot, { PAIRING: 'game' }); });
    afterAll(() => s.stop());

    const sleep = (ms: number) => new Promise(res => setTimeout(res, ms));
    const seqs = new Map<string, number>();
    const at = (level: number, phase: string) => ({
      id: IDS[level], level, levels: 3, phase, data: 'data/', goalName: 'the goal', runner: [1000, 1000], trail: [], enemies: [], outcome: null,
    });
    async function live(src: string, run: unknown) {
      seqs.set(src, (seqs.get(src) ?? 0) + 1);
      const body = JSON.stringify({ src, seq: seqs.get(src), run });
      const r = await fetch(s.url + '/api/live', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
      expect(r.status).toBe(204);
      await sleep(70);
    }
    const codeOf = async (src: string): Promise<string | null> => (await (await fetch(s.url + `/api/calls?game=${src}`)).json()).b;
    const phoneView = (b: string, phone: string) => fetch(s.url + `/api/calls?b=${b}&phone=${phone}`);
    const call = (body: object) => fetch(s.url + '/api/calls', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

    it('has no code of its own for /board', async () => {
      expect((await where(s)).code).toBeNull();
    });

    it('gives a game window no code until it plays a run, then one of its own that it keeps', async () => {
      await live('visitorA', null);
      expect(await codeOf('visitorA')).toBeNull();
      await live('visitorA', at(0, 'intro'));
      const a = await codeOf('visitorA');
      expect(a).toMatch(/^[A-HJ-NP-Z]{4}$/);
      await live('visitorA', at(0, 'play'));
      expect(await codeOf('visitorA')).toBe(a);
    });

    it("puts each game's own code on its relayed live message", async () => {
      const w = watch(s);
      try {
        await w.next(1);
        await live('visitorA', at(0, 'play'));
        expect(await w.nextLive(1)).toMatchObject({ src: 'visitorA', b: await codeOf('visitorA') });
      } finally {
        w.close();
      }
    });

    it('never mixes two visitors: each code has its own run numbers and calls', async () => {
      await live('visitorB', at(0, 'intro'));
      const a = (await codeOf('visitorA'))!, b = (await codeOf('visitorB'))!;
      expect(b).toMatch(/^[A-HJ-NP-Z]{4}$/);
      expect(b).not.toBe(a);
      const lineB = (await (await phoneView(b, 'phone0001')).json()).line;
      expect(lineB).toMatchObject({ b, run: 1, level: 0, open: true, made: 0 });
      expect((await call({ b, phone: 'phone0001', run: 1, level: 0, call: 'made' })).status).toBe(200);
      // visitor A's calls closed with its countdown; B's call is not counted there
      expect((await (await phoneView(a, 'phone0001')).json()).line).toMatchObject({ b: a, run: 1, made: 0, open: false });
      expect((await (await phoneView(b, 'phone0001')).json())).toMatchObject({ line: { made: 1 }, yours: 'made' });
      // and a new run of A's does not move B's run number
      await live('visitorA', null);
      await live('visitorA', at(0, 'intro'));
      expect((await (await phoneView(a, 'phone0002')).json()).line).toMatchObject({ run: 2 });
      expect((await (await phoneView(b, 'phone0002')).json()).line).toMatchObject({ run: 1 });
    });

    it('forgets a code whose game has been quiet for 30 minutes: phones holding it get 404 and are asked again', async () => {
      const a = (await codeOf('visitorA'))!;
      await s.setClock(`${DAY}T12:20:00.000Z`);
      expect((await phoneView(a, 'phone0001')).status).toBe(200);
      await s.setClock(`${DAY}T12:40:00.000Z`);
      const r = await phoneView(a, 'phone0001');
      expect(r.status).toBe(404);
      expect(await r.json()).toEqual({ error: 'code' });
      expect((await call({ b: a, phone: 'phone0001', run: 2, level: 0, call: 'made' })).status).toBe(404);
      expect(await codeOf('visitorA')).toBeNull();
      // the same window playing again gets a new code
      await live('visitorA', at(0, 'intro'));
      expect(await codeOf('visitorA')).toMatch(/^[A-HJ-NP-Z]{4}$/);
    });

    it('keeps at most 200 games: the one quiet longest makes room', async () => {
      const first = (await codeOf('visitorA'))!;
      // paced under the relay's 120 messages a second per IP
      for (let i = 0; i < 200; i++) {
        const body = JSON.stringify({ src: `crowd${i}`, seq: 1, run: at(0, 'intro') });
        expect((await fetch(s.url + '/api/live', { method: 'POST', headers: { 'content-type': 'application/json' }, body })).status).toBe(204);
        await sleep(12);
      }
      expect((await phoneView(first, 'phone0001')).status).toBe(404);
      const last = (await codeOf('crowd199'))!;
      expect((await phoneView(last, 'phone0001')).status).toBe(200);
    });
  });

  // Task 61.5: "A fresh /board on the hosted site, with no game in that browser, showed a stranger's live chase."
  // api/where on the hosted server names no game, before or while games play
  describe('api/where names no stranger\'s game on the hosted server', () => {
    let s: Server;
    beforeAll(async () => { s = await startServer(tempDir('nostranger'), NOON, SITE.webRoot, { PAIRING: 'game' }); });
    afterAll(() => s.stop());

    let seq = 0;
    const intro = { id: IDS[0], level: 0, levels: 3, phase: 'intro', data: 'data/', goalName: 'the goal', runner: [1000, 1000], trail: [], enemies: [], outcome: null };
    async function live(src: string) {
      const body = JSON.stringify({ src, seq: ++seq, run: intro });
      expect((await fetch(s.url + '/api/live', { method: 'POST', headers: { 'content-type': 'application/json' }, body })).status).toBe(204);
      await new Promise(res => setTimeout(res, 70));
    }
    const codeOf = async (src: string): Promise<string | null> => (await (await fetch(s.url + `/api/calls?game=${src}`)).json()).b;

    it('names no game before or while games play', async () => {
      expect(await where(s)).toMatchObject({ code: null });
      await live('first');
      await live('second');
      const named = await where(s);
      expect(named.code).toBeNull();
      expect(named).not.toHaveProperty('newest');
      expect(named).not.toHaveProperty('games');
      for (const src of ['first', 'second']) {
        const code = await codeOf(src);
        expect(code, 'each game has its code').toMatch(/^[A-HJ-NP-Z]{4}$/);
        expect(JSON.stringify(named)).not.toContain(code!);
      }
    });
  });

  // Task 50.4: a game window keeps one code (pairing.ts keptPair) for its whole session, a reload included
  describe("a game window's own code on the hosted server", () => {
    let s: Server;
    beforeAll(async () => { s = await startServer(tempDir('kept'), NOON, SITE.webRoot, { PAIRING: 'game' }); });
    afterAll(() => s.stop());

    const KEY = '0123456789abcdef';
    let seq = 0;
    const intro = { id: IDS[0], level: 0, levels: 3, phase: 'intro', data: 'data/', goalName: 'the goal', runner: [1000, 1000], trail: [], enemies: [], outcome: null };
    async function live(src: string, pair: unknown) {
      const body = JSON.stringify({ src, seq: ++seq, run: intro, pair });
      expect((await fetch(s.url + '/api/live', { method: 'POST', headers: { 'content-type': 'application/json' }, body })).status).toBe(204);
    }
    const codeOf = async (src: string): Promise<string | null> => (await (await fetch(s.url + `/api/calls?game=${src}`)).json()).b;

    it("takes the window's code, and relays no key", async () => {
      const w = watch(s);
      try {
        await w.next(1);
        await live('window1', { b: 'KEPT', key: KEY });
        expect(await codeOf('window1')).toBe('KEPT');
        const relayed = await w.nextLive(1);
        expect(relayed).toMatchObject({ src: 'window1', b: 'KEPT' });
        expect(relayed).not.toHaveProperty('pair');
      } finally {
        w.close();
      }
    });

    it('gives another window with the same code but not its key a code of its own', async () => {
      await s.setClock(`${DAY}T12:00:05.000Z`);
      await live('stranger', { b: 'KEPT', key: 'fedcba9876543210' });
      const theirs = await codeOf('stranger');
      expect(theirs).toMatch(/^[A-HJ-NP-Z]{4}$/);
      expect(theirs).not.toBe('KEPT');
    });

    it('gives the reloaded window (a new src, the same key) its code back once the old page is quiet', async () => {
      await s.setClock(`${DAY}T12:00:10.000Z`);
      await live('window1-reloaded', { b: 'KEPT', key: KEY });
      expect(await codeOf('window1-reloaded')).toBe('KEPT');
      expect(await codeOf('window1')).toBeNull();
    });

    it('ignores a pair that is not one', async () => {
      await live('odd', { b: 'abcd', key: 'short' });
      expect(await codeOf('odd')).toMatch(/^[A-HJ-NP-Z]{4}$/);
    });
  });
});

// ---------- the real levels: the oracle's winning moves, recorded as the game records a fan ----------
const REAL_DATA = path.join(REAL_ROOT, 'data');
const hasRealData = fs.existsSync(path.join(REAL_DATA, 'index.json')) && fs.existsSync(path.join(REAL_DATA, 'walk.bin'));
const readJson = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));

describe.skipIf(!hasRealData)('a recorded run on the real levels', () => {
  let s: Server;
  let ids: string[];
  let levels: LevelData[];
  let walk: Walk;
  beforeAll(async () => {
    const ix = readJson(path.join(REAL_DATA, 'index.json'));
    ids = pickLevels(ix.levels, ix.featured ?? null, DAY);
    levels = ids.map(id => readJson(path.join(REAL_DATA, 'levels', `${id}.json`)));
    walk = new Walk(new Uint8Array(fs.readFileSync(path.join(REAL_DATA, 'walk.bin'))));
    s = await startServer(tempDir('real'), NOON, REAL_ROOT);
  });
  afterAll(() => s?.stop());

  // each oracle move is held for 7 engine frames (as in tests/engine.test.ts), recorded until the level ends
  function oracleInput(L: LevelData): string {
    const r = new Run(L, walk), rec = new Recorder();
    for (const [dx, dy] of L.oracle_path ?? []) {
      for (let k = 0; k < 7 && !r.outcome; k++) { r.step(dx, dy); rec.push(dx, dy); }
      if (r.outcome) break;
    }
    return rec.text();
  }
  const replayed = (inputs: string[]) => levels.reduce((sum, L, i) => sum + replay(L, walk, inputs[i], rewindsFor(i)).score(), 0);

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

  it("refuses level ids that are not today's with 400", async () => {
    const inputs = levels.map(oracleInput);
    expect((await post(s, { initials: 'IDS', levels: ids.map(id => id + '-x'), inputs })).status).toBe(400);
    expect((await post(s, { initials: 'IDS', levels: [ids[0], ids[1], ids[0] + '-x'], inputs })).status).toBe(400);
  });
});
