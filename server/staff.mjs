// /staff (Task 39.4): the events team's page, drawn by the server from tally.ts's Summary. A plain page with no script,
// no login and no link from the game; it reloads itself every minute. The day's CSV is at api/staff.csv (never cached
// by the game's service worker, which leaves /api/ alone). Both need the booth key (Task 41.4: ?k=KEY), which the page
// puts in its CSV link and keeps out of the Referer header.
import { sharePct } from '../web/src/tally.ts';

const RELOAD_S = 60;
const hh = h => `${String(h).padStart(2, '0')}:00`;
const pct = (n, runs) => (runs ? `${sharePct(n, runs)}%` : '–');
const secs = s => (s === null ? '–' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
const cells = (tag, xs) => `<tr>${xs.map(x => `<${tag}>${x}</${tag}>`).join('')}</tr>`;

function hourTable(s) {
  const levels = s.out.map((_, i) => `Level ${i + 1} out`);
  const head = cells('th', ['Hour (UTC)', 'Runs', ...levels, 'Median run', 'Phones joined', 'Calls', 'Pings', 'Peak line']);
  const rows = s.hours.filter(h => h.runs || h.phones || h.calls || h.pings || h.peak)
    .map(h => cells('td', [hh(h.hour), h.runs, ...h.out.map(n => pct(n, h.runs)), secs(h.medianS), h.phones, h.calls, h.pings, h.peak]));
  return rows.length ? `<table>${head}${rows.join('')}</table>` : '<p>Nothing yet today.</p>';
}
function dayList(s) {
  const peak = s.peakHour === null ? '0' : `${s.peak} (at ${hh(s.peakHour)})`;
  const items = [
    ['Runs today', s.runs], ...s.out.map((n, i) => [`Got level ${i + 1}'s runner out`, `${pct(n, s.runs)} (${n})`]),
    ['Median run', secs(s.medianS)], ['Phones that joined', s.phones], ['Calls', s.calls], ['Pings', s.pings],
    ['In the line now (last 5 min)', s.lineNow], ['Peak line', peak],
  ];
  return `<dl>${items.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
}

export function staffPage(s, key) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="${RELOAD_S}">
<title>Fog Runner staff ${s.day}</title><style>
body{font:20px/1.4 system-ui,sans-serif;margin:2em;background:#10141c;color:#e8edf5}
dl{display:grid;grid-template-columns:max-content auto;gap:.3em 1.5em}dt{color:#9fb0c8}dd{margin:0;font-weight:600}
table{border-collapse:collapse;margin-top:1em}th,td{padding:.3em .8em;border-bottom:1px solid #2a3344;text-align:right}
a{color:#7fd1ff}</style></head><body>
<h1>Fog Runner, ${s.day} (UTC)</h1>
${dayList(s)}
<h2>Per hour</h2>
${hourTable(s)}
<p><a href="api/staff.csv?k=${encodeURIComponent(key)}" download="fog-runner-${s.day}.csv">Download today's CSV</a></p>
</body></html>`;
}
