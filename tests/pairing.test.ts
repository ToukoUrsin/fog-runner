// Task 39.2: booth codes (web/src/pairing.ts), and what /call shows with no code or a stale one (web/src/calls.ts).
import { describe, it, expect } from 'vitest';
import { CODE_LETTERS, boothCodeFrom, isBoothCode, newBoothCode } from '../web/src/pairing';
import { phoneScreen, type PhoneState, type Split } from '../web/src/calls';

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
    expect(s.line).toMatch(/four letters under the QR code/);
  });
  it('says a stale code is not on the big screen now', () => {
    expect(phoneScreen({ line: null }, state('stale'))).toMatchObject({ askCode: true, ask: false });
    expect(phoneScreen({ line: null }, state('stale')).note).toMatch(/not on the big screen/);
  });
  it('with a code, calls as before and hides the code box', () => {
    expect(phoneScreen({ line: split, yours: null, yourRight: 0 }, state('ok'))).toMatchObject({ ask: true, askCode: false, tone: 'open' });
    expect(phoneScreen({ line: null }, state('ok'))).toMatchObject({ head: 'NEXT CHASE', askCode: false });
  });
});
