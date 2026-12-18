// Task 39.2: booth codes (web/src/pairing.ts), and what /call shows with no code or a stale one (web/src/calls.ts).
import { describe, it, expect } from 'vitest';
import {
  CODE_LETTERS, PAIR_KEY, boothCodeFrom, isBoothCode, isPair, keepCode, keptPair, newBoothCode, typedCodeState,
} from '../web/src/pairing';
import { CALL_GRACE_S, TOO_LATE, callsCloseAt, callsOpenAt, phoneScreen, type PhoneState, type Split } from '../web/src/calls';

describe('booth codes', () => {
  it('are four letters, never I or O', () => {
    expect(CODE_LETTERS).toHaveLength(24);
    expect(CODE_LETTERS).not.toMatch(/[IO]/);
    expect(['ABCD', 'WXYZ', 'HJKN'].every(isBoothCode)).toBe(true);
    expect(['abcd', 'ABC', 'ABCDE', 'ABIO', 'AB1D', '', null, 1234].some(isBoothCode)).toBe(false);
  });
  it('are made from the picks given', () => {
    expect(newBoothCode(() => 0)).toBe('AAAA');
    expect(newBoothCode(n => n - 1)).toBe('ZZZZ');
    const picks = [0, 1, 2, 23];
    expect(newBoothCode(() => picks.shift()!)).toBe('ABCZ');
  });
  it('are read as a phone types them: any case, spaces around', () => {
    expect(boothCodeFrom('wxyz')).toBe('WXYZ');
    expect(boothCodeFrom('  WxYz ')).toBe('WXYZ');
    expect(boothCodeFrom('W XYZ')).toBeNull();
    expect(boothCodeFrom('oops')).toBeNull();
    expect(boothCodeFrom(null)).toBeNull();
    expect(boothCodeFrom(undefined)).toBeNull();
  });
  // Task 43.3: a JOIN with nothing typed (or /call?b=) asks for the letters again; it is not told the code is wrong
  it('typed as nothing are no code yet, typed wrong are stale', () => {
    for (const blank of ['', '   ', null, undefined]) expect(typedCodeState(blank)).toBe('none');
    expect(typedCodeState('abc')).toBe('stale');
    expect(typedCodeState('OOPS')).toBe('stale');
    expect(typedCodeState(' wxyz ')).toBe('ok');
  });
});

describe('the phone with no code, or one the server no longer has', () => {
  const state = (code: PhoneState['code']): PhoneState => ({ intro: '', online: true, full: false, code });
  const split: Split = {
    b: 'WXYZ', run: 1, level: 0, levels: 3, id: 'L7', data: 'data/', goal: 'Mid tower', open: true,
    made: 0, caught: 0, outcome: null, right: null,
  };

  it('asks for the code on the big screen, with no call buttons', () => {
    const s = phoneScreen({ line: null }, state('none'));
    expect(s).toMatchObject({ head: 'BOOTH CODE', ask: false, askCode: true, note: '', tally: '' });
    expect(s.line).toMatch(/four letters under the QR code on the big screen/);
    expect(s.note).not.toMatch(/not on the big screen/);
  });
  it('says a stale code is not on the big screen now', () => {
    expect(phoneScreen({ line: null }, state('stale'))).toMatchObject({ askCode: true, ask: false });
    expect(phoneScreen({ line: null }, state('stale')).note).toMatch(/not on the big screen/);
  });
  it('with a code, calls as before and hides the code box', () => {
    expect(phoneScreen({ line: split, yours: null, yourRight: 0 }, state('ok'))).toMatchObject({ ask: true, askCode: false, tone: 'open' });
    expect(phoneScreen({ line: null }, state('ok'))).toMatchObject({ head: 'NEXT CHASE', askCode: false });
  });
  it('says too late when the server turned the call away, closed otherwise', () => {
    const closed = { line: { ...split, open: false }, yours: null, yourRight: 0 };
    expect(phoneScreen(closed, { ...state('ok'), late: true })).toMatchObject({ note: TOO_LATE, ask: false, tone: 'wait' });
    expect(TOO_LATE).toMatch(/^Too late for this level/);
    expect(phoneScreen(closed, state('ok')).note).toMatch(/^Calls are closed/);
  });
});

