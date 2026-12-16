// The attract screen's TODAY'S BEST when /api/scores cannot be reached: the last board the server gave today,
// with the runs this device signed since, marked offline, instead of nothing.
import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { today } from '../web/src/daily';

type Scores = typeof import('../web/src/scores');
let S: Scores;
const store = new Map<string, string>();
const LAST_SEEN = 'fog-last-board';
const localKey = () => 'fog-board-' + today();

beforeAll(async () => {
  vi.stubGlobal('BroadcastChannel', undefined);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
  });
  S = await import('../web/src/scores');
});
beforeEach(() => store.clear());

const serverAnswers = (scores: unknown[]) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ scores }), { status: 200 })));
const serverGone = () => vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));

describe('loadBoard', () => {
  it('online: the server board, kept on this device for later', async () => {
    serverAnswers([{ initials: 'AAA', score: 900 }]);
    expect(await S.loadBoard()).toEqual({ scores: [{ initials: 'AAA', score: 900 }], offline: false });
    expect(JSON.parse(store.get(LAST_SEEN)!)).toMatchObject({ day: today(), scores: [{ initials: 'AAA', score: 900 }] });
  });

  it('offline: the last board it saw, marked offline', async () => {
    serverAnswers([{ initials: 'AAA', score: 900 }, { initials: 'BBB', score: 400 }]);
    await S.loadBoard();
    serverGone();
    expect(await S.loadBoard()).toEqual({ scores: [{ initials: 'AAA', score: 900 }, { initials: 'BBB', score: 400 }], offline: true });
  });

  it('offline: runs this device signed after that board join it, in score order, top 10', async () => {
    const seen = Array.from({ length: 10 }, (_, i) => ({ initials: 'S' + String.fromCharCode(65 + i) + 'A', score: 1000 - i * 50 }));
    store.set(LAST_SEEN, JSON.stringify({ day: today(), at: 1000, scores: seen }));
    store.set(localKey(), JSON.stringify([{ initials: 'NEW', score: 960, at: 2000 }, { initials: 'OLD', score: 5000, at: 500 }]));
    serverGone();
    const b = await S.loadBoard();
    expect(b.offline).toBe(true);
    expect(b.scores.length).toBe(10);
    expect(b.scores.map(e => e.initials).slice(0, 3)).toEqual(['SAA', 'NEW', 'SBA']);   // OLD is already in the server's board
    expect(b.scores.some(e => e.initials === 'OLD')).toBe(false);
  });

  it("offline: a board from another day is not today's; this device's board is shown", async () => {
    store.set(LAST_SEEN, JSON.stringify({ day: '2000-01-01', at: 1, scores: [{ initials: 'OLD', score: 1 }] }));
    store.set(localKey(), JSON.stringify([{ initials: 'ME', score: 300, at: 5 }]));
    serverGone();
    expect(await S.loadBoard()).toEqual({ scores: [{ initials: 'ME', score: 300, at: 5 }], offline: true });
  });

  it('offline with nothing kept: an empty board, still marked offline', async () => {
    store.set(LAST_SEEN, '{not json');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })));
    expect(await S.loadBoard()).toEqual({ scores: [], offline: true });
  });
});

