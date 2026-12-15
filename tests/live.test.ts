// Task 28.5: the live chase on the second monitor. The game sends at most ten messages a second and says "no run" once;
// /board keeps the last run while it is fresh and ignores anything that is not a live message.
// Task 35.4: the same messages go to the server, a few POSTs at a time (Task 47.3); /board takes each once and follows
// one game.
import { describe, it, expect } from 'vitest';
import { LiveSender, LiveView, LiveMessage, LiveRun, ServerRelay, allOf, LIVE_EVERY_MS, LIVE_STALE_MS, RELAY_REST_MS, RELAY_IN_FLIGHT } from '../web/src/live';

const RUN = { id: 'lvl', runner: [100, 200], enemies: [] } as unknown as LiveRun;
const OTHER = { id: 'lvl', runner: [900, 900], enemies: [] } as unknown as LiveRun;
function sender() {
  const sent: LiveMessage[] = [];
  return { sent, s: new LiveSender({ postMessage: m => sent.push(m) }, 'game') };
}
const msg = (seq: number, run: LiveRun | null, src = 'game'): LiveMessage => ({ src, seq, run });
const settled = () => new Promise(res => setTimeout(res, 0));

describe('the game side', () => {
  it('sends ten times a second at 60 frames a second', () => {
    const { sent, s } = sender();
    for (let f = 0; f <= 60; f++) s.tick(f * 1000 / 60, () => RUN);
    expect(sent.length).toBeGreaterThanOrEqual(9);
    expect(sent.length).toBeLessThanOrEqual(11);
  });
  it('still sends ten a second when frames come a little early (16.6 ms apart)', () => {
    const { sent, s } = sender();
    for (let f = 0; f * 16.6 < 2000; f++) s.tick(f * 16.6, () => RUN);
    expect(sent.length).toBe(20);
  });
  it('waits LIVE_EVERY_MS after the first message', () => {
    const { sent, s } = sender();
    s.tick(0, () => RUN);
    s.tick(LIVE_EVERY_MS - 1, () => RUN);
    s.tick(LIVE_EVERY_MS, () => RUN);
    expect(sent.length).toBe(2);
  });
  it('says nothing before a run, and "no run" once after it', () => {
    const { sent, s } = sender();
    let now = 0;
    const step = (r: LiveRun | null) => { s.tick(now, () => r); now += LIVE_EVERY_MS; };
    step(null); step(null);
    expect(sent).toEqual([]);
    step(RUN); step(null); step(null); step(null);
    expect(sent).toEqual([msg(1, RUN), msg(2, null)]);
  });
  it('names its game window and counts its messages', () => {
    const sent: LiveMessage[] = [];
    const s = new LiveSender({ postMessage: m => sent.push(m) });
    for (let f = 0; f < 3; f++) s.tick(f * LIVE_EVERY_MS, () => RUN);
    expect(sent.map(m => m.seq)).toEqual([1, 2, 3]);
    expect(sent[0].src).toMatch(/^[a-z0-9]{1,40}$/);
    expect(new Set(sent.map(m => m.src)).size).toBe(1);
  });
  it('asks the game for its state only when a message is due', () => {
    const { s } = sender();
    let asked = 0;
    for (let f = 0; f < 6; f++) s.tick(f * 16, () => { asked++; return RUN; });
    expect(asked).toBe(1);
  });
  it('does nothing without a channel', () => {
    expect(() => new LiveSender(null).tick(0, () => RUN)).not.toThrow();
  });
});

describe('the board side', () => {
  it('shows the last run heard while it is fresh', () => {
    const v = new LiveView();
    expect(v.current(0)).toBeNull();
    v.take(msg(1, RUN), 1000);
    expect(v.current(1000 + LIVE_STALE_MS - 1)).toBe(RUN);
    expect(v.current(1000 + LIVE_STALE_MS)).toBeNull();
  });
  it('goes back to the board alone when the game says no run', () => {
    const v = new LiveView();
    v.take(msg(1, RUN), 0);
    v.take(msg(2, null), 100);
    expect(v.current(150)).toBeNull();
    expect(v.heard).toBe(2);
  });
  it('takes each message once when it comes both ways (the channel and the server)', () => {
    const v = new LiveView();
    v.take(msg(1, RUN), 0);
    v.take(msg(1, RUN), 20);
    v.take(msg(2, RUN), 100);
    v.take(msg(1, OTHER), 120);   // a late copy of an older message
    expect(v.heard).toBe(2);
    expect(v.current(130)).toBe(RUN);
  });
  it('follows one game at a time, and the next once that one ends or goes quiet', () => {
    const v = new LiveView();
    v.take(msg(1, RUN, 'a'), 0);
    v.take(msg(1, OTHER, 'b'), 50);
    expect(v.current(60)).toBe(RUN);
    v.take(msg(2, null, 'a'), 100);
    v.take(msg(2, OTHER, 'b'), 150);
    expect(v.current(160)).toBe(OTHER);
    v.take(msg(9, RUN, 'c'), 150 + LIVE_STALE_MS - 1);    // b still fresh
    expect(v.current(150 + LIVE_STALE_MS - 1)).toBe(OTHER);
    v.take(msg(10, RUN, 'c'), 150 + LIVE_STALE_MS);       // b quiet for LIVE_STALE_MS
    expect(v.current(150 + LIVE_STALE_MS)).toBe(RUN);
  });
});

