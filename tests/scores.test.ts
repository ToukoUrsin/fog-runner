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
  it('lists each initials once, at its best score', () => {
    const list = [{ initials: 'ZZZ', score: 2472 }, { initials: 'AAA', score: 900 }];
    expect(S.withRow(list, { initials: 'ZZZ', score: 2450 })).toEqual(list);
    expect(S.withRow(list, { initials: 'AAA', score: 3000 }).map(e => [e.initials, e.score])).toEqual([['AAA', 3000], ['ZZZ', 2472]]);
  });
  it('an offline board lists each initials once too', async () => {
    store.set(LAST_SEEN, JSON.stringify({ day: today(), at: 1000, scores: [{ initials: 'ZZZ', score: 2472 }] }));
    store.set(localKey(), JSON.stringify([{ initials: 'ZZZ', score: 2450, at: 2000 }, { initials: 'ZZZ', score: 2600, at: 3000 }]));
    serverGone();
    expect((await S.loadBoard()).scores).toEqual([{ initials: 'ZZZ', score: 2600, at: 3000 }]);
  });
  it("keeps the row on a server board that does not list it yet, or on an empty answer", () => {
    expect(S.mergeSigned([{ initials: 'AAA', score: 900 }], row).map(e => e.initials)).toEqual(['AAA', 'ZZZ']);
    expect(S.mergeSigned([], row)).toEqual([row]);
  });
});

describe('clearDeviceBoard', () => {
  it("clears today's board and the kept server board on this device, and nothing else", () => {
    store.set(localKey(), '[]');
    store.set(LAST_SEEN, '{}');
    store.set('fog-board-2000-01-01', '[]');
    store.set('fog-outbox', '[]');
    S.clearDeviceBoard();
    expect([...store.keys()].sort()).toEqual(['fog-board-2000-01-01', 'fog-outbox']);
  });
});