// the game's TODAY'S BOARD right after signing: the signed row at once, never an empty board
describe('the board after signing', () => {
  const row = { initials: 'ZZZ', score: 700 };
  it('puts the row on an empty board at once', () => {
    expect(S.withRow([], row)).toEqual([row]);
  });
  it('puts the row in its place by score', () => {
    const list = [{ initials: 'AAA', score: 900 }, { initials: 'BBB', score: 400 }];
    expect(S.withRow(list, row).map(e => e.initials)).toEqual(['AAA', 'ZZZ', 'BBB']);
  });
  it("takes the server's board as it is once it lists the row", () => {
    const server = [{ initials: 'AAA', score: 900 }, { initials: 'ZZZ', score: 700, at: 5 }];
    expect(S.mergeSigned(server, row)).toBe(server);
  });
  // Task 23: two fans with the same initials (or the default AAA) never overwrite each other
  it('keeps every run as its own row, the same initials too', () => {
    const list = [{ initials: 'ZZZ', score: 2472, at: 1 }, { initials: 'AAA', score: 900, at: 2 }];
    expect(S.withRow(list, { initials: 'ZZZ', score: 2450, at: 3 }).map(e => [e.initials, e.score])).toEqual([['ZZZ', 2472], ['ZZZ', 2450], ['AAA', 900]]);
    expect(S.withRow(list, { initials: 'AAA', score: 3000, at: 3 }).map(e => [e.initials, e.score])).toEqual([['AAA', 3000], ['ZZZ', 2472], ['AAA', 900]]);
  });
  it('lists a tie with the earlier run first', () => {
    const later = { initials: 'AAA', score: 500, at: 9000 };
    const list = S.withRow([{ initials: 'BBB', score: 500, at: 100 }, { initials: 'CCC', score: 500, at: 5000 }], later);
    expect(list.map(e => e.initials)).toEqual(['BBB', 'CCC', 'AAA']);
    expect(S.rankOf(list, later)).toBe(3);
  });
  it("an earlier run with the same initials and score on the server's board is not the signed one", () => {
    const signed = { initials: 'AAA', score: 700, at: 10 * 60000 };
    const server = [{ initials: 'AAA', score: 700, at: 60000 }];
    expect(S.mergeSigned(server, signed)).toHaveLength(2);
    const listed = [...server, { initials: 'AAA', score: 700, at: 10 * 60000 + 800 }];   // stored 0.8 s after signing
    expect(S.mergeSigned(listed, signed)).toBe(listed);
  });
  it('an offline board keeps every run too', async () => {
    store.set(LAST_SEEN, JSON.stringify({ day: today(), at: 1000, scores: [{ initials: 'ZZZ', score: 2472, at: 500 }] }));
    store.set(localKey(), JSON.stringify([{ initials: 'ZZZ', score: 2450, at: 2000 }, { initials: 'ZZZ', score: 2600, at: 3000 }]));
    serverGone();
    expect((await S.loadBoard()).scores.map(e => e.score)).toEqual([2600, 2472, 2450]);
  });
  it("keeps the row on a server board that does not list it yet, or on an empty answer", () => {
    expect(S.mergeSigned([{ initials: 'AAA', score: 900 }], row).map(e => e.initials)).toEqual(['AAA', 'ZZZ']);
    expect(S.mergeSigned([], row)).toEqual([row]);
  });
});

// Task 59.4: "after signing, the game's own TODAY'S BOARD listed my one run twice (#1 and #2); /api/scores had one".
// The server stamps the run on its own clock, which may be minutes off the booth's: the run id finds it.
describe('the signed run is found on the server board by its run id', () => {
  const signed = { initials: 'ZZZ', score: 700, at: 10 * 60000, run: 'mine00001' };
  const server = [
    { initials: 'AAA', score: 900, at: 60000, run: 'other0001' },
    { initials: 'ZZZ', score: 700, at: 13 * 60000, run: 'mine00001' },   // the server's clock 3 minutes ahead
  ];
  it('lists it once, at its place', () => {
    const list = S.mergeSigned(server, signed);
    expect(list).toBe(server);
    expect(list.filter(e => e.initials === 'ZZZ')).toHaveLength(1);
    expect(S.rankOf(list, signed)).toBe(2);
  });
  it("does not take another run with the same initials, score and time for it", () => {
    // signed half a second before the run, so it is listed first on the tie: rank 2 shows rankOf passes over it
    const twin = [{ initials: 'ZZZ', score: 700, at: 10 * 60000 - 500, run: 'twin00001' }];
    expect(S.mergeSigned(twin, signed)).toHaveLength(2);
    expect(S.rankOf(S.mergeSigned(twin, signed), signed)).toBe(2);
  });
  it('still finds it on a server row without an id by initials, score and time', () => {
    const old = [{ initials: 'ZZZ', score: 700, at: 10 * 60000 + 800 }];
    expect(S.mergeSigned(old, signed)).toBe(old);
  });
  it('an offline board lists a run signed after it was last seen once, when the server board already had it', async () => {
    store.set(LAST_SEEN, JSON.stringify({ day: today(), at: 11 * 60000, scores: server }));
    store.set(localKey(), JSON.stringify([{ ...signed, at: 12 * 60000 }, { initials: 'NEW', score: 100, at: 12 * 60000, run: 'new000001' }]));
    serverGone();
    expect((await S.loadBoard()).scores.map(e => e.initials)).toEqual(['AAA', 'ZZZ', 'NEW']);
  });
});

