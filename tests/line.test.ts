// Task 36: what /board and the result screen say about the line's calls, and the /call address in /board's QR code.
// Task 39.2: the address carries the booth code of the game in the chase.
import { describe, it, expect } from 'vitest';
import { asSplit, boardCode, boardLine, callAddress, calledLine, isLoopbackHost, liveCode, offersCode, shortAddress, showsLive, splitFor, splitLine, wantedCode } from '../web/src/line';
import type { Split } from '../web/src/calls';
import { qrCode } from '../web/src/qr';

const split = (over: Partial<Split> = {}): Split => ({
  b: 'WXYZ', run: 1, level: 0, levels: 3, id: 'L7', data: 'data/', goal: 'Mid tower', open: true,
  made: 7, caught: 3, outcome: null, right: null, ...over,
});
const page = (href: string) => new URL(href);

describe('the /call address', () => {
  it("is the hosted site's own /call", () => {
    expect(callAddress(page('https://hk-cloud9.fly.dev/board'), null)).toBe('https://hk-cloud9.fly.dev/call');
    expect(callAddress(page('https://hk-cloud9.fly.dev/board.html?x=1#y'), null)).toBe('https://hk-cloud9.fly.dev/call');
  });
  it('is the address the board was opened at on the venue network', () => {
    expect(callAddress(page('http://192.168.1.20:8080/board'), null)).toBe('http://192.168.1.20:8080/call');
  });
  it("is the booth server's network address when /board is opened at localhost", () => {
    const where = { host: '192.168.1.20', port: 8080 };
    for (const at of ['http://localhost:8080/board', 'http://127.0.0.1:8080/board', 'http://[::1]:8080/board']) {
      expect(callAddress(page(at), where)).toBe('http://192.168.1.20:8080/call');
    }
    expect(callAddress(page('http://localhost:8080/board'), { host: 'fd00::5', port: 8080 })).toBe('http://[fd00::5]:8080/call');
  });
  it('is none at localhost while the server has no network address, or did not answer', () => {
    expect(callAddress(page('http://localhost:8080/board'), { host: null, port: 8080 })).toBeNull();
    expect(callAddress(page('http://localhost:8080/board'), null)).toBeNull();
  });
  it('opens /call?b=CODE with the booth code of the game the board shows', () => {
    expect(callAddress(page('https://hk-cloud9.fly.dev/board'), null, 'WXYZ')).toBe('https://hk-cloud9.fly.dev/call?b=WXYZ');
    expect(callAddress(page('https://hk-cloud9.fly.dev/board?b=ABCD'), null, 'WXYZ')).toBe('https://hk-cloud9.fly.dev/call?b=WXYZ');
    expect(callAddress(page('http://localhost:8080/board'), { host: '192.168.1.20', port: 8080 }, 'WXYZ')).toBe('http://192.168.1.20:8080/call?b=WXYZ');
  });
  it('prints without its scheme or its code, and fits a QR code', () => {
    expect(shortAddress('http://192.168.100.200:8080/call')).toBe('192.168.100.200:8080/call');
    expect(shortAddress('https://hk-cloud9.fly.dev/call')).toBe('hk-cloud9.fly.dev/call');
    expect(shortAddress('https://hk-cloud9.fly.dev/call?b=WXYZ')).toBe('hk-cloud9.fly.dev/call');
    expect(qrCode('http://192.168.100.200:65535/call')).not.toBeNull();
    expect(qrCode('http://192.168.100.200:65535/call?b=WXYZ')).not.toBeNull();
    expect(qrCode('https://hk-cloud9.fly.dev/call?b=WXYZ')).not.toBeNull();
  });
  it('knows loopback names as the page URL gives them', () => {
    expect(['localhost', '127.0.0.1', '127.1.2.3', '[::1]'].every(isLoopbackHost)).toBe(true);
    expect(['192.168.1.20', 'hk-cloud9.fly.dev', 'localhost.example'].some(isLoopbackHost)).toBe(false);
  });
});

describe("the line's words", () => {
  it('shows the live split', () => {
    expect(splitLine(split())).toBe('Line says: 7 MADE IT · 3 CAUGHT');
    expect(boardLine(split())).toBe('Line says: 7 MADE IT · 3 CAUGHT');
  });
  it('after the level, how many called it right', () => {
    const done = split({ open: false, outcome: 'made', right: 7 });
    expect(calledLine(done)).toBe('The line called it: 7 of 10');
    expect(boardLine(done)).toBe('The line called it: 7 of 10');
  });
  it('has no result line when no phone called', () => {
    const none = split({ made: 0, caught: 0, open: false, outcome: 'caught', right: 0 });
    expect(calledLine(none)).toBeNull();
    expect(boardLine(none)).toBe('No calls on this level');
    expect(calledLine(split())).toBeNull();
    expect(calledLine(null)).toBeNull();
  });
  it('invites calls while no split matches the chase', () => {
    expect(boardLine(null)).toBe('Call MADE IT or CAUGHT before GO');
  });
  it('invites calls while they are open and none came in, then shows the split', () => {
    expect(boardLine(split({ made: 0, caught: 0 }))).toBe('Call MADE IT or CAUGHT before GO');
    expect(boardLine(split({ made: 1, caught: 0 }))).toBe('Line says: 1 MADE IT · 0 CAUGHT');
    expect(boardLine(split({ made: 0, caught: 0, open: false }))).toBe('Line says: 0 MADE IT · 0 CAUGHT');
  });
});

