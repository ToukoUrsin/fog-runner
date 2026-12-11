// Every press counts once, however short: events queue presses, the game takes them once a frame.
import { describe, it, expect } from 'vitest';
import { PressQueue, padPresses } from '../web/src/presses';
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
