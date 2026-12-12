// Every press counts once, however short: events queue presses, the game takes them once a frame.
import { describe, it, expect } from 'vitest';
import { PressQueue, padPresses, pressedOn, SeenPress, Chords, CHORD_MS } from '../web/src/presses';
import { PadInput, Dir } from '../web/src/pad';

const padState = (dirs: Dir[] = [], a = false): PadInput => ({ dirs: new Set(dirs), a, connected: true });

describe('press queue', () => {
  it('gives every press once, in the order it came', () => {
    const q = new PressQueue();
    q.push('u'); q.push('u'); q.push('r'); q.push('a');
    expect(q.take()).toEqual(['u', 'u', 'r', 'a']);
    expect(q.take()).toEqual([]);
  });
  it('keeps presses that come after a take for the next one', () => {
    const q = new PressQueue();
    q.push('u');
    q.take();
    q.push('d');
    expect(q.take()).toEqual(['d']);
  });
  it('stays bounded when nobody takes', () => {
    const q = new PressQueue();
    for (let i = 0; i < 1000; i++) q.push('u');
    const got = q.take();
    expect(got.length).toBeGreaterThan(3);
    expect(got.length).toBeLessThan(100);
  });
});

// Task 23: a press never lands on the next screen
describe('a press and the screen it was meant for', () => {
  it('counts on the screen that was on display when it came', () => {
    expect(pressedOn({ p: 'r', screen: 7 }, 7)).toBe(true);
  });
  it('does nothing on a screen that opened after it came', () => {
    const q = new PressQueue<SeenPress>();
    q.push({ p: 'r', screen: 7 });   // YOUR RUN on display
    const opened = 8;                // the initials open before the next frame answers it
    expect(q.take().filter(s => pressedOn(s, opened))).toEqual([]);
  });
});

// Task 24: one press, one screen
describe('chords', () => {
  it('two arrows pressed together are one press, on the screen the first came on', () => {
    const c = new Chords();
    expect(c.file('d', 1000, 5)).toEqual({ p: 'd', screen: 5 });
    expect(c.file('l', 1010, 6)).toBeNull();
  });
  it('any press inside the window adds nothing, the pad A button too', () => {
    const c = new Chords();
    c.file('u', 0, 1);
    expect(c.file('r', CHORD_MS - 1, 2)).toBeNull();
    expect(c.file('a', CHORD_MS - 1, 2)).toBeNull();
  });
  it('the same key tapped again inside the window counts, on the first press\'s screen', () => {
    const c = new Chords();
    c.file('u', 0, 3);
    expect(c.file('u', 40, 4)).toEqual({ p: 'u', screen: 3 });
  });
  it('a diagonal on a result leaves it and never reaches the intro it opened', () => {
    const c = new Chords(), q = new PressQueue<SeenPress>();
    const result = 10, intro = 11;
    for (const [p, at, shown] of [['d', 0, result], ['l', 30, intro]] as const) { const f = c.file(p, at, shown); if (f) q.push(f); }
    expect(q.take().filter(s => pressedOn(s, intro))).toEqual([]);
  });
  it('a press after the window is a new press on the screen then shown', () => {
    const c = new Chords();
    c.file('d', 0, 1);
    expect(c.file('l', CHORD_MS, 2)).toEqual({ p: 'l', screen: 2 });
  });
});

// Task 27: on the initials every arrow is a letter step, at any spacing, also two in one frame
describe('presses filed apart (the initials)', () => {
  const initials = 9;
  it('Down, Right, Down, Right, Down, Right 120 ms apart are six presses', () => {
    const c = new Chords();
    const got = (['d', 'r', 'd', 'r', 'd', 'r'] as const).map((p, i) => c.file(p, i * 120, initials, true));
    expect(got.map(s => s?.p)).toEqual(['d', 'r', 'd', 'r', 'd', 'r']);
    expect(got.every(s => s?.screen === initials)).toBe(true);
  });
  it('two presses at the same moment are two presses', () => {
    const c = new Chords();
    expect(c.file('d', 500, initials, true)).toEqual({ p: 'd', screen: initials });
    expect(c.file('r', 500, initials, true)).toEqual({ p: 'r', screen: initials });
  });
  it('a chord begun on the screen before still swallows a press that comes on the initials', () => {
    const c = new Chords();
    c.file('r', 0, initials - 1);   // the press that leaves YOUR RUN
    expect(c.file('d', 40, initials, true)).toBeNull();
  });
});

describe('pad presses between two readings', () => {
  it('a direction that went down is one press', () => {
    expect(padPresses(padState(), padState(['u']))).toEqual(['u']);
  });
  it('a direction still held is not pressed again', () => {
    expect(padPresses(padState(['u']), padState(['u']))).toEqual([]);
  });
  it('a release is not a press', () => {
    expect(padPresses(padState(['u'], true), padState())).toEqual([]);
  });
  it('A going down is a press, after the new directions', () => {
    expect(padPresses(padState(['l']), padState(['l', 'd'], true))).toEqual(['d', 'a']);
  });
  it('three short taps read between them are three presses', () => {
    const readings = [padState(), padState(['u']), padState(), padState(['u']), padState(), padState(['u']), padState()];
    const got = readings.slice(1).flatMap((now, i) => padPresses(readings[i], now));
    expect(got).toEqual(['u', 'u', 'u']);
  });
});
