// What a phone in the line shows on /call (Task 36.1). Pure (no DOM). The server (server.mjs, "the line's calls")
// answers GET api/calls?b=<booth code>&phone=<id> with the level being called (the split) and this phone's call and
// right calls. Task 39.2: with no booth code, or one the server no longer has, the phone asks for the code on /board.
// Task 41.4: a level's calls open when its intro card shows and stay open until CALL_GRACE_S into play, so a fan who
// starts level 1 at once does not shut the line out; a call that still comes too late is told so. Task 56.6: 8 s, so a
// phone that scans the QR code as the run starts still gets its call in. Task 69.3: the phone says so ("in the first
// seconds", not "before GO"), and the server closes them at that moment on its own clock (callsCloseAt), not at the
// next live message after it.
export type Call = 'made' | 'caught';
// b: the booth code whose calls these are
export interface Split {
  b: string; run: number; level: number; levels: number; id: string; data: string; goal: string; open: boolean;
  made: number; caught: number; outcome: Call | null; right: number | null;
}
export interface PhoneView { line: Split | null; yours?: Call | null; yourRight?: number }
// intro: the level's intro line ('' until its level file is loaded); online: the last poll reached the server;
// full: the server turned this phone away because the level already had its 500 calls; code: the booth code this
// phone calls for, 'none' before one is given, 'stale' when the server has no booth with it (mistyped, or forgotten);
// late: the server turned this phone's call away because the level's calls had closed
export interface PhoneState { intro: string; online: boolean; full: boolean; code: 'ok' | 'none' | 'stale'; late?: boolean }
export type Tone = 'wait' | 'open' | 'right' | 'wrong';
// ask: the MADE IT and CAUGHT buttons; askCode: the booth code's box
export interface PhoneScreen { head: string; line: string; note: string; tally: string; ask: boolean; askCode: boolean; tone: Tone }

export const CALL_WORD: Record<Call, string> = { made: 'MADE IT', caught: 'CAUGHT' };
export const PHONE_ID = /^[a-z0-9]{8,40}$/;
export const CALL_GRACE_S = 8;
const ID_CHARS = 16;

// whether a level's calls may stay open where the game's live message says it stands: its intro, or play (t: seconds
// into play) before CALL_GRACE_S while the level has no outcome; once closed they stay closed (server.mjs)
export function callsOpenAt(r: { phase: string; t?: unknown; outcome?: unknown }): boolean {
  if (r.phase === 'intro') return true;
  return r.phase === 'play' && !r.outcome && typeof r.t === 'number' && r.t >= 0 && r.t < CALL_GRACE_S;
}
// the moment (ms, on the clock of now) play reaches CALL_GRACE_S, from a play message heard at now saying t seconds
// into play
export function callsCloseAt(t: number, now: number): number {
  return now + (CALL_GRACE_S - t) * 1000;
}

// a phone's random id: getRandomValues, as randomUUID needs https and the booth serves the line over plain http
export function newPhoneId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(ID_CHARS)), b => (b % 36).toString(36)).join('');
}

export function phoneScreen(v: PhoneView, st: PhoneState): PhoneScreen {
  if (st.code !== 'ok') return codeScreen(st.code === 'stale');
  return { ...callScreen(v, st), askCode: false };
}
function codeScreen(stale: boolean): PhoneScreen {
  const note = stale ? 'That code is not on the big screen now. Check the letters under the QR code.' : '';
  return { head: 'BOOTH CODE', line: 'Type the four letters under the QR code on the big screen.', note, tally: '', ask: false, askCode: true, tone: 'wait' };
}
function callScreen(v: PhoneView, st: PhoneState): Omit<PhoneScreen, 'askCode'> {
  const tally = st.online ? `Right calls this session: ${v.yourRight ?? 0}` : 'Looking for the booth...';
  const s = v.line;
  if (!s) return { head: 'NEXT CHASE', line: 'Calls open when the next level starts on the big screen.', note: '', tally, ask: false, tone: 'wait' };
  const head = `LEVEL ${s.level + 1} OF ${s.levels}`, yours = v.yours ?? null;
  if (s.outcome) return { head, line: outcomeLine(s.outcome), ...verdict(s.outcome, yours), tally, ask: false };
  const line = st.intro || goalLine(s.goal);
  if (yours) return { head, line, note: `Your call: ${CALL_WORD[yours]}`, tally, ask: false, tone: 'open' };
  if (!s.open) return { head, line, note: closedNote(!!st.late), tally, ask: false, tone: 'wait' };
  if (st.full) return { head, line, note: 'The line is full for this level.', tally, ask: false, tone: 'wait' };
  return { head, line, note: 'Will the runner make it? Call it in the first seconds.', tally, ask: true, tone: 'open' };
}
export const TOO_LATE = 'Too late for this level. Call the next one.';
const closedNote = (late: boolean) => (late ? TOO_LATE : 'Calls are closed for this level. Call the next one.');
// a fan whose time ran out did not make it either, so the server settles that level as CAUGHT
function outcomeLine(outcome: Call) { return outcome === 'made' ? 'The runner made it.' : 'The runner did not make it.'; }
function verdict(outcome: Call, yours: Call | null): { note: string; tone: Tone } {
  if (!yours) return { note: 'You did not call this one.', tone: 'wait' };
  if (yours === outcome) return { note: 'You called it right!', tone: 'right' };
  return { note: `Not this time: you called ${CALL_WORD[yours]}.`, tone: 'wrong' };
}
// before the level file arrives: the task without its story
function goalLine(goal: string) { return `Reach the ${goal ? goal.toLowerCase() : 'goal'} unseen.`; }
