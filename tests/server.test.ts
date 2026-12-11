// The booth scoreboard server (server/server.mjs), run as a real child process on a free port.
// Each block gets its own server and DATA_DIR, so one block's POSTs never count against another's rate limit.
// The server's clock is pinned by tests/support/clock.cjs, so "today" never rolls over mid-test.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { fork, ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const SERVER = path.join(__dirname, '..', 'server', 'server.mjs');
const CLOCK = path.join(__dirname, 'support', 'clock.cjs');
const DAY = '2026-03-14';
const NEXT_DAY = '2026-03-15';
const NOON = `${DAY}T12:00:00.000Z`;
const SECRET = 'TOP SECRET, NOT FOR THE BOOTH';

type Entry = { initials: string; score: number };
type Server = {
  url: string;
  port: number;
  alive: () => boolean;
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

// A web root with two files, a secret next to it and a sibling folder whose name starts with the root's name.
function makeSite(): { webRoot: string } {
  const top = tempDir('site');
  const webRoot = path.join(top, 'web');
  fs.mkdirSync(webRoot);
  fs.mkdirSync(path.join(webRoot, 'sub'));
  fs.writeFileSync(path.join(webRoot, 'index.html'), '<h1>fog runner</h1>');
  fs.writeFileSync(path.join(webRoot, 'app.js'), 'export const ok = 1;');
  fs.writeFileSync(path.join(top, 'secret.txt'), SECRET);
  fs.mkdirSync(path.join(top, 'web-private'));
  fs.writeFileSync(path.join(top, 'web-private', 'secret.txt'), SECRET);
  return { webRoot };
}
const SITE = makeSite();

async function startServer(dataDir: string, now = NOON): Promise<Server> {
  const env: NodeJS.ProcessEnv = { ...process.env, PORT: '0', DATA_DIR: dataDir, WEB_ROOT: SITE.webRoot, FAKE_NOW: now };
  delete env.FLY_APP_NAME;
  const child: ChildProcess = fork(SERVER, [], { env, execArgv: ['--require', CLOCK], silent: true });
  const port = await new Promise<number>((resolve, reject) => {
    let out = '';
    let err = '';
    child.stdout!.on('data', (d: Buffer) => {
      out += d.toString();
      const m = /fog-runner on (\d+)/.exec(out);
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
// A JSON score body padded to exactly `bytes` bytes.
function paddedBody(bytes: number): string {
  const base = JSON.stringify({ initials: 'PAD', score: 1, pad: '' });
  return base.replace('"pad":""', `"pad":"${'x'.repeat(bytes - base.length)}"`);
}

describe('GET /api/scores', () => {
  let s: Server;
  beforeAll(async () => { s = await startServer(tempDir('top')); });
  afterAll(() => s.stop());

  it('starts the day empty', async () => {
    expect(await board(s)).toEqual({ day: DAY, scores: [] });
  });

  it("returns today's top 10, high to low", async () => {
    const scores = [100, 5000, 0, 2500, 6000, 1, 999, 3000, 42, 4200, 77, 1500];
    for (const [i, score] of scores.entries()) {
      const r = await post(s, { initials: 'ABCDEFGHIJKL'.slice(i, i + 1).repeat(3), score });
      expect(r.status).toBe(200);
    }
    const b = await board(s);
    expect(b.day).toBe(DAY);
    expect(b.scores.map(e => e.score)).toEqual([...scores].sort((a, c) => c - a).slice(0, 10));
    expect(b.scores[0]).toMatchObject({ initials: 'EEE', score: 6000 });
  });

  it('reports the rank of a new score', async () => {
    const r = await post(s, { initials: 'RNK', score: 4500 });
    expect(r.status).toBe(200);
    expect(JSON.parse(r.body)).toEqual({ ok: true, rank: 3 });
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

  it('accepts three letters and uppercases them', async () => {
    expect((await post(s, { initials: 'abc', score: 0 })).status).toBe(200);
    expect((await post(s, { initials: 'XyZ', score: 6000 })).status).toBe(200);
    expect(plain((await board(s)).scores)).toEqual([{ initials: 'XYZ', score: 6000 }, { initials: 'ABC', score: 0 }]);
  });

  const bad: [string, unknown][] = [
    ['two letters', { initials: 'AB', score: 10 }],
    ['four letters', { initials: 'ABCD', score: 10 }],
    ['a digit', { initials: 'A1C', score: 10 }],
    ['a space', { initials: 'A C', score: 10 }],
    ['padding around letters', { initials: ' AB', score: 10 }],
    ['punctuation', { initials: 'AB?', score: 10 }],
    ['a non-ASCII letter', { initials: 'ÄBC', score: 10 }],
    ['empty initials', { initials: '', score: 10 }],
    ['numeric initials', { initials: 123, score: 10 }],
    ['null initials', { initials: null, score: 10 }],
    ['missing initials', { score: 10 }],
    ['a negative score', { initials: 'NEG', score: -1 }],
    ['a score over 6000', { initials: 'BIG', score: 6001 }],
    ['a fractional score', { initials: 'FRC', score: 12.5 }],
    ['a score as a string', { initials: 'STR', score: '100' }],
    ['a null score', { initials: 'NUL', score: null }],
    ['a boolean score', { initials: 'BOO', score: true }],
    ['a missing score', { initials: 'MIS' }],
  ];
  for (const [name, body] of bad) {
    it(`rejects ${name} with 400`, async () => {
      expect((await post(s, body)).status).toBe(400);
    });
  }

  it('stores none of the rejected scores', async () => {
    const expected = [{ initials: 'XYZ', score: 6000 }, { initials: 'ABC', score: 0 }];
    expect(plain((await board(s)).scores)).toEqual(expected);
    expect(stored(dataDir)).toEqual(expected);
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

  it('accepts a body of exactly 1 KB', async () => {
    const body = paddedBody(1024);
    expect(Buffer.byteLength(body)).toBe(1024);
    expect((await post(s, body)).status).toBe(200);
  });

  it('answers a body over 1 KB with 400', async () => {
    const body = paddedBody(1025);
    expect(Buffer.byteLength(body)).toBe(1025);
    expect((await post(s, body)).status).toBe(400);
  });

  it('answers a very large body with 400', async () => {
    expect((await post(s, paddedBody(200000))).status).toBe(400);
  });

  it('stored only the 1 KB score and is still up', async () => {
    expect(stored(dataDir)).toEqual([{ initials: 'PAD', score: 1 }]);
    await healthy(s);
  });
});

describe('POST /api/scores rate limit', () => {
  const dataDir = tempDir('rate');
  let s: Server;
  beforeAll(async () => { s = await startServer(dataDir); });
  afterAll(() => s.stop());

  it('allows 30 POSTs a minute from one IP and answers the 31st with 429', async () => {
    for (let i = 0; i < 30; i++) expect((await post(s, { initials: 'OKA', score: i })).status).toBe(200);
    expect((await post(s, { initials: 'ZZZ', score: 5999 })).status).toBe(429);
  });

  it('is not fooled by a forged fly-client-ip header off Fly', async () => {
    expect((await post(s, { initials: 'ZZZ', score: 5999 }, { 'fly-client-ip': '10.1.2.3' })).status).toBe(429);
  });

  it('stores nothing that was refused, and reads still work', async () => {
    const all = stored(dataDir);
    expect(all.length).toBe(30);
    expect(all.some(e => e.initials === 'ZZZ')).toBe(false);
    expect((await board(s)).scores.length).toBe(10);
  });
});

describe('persistence', () => {
  it(`writes DATA_DIR/scores-YYYY-MM-DD.json and survives a restart`, async () => {
    const dataDir = tempDir('persist');
    const first = await startServer(dataDir);
    for (const [initials, score] of [['ONE', 100], ['TWO', 2000], ['SIX', 600]] as const) {
      expect((await post(first, { initials, score })).status).toBe(200);
    }
    await first.stop();
    const expected = [{ initials: 'TWO', score: 2000 }, { initials: 'SIX', score: 600 }, { initials: 'ONE', score: 100 }];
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
      expect((await post(s, { initials: 'OLD', score: 900 })).status).toBe(200);
      await s.setClock(`${NEXT_DAY}T00:00:05.000Z`);
      expect(await board(s)).toEqual({ day: NEXT_DAY, scores: [] });
      expect((await post(s, { initials: 'NEW', score: 10 })).status).toBe(200);
      expect(plain((await board(s)).scores)).toEqual([{ initials: 'NEW', score: 10 }]);
      expect(stored(dataDir, DAY)).toEqual([{ initials: 'OLD', score: 900 }]);
      expect(stored(dataDir, NEXT_DAY)).toEqual([{ initials: 'NEW', score: 10 }]);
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
      expect((await post(s, { initials: 'FIX', score: 5 })).status).toBe(200);
      expect(stored(dataDir)).toEqual([{ initials: 'FIX', score: 5 }]);
      await healthy(s);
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

  it('serves other files with their type', async () => {
    const r = await fetch(s.url + '/app.js');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('text/javascript');
  });

  it('answers a missing file or a folder with 404', async () => {
    expect((await fetch(s.url + '/missing.js')).status).toBe(404);
    expect((await fetch(s.url + '/sub')).status).toBe(404);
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
