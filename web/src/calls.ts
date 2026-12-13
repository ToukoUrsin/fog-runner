// What a phone in the line shows on /call (Task 36.1). Pure (no DOM). The server (server.mjs, "the line's calls")
// answers GET api/calls?phone=<id> with the level being called (the split) and this phone's call and right calls.
export type Call = 'made' | 'caught';
export interface Split {
  run: number; level: number; levels: number; id: string; data: string; goal: string; open: boolean;
  made: number; caught: number; outcome: Call | null; right: number | null;
}
export interface PhoneView { line: Split | null; yours?: Call | null; yourRight?: number }
// intro: the level's intro line ('' until its level file is loaded); online: the last poll reached the server;
// full: the server turned this phone away because the level already had its 500 calls
export interface PhoneState { intro: string; online: boolean; full: boolean }
export type Tone = 'wait' | 'open' | 'right' | 'wrong';
export interface PhoneScreen { head: string; line: string; note: string; tally: string; ask: boolean; tone: Tone }

export const CALL_WORD: Record<Call, string> = { made: 'MADE IT', caught: 'CAUGHT' };
export const PHONE_ID = /^[a-z0-9]{8,40}$/;
const ID_CHARS = 16;

// a phone's random id: getRandomValues, as randomUUID needs https and the booth serves the line over plain http
export function newPhoneId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(ID_CHARS)), b => (b % 36).toString(36)).join('');
}

export function phoneScreen(v: PhoneView, st: PhoneState): PhoneScreen {
  const tally = st.online ? `Right calls this session: ${v.yourRight ?? 0}` : 'Looking for the booth...';
  const s = v.line;
  if (!s) return { head: 'NEXT CHASE', line: 'Calls open when the next level starts on the big screen.', note: '', tally, ask: false, tone: 'wait' };
  const head = `LEVEL ${s.level + 1} OF ${s.levels}`, yours = v.yours ?? null;
  if (s.outcome) return { head, line: outcomeLine(s.outcome), ...verdict(s.outcome, yours), tally, ask: false };
  const line = st.intro || goalLine(s.goal);
  if (yours) return { head, line, note: `Your call: ${CALL_WORD[yours]}`, tally, ask: false, tone: 'open' };
  if (!s.open) return { head, line, note: 'Calls are closed for this level. Call the next one.', tally, ask: false, tone: 'wait' };
  if (st.full) return { head, line, note: 'The line is full for this level.', tally, ask: false, tone: 'wait' };
  return { head, line, note: 'Will the runner make it? Call it before GO.', tally, ask: true, tone: 'open' };
}
// a fan whose time ran out did not make it either, so the server settles that level as CAUGHT
function outcomeLine(outcome: Call) { return outcome === 'made' ? 'The runner made it.' : 'The runner did not make it.'; }
function verdict(outcome: Call, yours: Call | null): { note: string; tone: Tone } {
  if (!yours) return { note: 'You did not call this one.', tone: 'wait' };
  if (yours === outcome) return { note: 'You called it right!', tone: 'right' };
  return { note: `Not this time: you called ${CALL_WORD[yours]}.`, tone: 'wrong' };
}
// before the level file arrives: the task without its story
function goalLine(goal: string) { return `Reach the ${goal ? goal.toLowerCase() : 'goal'} unseen.`; }
