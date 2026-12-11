// Test-only clock, preloaded into the server by tests/server.test.ts with --require.
// FAKE_NOW is the starting instant; an IPC message { now } jumps to another one (and is echoed back once applied).
// Time keeps running at normal speed from whichever instant was set last.
const RealDate = Date;
let base = RealDate.parse(process.env.FAKE_NOW);
let since = RealDate.now();
const now = () => base + (RealDate.now() - since);

class FakeDate extends RealDate {
  constructor(...args) {
    if (args.length) super(...args);
    else super(now());
  }
  static now() { return now(); }
}
globalThis.Date = FakeDate;

process.on('message', m => {
  if (!m || typeof m.now !== 'string') return;
  base = RealDate.parse(m.now);
  since = RealDate.now();
  process.send({ now: m.now });
});