// Task 41.4: the line gets time: calls open with the intro card and stay open until 8 s into play (Task 56.6, was 3 s)
describe('when a level takes calls', () => {
  it('takes them through the intro and the first 8 s of play', () => {
    expect(CALL_GRACE_S).toBe(8);
    expect(callsOpenAt({ phase: 'intro', t: 0 })).toBe(true);
    expect(callsOpenAt({ phase: 'play', t: 0 })).toBe(true);
    expect(callsOpenAt({ phase: 'play', t: 3.5 })).toBe(true);
    expect(callsOpenAt({ phase: 'play', t: 7.9 })).toBe(true);
  });
  it('closes them at 8 s, on a result, on a level with an outcome, and on a play message with no time', () => {
    expect(callsOpenAt({ phase: 'play', t: 8 })).toBe(false);
    expect(callsOpenAt({ phase: 'play', t: 1, outcome: 'caught' })).toBe(false);
    expect(callsOpenAt({ phase: 'result', t: 1 })).toBe(false);
    expect(callsOpenAt({ phase: 'play' })).toBe(false);
    expect(callsOpenAt({ phase: 'play', t: -1 })).toBe(false);
  });
  // Task 69.3: "The phone says 'Call it before GO.' It still accepted a MADE IT call after GO."
  it('tells the phone when, and closes exactly CALL_GRACE_S into play', () => {
    const split: Split = { b: 'TEST', run: 1, level: 0, levels: 3, id: 'x', data: 'data/', goal: 'pit', open: true, made: 0, caught: 0, outcome: null, right: null };
    const note = phoneScreen({ line: split, yours: null, yourRight: 0 }, { intro: '', online: true, full: false, code: 'ok' }).note;
    expect(note).toBe('Will the runner make it? Call it in the first seconds.');
    expect(note).not.toMatch(/GO/);
    expect(callsCloseAt(0, 1_000)).toBe(9_000);
    expect(callsCloseAt(2.5, 50_000)).toBe(55_500);
    expect(callsCloseAt(CALL_GRACE_S, 7)).toBe(7);
  });
});

// Task 50.4: one code per game window, kept in sessionStorage across levels and reloads
describe("a game window's code", () => {
  const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
  let n = 0;
  const pick = (k: number) => (n++ * 7) % k;

  it('is made once and kept: asked again (another level, a reload) it is the same code and key', () => {
    const s = store();
    const a = keptPair(s, pick);
    expect(isPair(a)).toBe(true);
    expect(keptPair(s, pick)).toEqual(a);
    expect(keptPair({ getItem: s.getItem, setItem: () => { throw new Error('written again'); } }, pick)).toEqual(a);
  });

  it('two windows (two stores) get their own key', () => {
    expect(keptPair(store(), pick).key).not.toBe(keptPair(store(), pick).key);
  });

  it("takes the code the server answered with, keeping its key; anything else leaves it as it was", () => {
    const s = store();
    const a = keptPair(s, pick);
    const other = a.b === 'WXYZ' ? 'ABCD' : 'WXYZ';
    keepCode(s, other, pick);
    expect(keptPair(s, pick)).toEqual({ b: other, key: a.key });
    keepCode(s, 'oops', pick);
    expect(keptPair(s, pick).b).toBe(other);
  });

  it('a broken stored value is made again', () => {
    for (const bad of ['{', 'null', '{"b":"ABCD","key":"short"}', '{"b":"abcd","key":"0123456789abcdef"}']) {
      const s = store();
      s.setItem(PAIR_KEY, bad);
      expect(isPair(keptPair(s, pick))).toBe(true);
    }
  });
});
