// Task 28.5: the live chase on the second monitor. The game sends at most ten messages a second and says "no run" once;
// /board keeps the last run while it is fresh and ignores anything that is not a live message.
import { describe, it, expect } from 'vitest';
import { LiveSender, LiveView, LiveMessage, LiveRun, LIVE_EVERY_MS, LIVE_STALE_MS } from '../web/src/live';

const RUN = { id: 'lvl', runner: [100, 200], enemies: [] } as unknown as LiveRun;
function sender() {
  const sent: LiveMessage[] = [];
  return { sent, s: new LiveSender({ postMessage: m => sent.push(m) }) };
}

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
    expect(sent).toEqual([{ run: RUN }, { run: null }]);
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
    v.take({ run: RUN }, 1000);
    expect(v.current(1000 + LIVE_STALE_MS - 1)).toBe(RUN);
    expect(v.current(1000 + LIVE_STALE_MS)).toBeNull();
  });
  it('goes back to the board alone when the game says no run', () => {
    const v = new LiveView();
    v.take({ run: RUN }, 0);
    v.take({ run: null }, 100);
    expect(v.current(150)).toBeNull();
    expect(v.heard).toBe(2);
  });
  it('ignores what is not a live message', () => {
    const v = new LiveView();
    for (const m of [null, 'x', 3, {}, { run: {} }, { run: { id: 1, runner: [], enemies: [] } }]) v.take(m, 0);
    expect(v.heard).toBe(0);
    expect(v.current(0)).toBeNull();
  });
});
