// The one line the result screen teaches with: what caught the light and where the route went instead, or the
// closest call. Checked on a small hand-made level (a room of floor, a game clock that starts at 28:40).
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { Run, Walk, LevelData, PlayerData, EventData, Outcome, NWC, MAPN, FPS, RC, RT, NEAR } from '../web/src/engine';
import { Route, replayRoute } from '../web/src/route';
import { lesson, lessonIn, countWords, reallyLine, place, compass, clockAt, whoLine, taskLine, madeItLine, waitLine, nearestFrame, callsPhrase, WHO_WORDS, PASS_NEAR } from '../web/src/lesson';
import { playLevel, random } from '../scripts/bots';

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
// one enemy tower whose sight edge the walk east along y = 5000 passes off units outside, closest at x = 4000
function towerPast(off: number): LevelData {
  const L = level([]);
  L.towers = [{ x: 4000, y: 5000 + RT + off, team: 'enemy', falls: null }];
  return L;
}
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

  // Task 26.3: "the route went east of it" while the green route ran through the X
  it('says when the route passed the spot when it came within PASS_NEAR units of the catch point', () => {
    // the catch point is (3632.5, 5000); the route stands 100 units below it from the start
    const s = lesson(r, route(Array.from({ length: 60 }, () => [3640, 4900] as [number, number]), 2));
    expect(s).toBe("The route passed this spot at 28:40, 2 s before Quid's sight reached it.");
    expect(words(s, ['Quid'])).toBeLessThanOrEqual(12);
  });
});

// Task 43.5: level 3 opened with Quid on the goal ring and the card did not say why it was still winnable
describe('the intro line for a goal under a sight at the start', () => {
  const still = (n: number) => Array.from({ length: n }, () => [3000, 5000] as [number, number]);
  const walks = Array.from({ length: 60 }, (_, k) => [3000 + 35 * k, 5000] as [number, number]);
  const waits = route([...still(90), ...walks], 5);
  const moves = route(walks, 2);
  const onGoal = level([enemy('Quid', 5200, 5400)]);

  it('says who sees the goal and to wait, when the route waits', () => {
    expect(waitLine(onGoal, waits, false)).toBe('Quid sees the goal now. He moves off in a few seconds. Wait for the gold arrow.');
    expect(waitLine(onGoal, waits, true)).toBe('Quid sees the goal now. He moves off in a few seconds. Wait for the ghost.');
  });
  it('says nothing when the route does not wait, there is no route, or no sight covers the goal', () => {
    expect(waitLine(onGoal, moves, false)).toBe('');
    expect(waitLine(onGoal, null, false)).toBe('');
    expect(waitLine(level([enemy('Quid', 5000, 7000)]), waits, false)).toBe('');
  });
  it('a route that only stands at its end does not count as waiting', () => {
    expect(waitLine(onGoal, route([...walks, ...walks.slice(-1)], 2), false)).toBe('');
  });
  it('a dead enemy over the goal does not count', () => {
    const dead: PlayerData = { ...enemy('Quid', 5200, 5400), alive: [[0, false]] };
    expect(waitLine(level([dead]), waits, false)).toBe('');
  });
});