// Task 24: "the hosted board lost my signed run within minutes (the server restarted)"
describe('resendLost', () => {
  const signedKey = () => 'fog-signed-' + today();
  const signed = (id: string) => ({ id, initials: 'ZZZ', levels: ['a', 'b', 'c'], inputs: ['', '', ''] });
  // a server that holds the given run ids and answers each POST with `post`; the calls it got, as 'GET have=…' or 'POST id'
  function server(held: string[], post = 200) {
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        calls.push('POST ' + JSON.parse(String(init.body)).id);
        return new Response('{}', { status: post });
      }
      calls.push('GET ' + url.split('?')[1]);
      return new Response(JSON.stringify({ scores: [], have: held }), { status: 200 });
    }));
    return calls;
  }

  it('posts again the runs signed today that the server lacks, and only those', async () => {
    store.set(signedKey(), JSON.stringify([signed('kept00001'), signed('lost00001')]));
    const calls = server(['kept00001']);
    await S.resendLost();
    expect(calls).toEqual(['GET have=kept00001,lost00001', 'POST lost00001']);
    expect(JSON.parse(store.get('fog-outbox')!)).toEqual([]);
    expect(JSON.parse(store.get(signedKey())!).map((r: { id: string }) => r.id)).toEqual(['kept00001', 'lost00001']);
  });

  it('asks nothing when nothing was signed today, and posts nothing the server holds', async () => {
    let calls = server([]);
    await S.resendLost();
    expect(calls).toEqual([]);
    store.set(signedKey(), JSON.stringify([signed('kept00001')]));
    calls = server(['kept00001']);
    await S.resendLost();
    expect(calls).toEqual(['GET have=kept00001']);
  });

  it('does not add a run already waiting in the outbox a second time', async () => {
    store.set(signedKey(), JSON.stringify([signed('wait00001')]));
    store.set('fog-outbox', JSON.stringify([signed('wait00001')]));
    const calls = server([], 503);
    await S.resendLost();
    expect(calls).toEqual(['GET have=wait00001']);
    expect(JSON.parse(store.get('fog-outbox')!)).toHaveLength(1);
  });

  it('a run the server refuses for good is forgotten, so it is never asked about again', async () => {
    store.set(signedKey(), JSON.stringify([signed('gone00001')]));
    server([], 400);
    await S.resendLost();
    expect(JSON.parse(store.get(signedKey())!)).toEqual([]);
  });

  it('with no server, or a server that does not answer have, changes nothing', async () => {
    const list = JSON.stringify([signed('lost00001')]);
    store.set(signedKey(), list);
    serverGone();
    await S.resendLost();
    serverAnswers([]);
    await S.resendLost();
    expect(store.get(signedKey())).toBe(list);
    expect(store.has('fog-outbox')).toBe(false);
  });
});

// Task 56.3: "A run that scored 396 (above today's best) was thrown away" when the fan changed no letter
describe('makesBoard', () => {
  const now = 1_700_000_000_000;
  const ten = Array.from({ length: 10 }, (_, i) => ({ initials: 'ABC', score: 500 - i * 10, at: now - 1000 * (i + 1) }));
  it('any score on a board with room, even an empty one', () => {
    expect(S.makesBoard([], 0, now)).toBe(true);
    expect(S.makesBoard(ten.slice(0, 9), 1, now)).toBe(true);
  });
  it('a score above today\'s best, or above the 10th, on a full board', () => {
    const quietDay = ten.map(e => ({ ...e, score: e.score - 110 }));   // best 390, as on the day of the 396 report
    expect(S.makesBoard(quietDay, 396, now)).toBe(true);
    expect(S.makesBoard(ten, 501, now)).toBe(true);
    expect(S.makesBoard(ten, 411, now)).toBe(true);
  });
  it('not a score at or under the 10th of a full board: a tie goes after the earlier run', () => {
    expect(S.makesBoard(ten, 410, now)).toBe(false);
    expect(S.makesBoard(ten, 396, now)).toBe(false);
    expect(S.makesBoard(ten, 12, now)).toBe(false);
    expect(S.makesBoard([...ten, { initials: 'XYZ', score: 1, at: now - 1 }], 0, now)).toBe(false);
  });
});

describe('clearDeviceBoard', () => {
  it("clears today's board, the kept server board and today's signed runs on this device, and nothing else", () => {
    store.set(localKey(), '[]');
    store.set(LAST_SEEN, '{}');
    store.set('fog-signed-' + today(), '[]');
    store.set('fog-board-2000-01-01', '[]');
    store.set('fog-outbox', '[]');
    S.clearDeviceBoard();
    expect([...store.keys()].sort()).toEqual(['fog-board-2000-01-01', 'fog-outbox']);
  });
});
