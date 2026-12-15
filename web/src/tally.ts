// The events team's counts for one day (Task 39.4, /staff): the runs, how far each got, and the line of phones. The
// server (server.mjs, "the staff counts") keeps one Tally a day next to the day's board and answers /staff with its
// Summary and a CSV. Nothing in it names a fan or a phone: a run is when it started, how long it ran and which levels'
// runners got out; phones, calls and pings are counts per hour. Hours are UTC, as the board's day is the UTC date
// (daily.ts today). The phones heard (Heard) stay in memory to count each phone once and to tell the line now; they
// are never saved or shown. Pure (no DOM).
// server/server.mjs imports this file as it is (Node type stripping): imports name the .ts file, as record.ts says.
import { LEVELS_PER_RUN } from './daily.ts';

export const HOURS = 24;
export const ACTIVE_MS = 5 * 60000;    // a phone heard this recently is in the line now
export const MAX_RUNS = 10000;         // runs one day keeps (the hosted server hears live messages from anyone)
export const MAX_PHONES_HEARD = 20000; // phones one day counts

// at: when the run's first message came (ms); ms: how long it ran, to its last message; out[i]: level i's runner got
// out (reached the goal)
export interface TallyRun { at: number; ms: number; out: boolean[] }
// per hour of the day: phones that joined the line, calls and pings taken, and the peak line (the most phones heard
// within ACTIVE_MS of one another)
export interface Tally { day: string; runs: TallyRun[]; phones: number[]; calls: number[]; pings: number[]; peak: number[] }
export type Counted = 'phones' | 'calls' | 'pings';
// the phones heard today: joined counts each once, at is when each was last heard (the line now)
export interface Heard { joined: Set<string>; at: Map<string, number>; hour: number }

const zeros = (): number[] => Array(HOURS).fill(0);
export const newTally = (day: string): Tally => ({ day, runs: [], phones: zeros(), calls: zeros(), pings: zeros(), peak: zeros() });
export const newHeard = (): Heard => ({ joined: new Set(), at: new Map(), hour: -1 });
export const hourOf = (at: number): number => new Date(at).getUTCHours();

// ---------- counting ----------
// a run starts (null: the day keeps MAX_RUNS already)
export function startRun(t: Tally, at: number): TallyRun | null {
  if (t.runs.length >= MAX_RUNS) return null;
  const run: TallyRun = { at, ms: 0, out: Array(LEVELS_PER_RUN).fill(false) };
  t.runs.push(run);
  return run;
}
export function runHeard(run: TallyRun, at: number) { run.ms = Math.max(run.ms, at - run.at); }
export function runnerOut(run: TallyRun, level: number) { if (level >= 0 && level < run.out.length) run.out[level] = true; }
export function count(t: Tally, what: Counted, at: number) { t[what][hourOf(at)]++; }

// a phone heard at `at`: it joins the first time today, and the hour's peak line is looked at whenever the line can
// have grown (a phone new or back after ACTIVE_MS) and with the first phone heard in each hour
export function phoneHeard(t: Tally, h: Heard, phone: string, at: number) {
  if (!h.joined.has(phone)) {
    if (h.joined.size >= MAX_PHONES_HEARD) return;
    h.joined.add(phone);
    count(t, 'phones', at);
  }
  const last = h.at.get(phone), hour = hourOf(at);
  h.at.set(phone, at);
  if (last !== undefined && at - last < ACTIVE_MS && hour === h.hour) return;
  h.hour = hour;
  t.peak[hour] = Math.max(t.peak[hour], lineNow(h, at));
}
// the phones heard within ACTIVE_MS before at
export function lineNow(h: Heard, at: number): number {
  for (const [phone, last] of h.at) if (at - last >= ACTIVE_MS) h.at.delete(phone);
  return h.at.size;
}

