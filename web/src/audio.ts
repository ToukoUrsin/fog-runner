// All sound is made in code (WebAudio): no samples, no voice.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let drone: { stop: () => void } | null = null;
let beatTimer = 0, tickTimer = 0;
const TICK_S = 0.3;   // seconds between ticks while a sight edge is under engine.ts WARN_CLOSE

export function unlock() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function env(g: GainNode, t: number, a: number, peak: number, d: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, when = 0, glideTo?: number) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
  env(g, t, 0.01, vol, dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur: number, vol: number, freq: number, when = 0) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + when;
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ctx.createBufferSource(); s.buffer = b;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(120, t + dur);
  const g = ctx.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master);
  s.start(t);
}

export const sfx = {
  blip() { tone(880, 0.08, 'triangle', 0.12); },
  move() { tone(660, 0.05, 'triangle', 0.06); },
  start() { tone(330, 0.12, 'triangle', 0.15); tone(495, 0.12, 'triangle', 0.15, 0.1); tone(660, 0.25, 'triangle', 0.18, 0.2); },
  caught() { noise(0.7, 0.5, 2400); tone(300, 0.6, 'sawtooth', 0.18, 0, 70); },
  reached() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, i * 0.09)); tone(1568, 0.6, 'sine', 0.08, 0.36); },
  timeout() { tone(220, 0.5, 'square', 0.08, 0, 110); },
  reveal() { tone(196, 1.2, 'sine', 0.12); tone(294, 1.2, 'sine', 0.08, 0.05); },
  event() { tone(1175, 0.06, 'square', 0.05); },
  bump() { tone(140, 0.09, 'triangle', 0.14, 0, 90); noise(0.06, 0.12, 900); },
  // a near miss counted: a short rising whoop
  close() { tone(520, 0.16, 'triangle', 0.14, 0, 1040); tone(780, 0.12, 'sine', 0.08, 0.1, 1560); },
  // heartbeat: called every frame with the distance margin to the nearest sight edge (units, >0 = outside)
  danger(margin: number, dt: number) {
    if (!ctx) return;
    if (margin > 900) { beatTimer = 0; return; }
    const rate = 0.25 + 1.0 * Math.max(0, margin) / 900;   // seconds between beats
    beatTimer -= dt;
    if (beatTimer <= 0) { tone(70, 0.12, 'sine', 0.35); tone(55, 0.14, 'sine', 0.25, 0.11); beatTimer = rate; }
  },
  // the warning's soft tick: called every frame, ticks every TICK_S while close (engine.ts alertLevel() 2)
  tick(close: boolean, dt: number) {
    if (!close) { tickTimer = 0; return; }
    tickTimer -= dt;
    if (tickTimer <= 0) { tone(1900, 0.03, 'sine', 0.05); tickTimer = TICK_S; }
  },
};

export function startDrone() {
  if (!ctx || !master || drone) return;
  const g = ctx.createGain(); g.gain.value = 0.05;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
  const os = [55, 82.4, 110.3].map((fr, i) => { const o = ctx!.createOscillator(); o.type = i === 2 ? 'sine' : 'sawtooth'; o.frequency.value = fr; o.detune.value = i * 4; o.connect(f); o.start(); return o; });
  f.connect(g); g.connect(master);
  drone = { stop: () => { g.gain.setTargetAtTime(0.0001, ctx!.currentTime, 0.3); os.forEach(o => o.stop(ctx!.currentTime + 1.5)); drone = null; } };
}
export function stopDrone() { drone?.stop(); }