describe('lesson after a win or the clock running out', () => {
  it('a win gives the closest call on the way: how far, whose sight, when', () => {
    // the light passes 40 units outside a tower's sight, at x = 4000 (frame 87, 2.9 s)
    const r = play(towerPast(40), 1, 0);
    expect(r.outcome!.kind).toBe('reached');
    const s = lesson(r, null);
    expect(s).toBe('Closest call: 40 units from tower sight at 28:42.');
    expect(words(s, [])).toBeLessThanOrEqual(12);
  });

  // Task 59.7: "One result card says 'Closest call: 160 units.' and also '+1296 POINTS · no close calls within 60
  // units'." A pass far outside every sight was no close call: the lesson names none.
  it('a win far from every sight names no closest call', () => {
    // the light passes 1,400 units below Busio: 250 units outside his sight
    const r = play(level([enemy('Busio', 4000, 6400)]), 1, 0);
    expect(r.outcome!.kind).toBe('reached');
    expect(lesson(r, null)).toBe('');
    expect(callsPhrase(r, null)).toBe('no close calls');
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

// Task 46.4: "The level 1 win screen says 'Closest call: 70 units from CoreJJ's sight.' and below it '+1298 POINTS · no
// close calls'." The points line's close calls must agree with the closest call the lesson names.
describe('the close calls agree with the closest call', () => {
  // walking east along y = 5000, past an enemy (or a tower) off units outside its sight edge, closest at x = 4000
  const past = (off: number) => play(level([enemy('CoreJJ', 4000, 5000 + RC + off)]), 1, 0);
  const shown = (s: string) => { const m = s.match(/^Closest call: (under 10|[\d,]+) units/); return m && (m[1] === 'under 10' ? 0 : Number(m[1].replace(',', ''))); };

  it('a pass over the close-call distance is none: no closest call, and the points line says no close calls', () => {
    const r = past(70);
    expect(r.outcome!.kind).toBe('reached');
    expect(r.nearMisses).toEqual([]);
    expect(lesson(r, null)).toBe('');
    expect(callsPhrase(r, null)).toBe('no close calls');
  });

  it('a counted pass is one close call, and the lesson names it', () => {
    const r = past(30);
    expect(r.nearMisses.map(n => n.name)).toEqual(['CoreJJ']);
    expect(shown(lesson(r, null))).toBeLessThanOrEqual(NEAR);
    expect(callsPhrase(r, null)).toBe('1 close call');
  });

  it('a tower sight passed within the distance is a close call too, though not one that scores', () => {
    const r = play(towerPast(40), 1, 0);
    expect(r.outcome!.kind).toBe('reached');
    expect(r.nearMisses).toEqual([]);
    expect(lesson(r, null)).toBe('Closest call: 40 units from tower sight at 28:42.');
    expect(callsPhrase(r, null)).toBe('1 close call');
  });

  // Task 59.7: one wording at any offset: the points line counts close calls and never says a distance; the closest
  // call is named exactly when the points line counts one, and then it reads within NEAR
  it('names a closest call only beside counted close calls, at any offset', () => {
    for (let off = 0; off <= 300; off += 5) {
      const r = past(off), at = `${off} units off`;
      expect(r.outcome!.kind, at).toBe('reached');
      const s = lesson(r, null), units = shown(s), calls = callsPhrase(r, null);
      expect(calls, at).toMatch(/^(\d+ close calls?|no close calls)$/);
      if (calls === 'no close calls') expect(s, at).toBe('');
      else expect([units !== null && units <= NEAR, calls], at).toEqual([true, `${Math.max(1, r.nearMisses.length)} close call`]);
    }
  });

  it('says nothing about a closest call when no enemy is ever there', () => {
    const r = play(level([]), 1, 0);
    expect(callsPhrase(r, null)).toBe('no close calls');
    expect(lesson(r, null)).toBe('');
  });
});

// Task 24: "A non-fan won't know who Loki is or why 29:29 matters."
describe("who the featured level's player is", () => {
  const count = (s: string) => s.split(/\s+/).length;
  const at = (fan: string, team: string, events: EventData[]) => ({ ...level([]), fan, fan_team: team, events }) as LevelData;
  const death = (text: string): EventData => ({ t: 58, clock: '29:29', kind: 'death', text });

  it('says his team and how many caught him (the task line beside it says when)', () => {
    const s = whoLine(at('Loki', 'Cloud9 Kia', [death('Blaber caught by Quid'), death('Loki caught by Quid, River, FBI, Eyla')]));
    expect(s).toBe('Loki played for Cloud9 Kia; four enemies caught him.');
    expect(count(s)).toBeLessThanOrEqual(WHO_WORDS);
  });
  it('names a lone catcher', () => {
    expect(whoLine(at('Zven', 'Cloud9 Kia', [death('Zven caught by Eyla')]))).toBe('Zven played for Cloud9 Kia; Eyla caught him.');
  });
  it('says only his team when he was not caught', () => {
    expect(whoLine(at('Blaber', 'Cloud9 Kia', []))).toBe('Blaber played for Cloud9 Kia.');
  });
  it('drops the team before going over the word limit', () => {
    const s = whoLine(at('Loki', 'The Very Long Named Esports Club', [death('Loki caught by Quid, River, FBI, Eyla')]));
    expect(s).toBe('Four enemies caught Loki.');
  });
  const ix = 'web/public/data/index.json';
  it.skipIf(!existsSync(ix))('on the shipped featured level: one line of at most 12 words, with his name', () => {
    const { featured } = JSON.parse(readFileSync(ix, 'utf8'));
    const L = JSON.parse(readFileSync(`web/public/data/levels/${featured}.json`, 'utf8')) as LevelData;
    const s = whoLine(L);
    expect(s).toContain(L.fan);
    expect(count(s)).toBeLessThanOrEqual(WHO_WORDS);
  });
});

// Task 28.6: a catch level is told as a rescue, on the intro and on a win; nothing says "Loki didn't"
describe('a catch level is a rescue', () => {
  const at = (events: EventData[]) => ({ ...level([]), fan: 'Loki', clock_start: '28:31', events }) as LevelData;
  const caught = at([{ t: 58, clock: '29:29', kind: 'death', text: 'Loki caught by Quid, River, FBI, Eyla' }]);

  it('the intro asks the fan to get him out, the win says it was done', () => {
    expect(taskLine(caught, 'SOUTH PIT')).toBe('Loki was caught at 29:29. Get him out: reach the south pit unseen.');
    expect(madeItLine(caught)).toBe('You got Loki out.');
  });
  it('a level whose player was never caught keeps the plain task and verdict', () => {
    expect(taskLine(at([]), 'NORTH PIT')).toBe('Start where Loki stood at 28:31. Reach the north pit unseen.');
    expect(madeItLine(at([]))).toBe('YOU MADE IT');
  });
  it.skipIf(!existsSync('web/public/data/index.json'))('on every shipped level, by the caught player\'s name', () => {
    const index = JSON.parse(readFileSync('web/public/data/index.json', 'utf8'));
    const ids: string[] = [...index.levels.map((l: { id: string }) => l.id), ...(index.featured ? [index.featured] : [])];
    for (const id of ids) {
      const L = JSON.parse(readFileSync(`web/public/data/levels/${id}.json`, 'utf8')) as LevelData;
      const death = L.events.find(e => e.kind === 'death' && e.text.startsWith(`${L.fan} caught by `));
      const lines = [taskLine(L, 'SOUTH PIT'), madeItLine(L), whoLine(L)];
      for (const s of lines) expect(s, id).not.toMatch(/didn't/);
      if (!death) continue;
      expect(lines[0], id).toBe(`${L.fan} was caught at ${death.clock}. Get him out: reach the south pit unseen.`);
      expect(lines[1], id).toBe(`You got ${L.fan} out.`);
    }
  });
});

// Task 27.1: the result panel holds at most 25 words; the lesson gives way first, keeping its place word
describe('the lesson in a word budget', () => {
  const r = () => play(towerPast(40), 1, 0);
  it('counts words as a reader does', () => {
    expect(countWords("+420 POINTS · no close calls")).toBe(5);
    expect(countWords('Really: Loki caught at 29:29')).toBe(5);
  });
  it('is the full lesson when it fits, a shorter form when not, nothing when none fits', () => {
    expect(lessonIn(r(), null, 25)).toBe(lesson(r(), null));
    expect(lessonIn(r(), null, 7)).toBe('Closest call: 40 units from tower sight.');
    expect(lessonIn(r(), null, 6)).toBe('Closest call: 40 units.');
    expect(lessonIn(r(), null, 4)).toBe('Closest call: 40 units.');
    expect(lessonIn(r(), null, 3)).toBe('');
  });
  it('a caught run keeps the side the route went', () => {
    const caught = play(level([enemy('Quid', 4200, 5000)]), 1, 0);
    expect(caught.outcome!.kind).toBe('caught');
    // the catch point is about (3057, 5000); the route keeps over PASS_NEAR units from it, so it says a side, not when
    const side = route([[3000, 4600], [3000, 4000], [3000, 3000], ...Array.from({ length: 200 }, (): [number, number] => [5000, 3000])], 7);
    const full = lesson(caught, side), short = lessonIn(caught, side, 4);
    const word = full.match(/the route went ([a-z-]+) of it/)?.[1];
    expect(word, full).toBeDefined();
    expect(short).toBe(`The route went ${word}.`);
  });
  it('says what really happened in one line', () => {
    const at = (events: EventData[]) => ({ ...level([]), fan: 'Loki', winner: 'Team Liquid', game_end: '31:02', events }) as LevelData;
    expect(reallyLine(at([{ t: 58, clock: '29:29', kind: 'death', text: 'Loki caught by Quid, River' }]))).toBe('Really: Loki caught at 29:29');
    expect(reallyLine(at([]))).toBe('Really: Team Liquid won at 31:02');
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

// Task 26.3: on every shipped level, catches taken from the casual bot's lost runs; the lesson's place word must agree
// with the side of the catch point (the gold X) the green route was on at the catch, as the result screen draws them
const WORD_ANGLE: Record<string, number> = {
  east: 0, 'north-east': 45, north: 90, 'north-west': 135, west: 180, 'south-west': -135, south: -90, 'south-east': -45,
};
const DATA = 'web/public/data';
const hasData = existsSync(`${DATA}/index.json`) && existsSync(`${DATA}/walk.bin`);
const SEEDS = 6;

describe('the lesson agrees with the map on every shipped level', () => {
  it.skipIf(!hasData)("every place word matches the route's side of the catch point", () => {
    const index = JSON.parse(readFileSync(`${DATA}/index.json`, 'utf8'));
    const walk = new Walk(new Uint8Array(readFileSync(`${DATA}/walk.bin`)));
    const ids: string[] = [...index.levels.map((l: { id: string }) => l.id), ...(index.featured ? [index.featured] : [])];
    let checked = 0;
    for (const id of ids) {
      const L: LevelData = JSON.parse(readFileSync(`${DATA}/levels/${id}.json`, 'utf8'));
      const route = replayRoute(L, walk);
      for (let seed = 1; seed <= SEEDS; seed++) {
        const r = playLevel(L, walk, 'casual', random(seed));
        if (r.outcome!.kind !== 'caught') continue;
        checkLesson(`${id} seed ${seed}`, r, r.outcome as Extract<Outcome, { kind: 'caught' }>, route);
        checked++;
      }
    }
    expect(checked, 'lost runs checked').toBeGreaterThan(0);
  });
});

function checkLesson(at: string, r: Run, o: Extract<Outcome, { kind: 'caught' }>, route: Route | null) {
  const s = lesson(r, route);
  if (!route) { expect(s, `${at}: no route, no route words`).not.toMatch(/route/); return; }
  const near = nearestFrame(route.pts, o.x, o.y);
  if (near.d <= PASS_NEAR) {
    expect(s, `${at}: the route passed the X`).toMatch(/^The route passed this spot at \d+:\d\d, /);
    return;
  }
  const word = s.match(/the route went ([a-z-]+) of it/)?.[1];
  const f = Math.round(o.t * FPS);
  if (f >= route.pts.length) { expect(word, `${at}: the route had arrived`).toBeUndefined(); return; }
  expect(word, `${at}: ${s}`).toBeDefined();
  const [x, y] = route.pts[f];
  const side = Math.atan2(y - o.y, x - o.x) * 180 / Math.PI;
  const off = Math.abs(((side - WORD_ANGLE[word!]) % 360 + 540) % 360 - 180);
  expect(off, `${at}: "${word}" for a route at ${Math.round(side)} degrees from the X`).toBeLessThanOrEqual(22.5 + 1e-9);
}