// ---------- what /staff shows ----------
// medianS: the median run in whole seconds (null: no runs), taken over each run's own length rounded to whole seconds
// (runS), so every hour, the day and the CSV round alike (Task 47.6); out[i]: runs whose level i runner got out
export interface Counts { runs: number; out: number[]; medianS: number | null; phones: number; calls: number; pings: number; peak: number }
export interface HourRow extends Counts { hour: number }
export interface Summary extends Counts { day: string; peakHour: number | null; lineNow: number; hours: HourRow[] }

const sum = (a: number[]) => a.reduce((s, x) => s + x, 0);
const runS = (ms: number): number => Math.round(ms / 1000);
export function medianS(ms: number[]): number | null {
  if (!ms.length) return null;
  const s = ms.map(runS).sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}
// the share of runs, in whole percent (null: no runs)
export const sharePct = (n: number, runs: number): number | null => (runs ? Math.round((100 * n) / runs) : null);
function runCounts(runs: TallyRun[]) {
  const out = Array.from({ length: LEVELS_PER_RUN }, (_, i) => runs.filter(r => r.out[i]).length);
  return { runs: runs.length, out, medianS: medianS(runs.map(r => r.ms)) };
}
function hourRow(t: Tally, hour: number): HourRow {
  const runs = t.runs.filter(r => hourOf(r.at) === hour);
  return { hour, ...runCounts(runs), phones: t.phones[hour], calls: t.calls[hour], pings: t.pings[hour], peak: t.peak[hour] };
}
export function summary(t: Tally, line: number): Summary {
  const peak = Math.max(...t.peak);
  return {
    day: t.day, ...runCounts(t.runs), phones: sum(t.phones), calls: sum(t.calls), pings: sum(t.pings), peak,
    peakHour: peak ? t.peak.indexOf(peak) : null, lineNow: line, hours: Array.from({ length: HOURS }, (_, h) => hourRow(t, h)),
  };
}

// ---------- the one-day CSV: a row per hour (UTC), then the day ----------
const LEVEL_NOS = Array.from({ length: LEVELS_PER_RUN }, (_, i) => i + 1);
export const CSV_HEAD = [
  'day', 'hour_utc', 'runs', ...LEVEL_NOS.map(n => `level_${n}_out`), ...LEVEL_NOS.map(n => `level_${n}_out_pct`),
  'median_run_s', 'phones_joined', 'calls', 'pings', 'peak_line',
].join(',');
function csvRow(day: string, hour: string, c: Counts): string {
  const pct = c.out.map(n => sharePct(n, c.runs) ?? '');
  return [day, hour, c.runs, ...c.out, ...pct, c.medianS ?? '', c.phones, c.calls, c.pings, c.peak].join(',');
}
export function tallyCsv(t: Tally): string {
  const s = summary(t, 0);
  const rows = s.hours.map(h => csvRow(t.day, String(h.hour).padStart(2, '0'), h));
  return [CSV_HEAD, ...rows, csvRow(t.day, 'all', s)].join('\r\n') + '\r\n';
}

// ---------- a saved day, read back (null: not one) ----------
const isCount = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 0;
const isHours = (a: unknown) => Array.isArray(a) && a.length === HOURS && a.every(isCount);
function isRun(r: unknown): r is TallyRun {
  const o = r as TallyRun;
  return !!o && typeof o === 'object' && isCount(o.at) && isCount(o.ms) && Array.isArray(o.out)
    && o.out.length === LEVELS_PER_RUN && o.out.every(x => typeof x === 'boolean');
}
export function asTally(v: unknown, day: string): Tally | null {
  const o = v as Tally;
  if (!o || typeof o !== 'object' || o.day !== day || !Array.isArray(o.runs) || !o.runs.every(isRun)) return null;
  if (![o.phones, o.calls, o.pings, o.peak].every(isHours)) return null;
  return { day, runs: o.runs.slice(0, MAX_RUNS), phones: o.phones, calls: o.calls, pings: o.pings, peak: o.peak };
}