describe('the relay through the server', () => {
  // a POST the test answers by hand
  function relay() {
    const bodies: string[] = [];
    const answers: ((ok: boolean) => void)[] = [];
    let now = 0;
    const r = new ServerRelay(body => { bodies.push(body); return new Promise(res => answers.push(res)); }, () => now);
    const answer = async (ok: boolean) => { answers.shift()!(ok); await settled(); };
    return { r, bodies, answer, at: (t: number) => { now = t; } };
  }
  it('sends the same message, as JSON', () => {
    const { r, bodies } = relay();
    r.postMessage(msg(1, RUN));
    expect(bodies.map(b => JSON.parse(b))).toEqual([msg(1, RUN)]);
  });
  it('keeps RELAY_IN_FLIGHT POSTs on their way, then sends the newest message that waited', async () => {
    const { r, bodies, answer } = relay();
    const n = RELAY_IN_FLIGHT;
    for (let seq = 1; seq <= n + 2; seq++) r.postMessage(msg(seq, RUN));
    expect(bodies.length).toBe(n);
    await answer(true);
    expect(bodies.map(b => JSON.parse(b).seq)).toEqual([...Array(n).keys()].map(i => i + 1).concat(n + 2));
  });
  it('keeps ten a second when each POST takes 300 ms to answer', async () => {
    const sent: number[] = [];
    const r = new ServerRelay(body => {
      sent.push(JSON.parse(body).seq);
      return new Promise(res => setTimeout(() => res(true), 300));
    }, () => 0);
    for (let seq = 1; seq <= 20; seq++) { r.postMessage(msg(seq, RUN)); await new Promise(res => setTimeout(res, LIVE_EVERY_MS)); }
    expect(sent.length).toBeGreaterThanOrEqual(18);
  });
  it('rests RELAY_REST_MS after a failure (no server), then tries again', async () => {
    const { r, bodies, answer, at } = relay();
    r.postMessage(msg(1, RUN));
    await answer(false);
    at(RELAY_REST_MS - 1); r.postMessage(msg(2, RUN));
    expect(bodies.length).toBe(1);
    at(RELAY_REST_MS); r.postMessage(msg(3, RUN));
    expect(bodies.map(b => JSON.parse(b).seq)).toEqual([1, 3]);
  });
  it('drops the message that waited when a POST fails', async () => {
    const { r, bodies, answer, at } = relay();
    for (let seq = 1; seq <= RELAY_IN_FLIGHT + 1; seq++) r.postMessage(msg(seq, RUN));
    await answer(false);
    for (let i = 1; i < RELAY_IN_FLIGHT; i++) await answer(true);
    expect(bodies.length).toBe(RELAY_IN_FLIGHT);
    at(RELAY_REST_MS); r.postMessage(msg(9, RUN));
    expect(JSON.parse(bodies[bodies.length - 1]).seq).toBe(9);
  });
  it('treats a POST that throws (offline) as a failure', async () => {
    let now = 0, calls = 0;
    const r = new ServerRelay(() => { calls++; return Promise.reject(new Error('offline')); }, () => now);
    r.postMessage(msg(1, RUN));
    await settled();
    now = 1; r.postMessage(msg(2, RUN));
    expect(calls).toBe(1);
  });
  it('allOf hands each message to every way out', () => {
    const a: LiveMessage[] = [], b: LiveMessage[] = [];
    allOf([{ postMessage: m => a.push(m) }, { postMessage: m => b.push(m) }]).postMessage(msg(1, RUN));
    expect(a).toEqual([msg(1, RUN)]);
    expect(b).toEqual([msg(1, RUN)]);
  });
});

describe('what the board takes', () => {
  it('ignores what is not a live message', () => {
    const v = new LiveView();
    for (const m of [null, 'x', 3, {}, { run: {} }, { run: { id: 1, runner: [], enemies: [] } }, { run: RUN }, { src: 'a', run: RUN },
      { src: 1, seq: 1, run: RUN }, { src: 'a', seq: 1.5, run: RUN }, { src: 'a', seq: 1, run: { id: 1, runner: [], enemies: [] } }]) v.take(m, 0);
    expect(v.heard).toBe(0);
    expect(v.current(0)).toBeNull();
  });
});