describe('the split the board takes', () => {
  it('takes the server split and nothing else', () => {
    expect(asSplit(split())).toEqual(split());
    expect(asSplit(null)).toBeNull();
    expect(asSplit({ made: 1 })).toBeNull();
    expect(asSplit({ ...split(), made: '7' })).toBeNull();
    expect(asSplit({ ...split(), b: undefined })).toBeNull();
    expect(asSplit({ ...split(), b: 'wxyz' })).toBeNull();
  });
  it('shows it only beside the level it is for', () => {
    expect(splitFor(split(), { id: 'L7', level: 0 })).toEqual(split());
    expect(splitFor(split(), { id: 'L8', level: 0 })).toBeNull();
    expect(splitFor(split(), { id: 'L7', level: 1 })).toBeNull();
    expect(splitFor(null, { id: 'L7', level: 0 })).toBeNull();
  });
});

describe('the booth code the board shows (Task 39.2)', () => {
  it('reads the code the server put on a relayed live message', () => {
    expect(liveCode({ src: 'g1', seq: 1, run: null, b: 'WXYZ' })).toBe('WXYZ');
    expect(liveCode({ src: 'g1', seq: 1, run: null })).toBeNull();
    expect(liveCode({ b: 'WXY' })).toBeNull();
    expect(liveCode(null)).toBeNull();
  });
  it("is the chase's code, else the booth server's own, else none", () => {
    const where = { host: '192.168.1.20', port: 8080, code: 'ABCD' };
    expect(boardCode('WXYZ', where)).toBe('WXYZ');
    expect(boardCode(null, where)).toBe('ABCD');
    expect(boardCode(null, { ...where, code: null })).toBeNull();
    expect(boardCode(null, { ...where, code: 'abcd' })).toBeNull();
    expect(boardCode(null, null)).toBeNull();
  });
  it("is the booth server's own while the chase has no code yet ('' before any live message)", () => {
    const where = { host: '192.168.1.20', port: 8090, code: 'WXYZ' };
    expect(boardCode('', where)).toBe('WXYZ');
    expect(boardCode('', null)).toBeNull();
    expect(callAddress(new URL('http://127.0.0.1:8080/board'), where, boardCode('', where))).toBe('http://192.168.1.20:8090/call?b=WXYZ');
  });
});

// Task 41.4: /board and its QR code belong to one game
describe('the one game a board shows (Task 41.4)', () => {
  const where = { host: '192.168.1.20', port: 8080, code: 'ABCD' };
  it('wants the code it was given, else the booth server\'s own, else none', () => {
    expect(wantedCode('WXYZ', where)).toBe('WXYZ');
    expect(wantedCode(null, where)).toBe('ABCD');
    expect(wantedCode('WXIO', null)).toBeNull();
    expect(wantedCode(null, { ...where, code: null })).toBeNull();
    expect(wantedCode(null, null)).toBeNull();
  });
  it("shows the chase's code first, then the code given", () => {
    expect(boardCode('HJKL', where, 'WXYZ')).toBe('HJKL');
    expect(boardCode(null, where, 'WXYZ')).toBe('WXYZ');
    expect(boardCode(null, null, 'WXYZ')).toBe('WXYZ');
  });
  it('takes only the game window in its own browser when it has one', () => {
    expect(showsLive({ src: 'mine', run: null }, 'mine', 'WXYZ')).toBe(true);
    expect(showsLive({ src: 'other', b: 'WXYZ', run: null }, 'mine', 'WXYZ')).toBe(false);
  });
  it('else only the game the server put the wanted code on, and nothing with no code', () => {
    expect(showsLive({ src: 'g1', b: 'WXYZ', run: null }, null, 'WXYZ')).toBe(true);
    expect(showsLive({ src: 'g2', b: 'HJKL', run: null }, null, 'WXYZ')).toBe(false);
    expect(showsLive({ src: 'g3', run: null }, null, 'WXYZ')).toBe(false);
    expect(showsLive({ src: 'g1', b: 'WXYZ', run: null }, null, null)).toBe(false);
    expect(showsLive(null, null, 'WXYZ')).toBe(false);
  });
});

// Task 59.5: a /board opened cold shows the game live on the server most recently
describe('the game a board opened cold shows (Task 59.5)', () => {
  const hosted = { host: null, port: 8080, code: null, newest: 'HJKL', games: 1 };
  it('wants the newest live game when it was given no code and the server has none of its own', () => {
    expect(wantedCode(null, hosted)).toBe('HJKL');
    expect(boardCode(null, hosted)).toBe('HJKL');
    expect(wantedCode(null, { ...hosted, newest: null, games: 0 })).toBeNull();
    expect(wantedCode(null, { ...hosted, newest: 'hjkl' })).toBeNull();
  });
  it('keeps a code it was given, and the booth server\'s own, over the newest', () => {
    expect(wantedCode('WXYZ', hosted)).toBe('WXYZ');
    expect(wantedCode(null, { ...hosted, code: 'ABCD' })).toBe('ABCD');
  });
  it('offers to type a code only while it shows the newest of several live games', () => {
    expect(offersCode(null, { ...hosted, games: 2 })).toBe(true);
    expect(offersCode(null, hosted)).toBe(false);
    expect(offersCode('WXYZ', { ...hosted, games: 2 })).toBe(false);
    expect(offersCode(null, { ...hosted, code: 'ABCD', games: 2 })).toBe(false);
    expect(offersCode(null, null)).toBe(false);
  });
});
