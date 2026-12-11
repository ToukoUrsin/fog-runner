// The one line the result screen teaches with: what caught the light and where the route went instead, or the
// closest call. Checked on a small hand-made level (a room of floor, a game clock that starts at 28:40).
import { describe, it, expect } from 'vitest';
import { Run, Walk, LevelData, PlayerData, NWC, MAPN } from '../web/src/engine';
import { Route } from '../web/src/route';
import { lesson, place, compass, clockAt } from '../web/src/lesson';

// walk cells x, y 2000..8000
function room(): Walk {
  const m = new Uint8Array(NWC * NWC);
  for (let i = 20; i < 80; i++) for (let j = 20; j < 80; j++) m[i * NWC + j] = 1;
  return new Walk(m);
}
const T0 = 28 * 60 + 40;
function level(players: PlayerData[], dur = 60): LevelData {
  return {
    id: 'test', start: [3000, 5000], goal: [5000, 5000], dur, t0: T0, fan_side: 'blue', players, towers: [], events: [],
    fan_path: [], oracle_path: null, stats: {},
  } as unknown as LevelData;
}
const enemy = (name: string, x: number, y: number): PlayerData => ({ name, team: 'enemy', fan: false, samples: [[0, x, y]], alive: [] });
function play(L: LevelData, dx: number, dy: number) {
  const r = new Run(L, room());
  while (!r.outcome) r.step(dx, dy);
  return r;
}
const route = (pts: [number, number][], arrival: number): Route => ({ pts, arrival });
// words left once the names and the game clocks are taken out
function words(s: string, names: string[]) {
  let rest = s.replace(/\d+:\d\d/g, ' ');
  for (const n of names) rest = rest.split(`${n}'s`).join(' ').split(n).join(' ');
  return rest.split(/\s+/).filter(w => /[a-z]/i.test(w)).length;
}

describe('lesson after a catch', () => {
  // walking east along y = 5000, Quid's sight (1,150 units from 4200, 6000) catches the light on frame 55
  const L = level([enemy('Quid', 4200, 6000)]);
  const r = play(L, 1, 0);

  it('names who saw the light, where and when, and which way the route went', () => {
    expect(r.outcome).toMatchObject({ kind: 'caught', by: 'Quid' });
    expect(clockAt(L, r.outcome!.t)).toBe('28:41');
    const pts = Array.from({ length: 200 }, () => [3600, 3800] as [number, number]);
    const s = lesson(r, route(pts, 6.5));
    expect(s).toBe("Quid's sight covered the west jungle at 28:41; the route went south of it.");
    expect(words(s, ['Quid'])).toBeLessThanOrEqual(12);
  });

  it('says when the route got there if it had arrived before the catch', () => {
    const s = lesson(r, route([[3000, 5000], [3000, 4990]], 0.5));
    expect(s).toBe("Quid's sight covered the west jungle at 28:41; the route got there by 28:40.");
  });

  // Task 21.5: "covered ... at 28:41; the route got there by 28:41" said the same time twice
  it('when the route arrived in the same second as the catch, says what the route did instead', () => {
    // a 1 s wait at the start (30 still frames), then on: the route waited first
    const waited: [number, number][] = [...Array.from({ length: 31 }, () => [3000, 5000] as [number, number]),
      ...Array.from({ length: 10 }, (_, k) => [3000, 4990 - 10 * k] as [number, number])];
    const s = lesson(r, route(waited, 1.2));
    expect(s).toBe("Quid's sight covered the west jungle at 28:41; the route waited 1.0 s at 28:40 first.");
    expect(words(s, ['Quid'])).toBeLessThanOrEqual(12);
    // no wait of 0.5 s or more: how far the route kept from the sight that caught you (412 units at the start)
    expect(lesson(r, route([[3000, 5000], [3000, 4990]], 1.2))).toBe("Quid's sight covered the west jungle at 28:41; the route kept 410 units from it.");
    for (const pts of [waited, [[3000, 5000], [3000, 4990]] as [number, number][]]) {
      const clocks = lesson(r, route(pts, 1.2)).match(/\d+:\d\d/g)!;
      expect(new Set(clocks).size, 'no clock said twice').toBe(clocks.length);
    }
  });

  it('stops after the place when the level has no route', () => {
    expect(lesson(r, null)).toBe("Quid's sight covered the west jungle at 28:41.");
  });
});

describe('lesson after a win or the clock running out', () => {
  it('a win gives the closest call on the way: how far, whose sight, when', () => {
    // the light passes 1,400 units below Busio: 250 units outside his sight, at x = 4000 (frame 87, 2.9 s)
    const r = play(level([enemy('Busio', 4000, 6400)]), 1, 0);
    expect(r.outcome!.kind).toBe('reached');
    const s = lesson(r, null);
    expect(s).toBe("Closest call: 250 units from Busio's sight at 28:42.");
    expect(words(s, ['Busio'])).toBeLessThanOrEqual(12);
  });

  it("time's up: how close the route kept to the nearest sight", () => {
    const r = play(level([enemy('Busio', 3000, 6400)], 0.1), 0, 0);
    expect(r.outcome!.kind).toBe('time');
    expect(lesson(r, route([[3000, 5000], [3000, 5000]], 4))).toBe("The route kept 250 units from Busio's sight at 28:40.");
  });

  it('is empty while the level still runs, and when no enemy is ever there', () => {
    expect(lesson(new Run(level([]), room()), null)).toBe('');
    expect(lesson(play(level([]), 1, 0), null)).toBe('');
  });
});

describe('plain words for the map', () => {
  it('names the area with an article, and bases from the fan side', () => {
    expect(place(7000, 8000)).toBe('the river');
    expect(place(3000, 3000, 'blue')).toBe('your base');
    expect(place(MAPN - 1000, MAPN - 1000, 'blue')).toBe('their base');
    expect(place(1000, 1000)).toBe('a base');
    expect(place(4500, 4500)).toBe('the mid lane');
    expect(place(1000, 9000)).toBe('the top lane');
    expect(place(9000, 1000)).toBe('the bot lane');
    expect(place(3632, 5000)).toBe('the west jungle');
    expect(place(11000, 9500)).toBe('the east jungle');
  });

  it('turns an offset into one of 8 compass words (map y is north)', () => {
    expect(compass(1, 0)).toBe('east');
    expect(compass(0, 1)).toBe('north');
    expect(compass(-1, -1)).toBe('south-west');
    expect(compass(-600, -2200)).toBe('south');
  });
});
