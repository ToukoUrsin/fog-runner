"""Turns pipeline outputs into the game's data folder: map art from footprints, walk mask, chosen levels, index.json.
Light numpy/PIL work; run it with the out/ folder.
usage: cd pipeline && python3 publish.py [DATA]            (DATA = ../web/public/data by default)
       cd pipeline && python3 publish.py --index [DATA]    (only refresh the index's daily fields from DATA's level files,
                                                            and arrow_rate and ghost_rate from out/arrow_rates.json and
                                                            out/ghost_rates.json: node scripts/arrow.mjs)"""
import json, math, os, sys
import numpy as np
import lib

OUT = 'out'
# the opening level is the real moment the film is about: 100 Thieves vs Cloud9 Kia, game 5, Blaber at 26:04
FEATURED_SERIES, FEATURED_GAME = '2825047', 5

def write_map(web):
    """Map art: where pros walked, 1,741 games."""
    from PIL import Image, ImageFilter
    f = np.load(OUT + '/foot25.npy').astype(np.float64)          # [ix, iy]
    img = np.log1p(f).T[::-1]                                     # rows = y from the top
    img = img / np.percentile(img[img > 0], 99.5)
    img = np.clip(img, 0, 1)
    im = Image.fromarray((img * 255).astype(np.uint8), 'L').resize((1500, 1500), Image.BICUBIC)
    soft = np.asarray(im.filter(ImageFilter.GaussianBlur(3)), np.float64) / 255
    wide = np.asarray(im.filter(ImageFilter.GaussianBlur(14)), np.float64) / 255
    v = np.clip(0.75 * soft + 0.55 * wide, 0, 1)
    # dark on purpose: the players, the red sight and the gold light must be the brightest things on screen
    stops = [(0.0, (3, 5, 10)), (0.15, (6, 16, 26)), (0.4, (9, 40, 54)), (0.65, (16, 78, 96)), (0.85, (30, 120, 140)), (1.0, (70, 170, 190))]
    rgb = np.zeros(v.shape + (3,))
    for (a, ca), (b, cb) in zip(stops, stops[1:]):
        m = (v >= a) & (v <= b)
        t = ((v - a) / (b - a))[m][:, None]
        rgb[m] = np.array(ca) * (1 - t) + np.array(cb) * t
    im = Image.fromarray(rgb.astype(np.uint8), 'RGB')
    # the game loads the WebP (about 88 KB against 1.1 MB, mean error under 1 of 255); the PNG is its fallback
    im.save(web + '/map.webp', quality=90, method=6)
    im.save(web + '/map.png', optimize=True)

def write_walk(web):
    w = np.load(OUT + '/walk100.npy').astype(np.uint8)            # [ix, iy]
    open(web + '/walk.bin', 'wb').write(w.tobytes())

def tier_of(rate):
    """1 easy, 2 medium, 3 hard by the casual bot's win rate; 0 = too easy or too hard to ship."""
    return 1 if 0.55 <= rate <= 0.9 else 2 if 0.30 <= rate < 0.55 else 3 if 0.08 <= rate < 0.30 else 0

def exact_start(L):
    """The oracle won from exactly where the pro stood, so the shipped winning path is real."""
    return bool(L['stats']['oracle']['exact_start'])

# a real chase (Task 23): two held arrows rarely clear it, and the casual bot's wins pass close to a pro's sight
HOLD_MAX, CLOSE_MAX = 0.10, 300

def real_chase(s):
    """s: a level's stats, with hold and close_median as rebot.py writes them."""
    close = (s.get('casual') or {}).get('close_median')
    return held_rarely(s) and close is not None and close <= CLOSE_MAX

def held_rarely(s):
    return s.get('hold') is not None and s['hold']['rate'] <= HOLD_MAX

# no catch before the fan can act (Task 24): few casual runs are caught in their first 3 s (lib.EARLY_S), and standing
# still on the start for 2 s keeps this far from every sight edge (lib.start_margin)
EARLY_MAX, START_MIN = 0.05, 150

def calm_start(s):
    """s: a level's stats, with casual.early and start_margin as rebot.py writes them."""
    early, margin = (s.get('casual') or {}).get('early'), s.get('start_margin')
    return early is not None and early <= EARLY_MAX and margin is not None and margin >= START_MIN

# the daily pick opens each day on an opener (web/src/daily.ts isOpener, Task 24: a rookie level, so casual >= 0.55 >=
# OPENER_CASUAL, a proven route within the arrival limit, within OPENER_GAP of a sight edge in its first 8 s, and the
# casual bot's wins within OPENER_CLOSE of one), and needs OPENERS_MIN of them to vary from day to day. The arrival
# limit is OPENER_ARRIVAL_S, relaxed a second at a time up to OPENER_ARRIVAL_MAX_S while fewer pass; never the near miss.
OPENER_ARRIVAL_S, OPENER_ARRIVAL_MAX_S, OPENER_CASUAL, OPENER_GAP, OPENER_CLOSE, OPENERS_MIN = 20, 24, 0.5, 400, 350, 6

def is_opener(c, arrival=OPENER_ARRIVAL_S):
    """c: an index entry as entry_of makes it."""
    return (c['tier'] == 1 and c['casual'] >= OPENER_CASUAL and c['arrival'] <= arrival
            and within(c['route_min_gap_8s'], OPENER_GAP) and within(c['close_median'], OPENER_CLOSE))

def within(v, limit):
    return v is not None and v <= limit

def opener_arrival(entries):
    """The openers' arrival limit for these index entries (daily.ts openerArrival is the twin)."""
    a = OPENER_ARRIVAL_S
    while a < OPENER_ARRIVAL_MAX_S and sum(1 for c in entries if is_opener(c, a)) < OPENERS_MIN:
        a += 1
    return a

def entry_of(L):
    return dict(id=L['id'], tier=tier_of(L['stats']['casual']['rate']), title='%s G%d %s' % (L['teams'], L['game'], L['clock_start']),
                kind=L['kind'], series=L['series'], **daily_fields(L))

def choose_levels(levels):
    """The real chases with a tier and a calm start, then openers_by_hold."""
    tiered = [L for L in levels if exact_start(L) and L['stats'].get('casual') and tier_of(L['stats']['casual']['rate'])
              and (L['stats'].get('oracle') or {}).get('arrival_s') is not None and calm_start(L['stats'])]
    chosen = [entry_of(L) for L in tiered if real_chase(L['stats'])]
    spare = [entry_of(L) for L in tiered if not real_chase(L['stats']) and held_rarely(L['stats'])]
    return chosen + openers_by_hold(spare, chosen, opener_arrival(chosen + spare))

def openers_by_hold(spare, chosen, arrival):
    """While fewer than OPENERS_MIN of chosen are openers: the openers in spare (two held arrows rarely clear them, but
    they miss the chase gate), the nearest near miss first, up to OPENERS_MIN in all. Their near miss is their tension."""
    need = OPENERS_MIN - sum(1 for c in chosen if is_opener(c, arrival))
    if need <= 0:
        return []
    found = [c for c in spare if is_opener(c, arrival)]
    return sorted(found, key=lambda c: (c['route_min_gap_8s'], c['id']))[:need]

def daily_fields(L):
    """What the game's daily pick (web/src/daily.ts) reads to open each day on a quick level."""
    return dict(casual=L['stats']['casual']['rate'], arrival=round(L['stats']['oracle']['arrival_s'], 3),
                route_min_gap_8s=route_min_gap(L), close_median=L['stats']['casual']['close_median'],
                start_gap_5s=start_gap(L), start_gap_6s=start_gap(L, 6.0), end_sights_5s=end_sights(L))

def route_min_gap(L, secs=8.0):
    """The smallest gap, in map units, between the proven route (oracle_path replayed) and any enemy's or standing enemy
    tower's sight edge in the route's first secs seconds; None without a route."""
    if not L.get('oracle_path'):
        return None
    return path_gap(L, lib.replay(L['start'], L['oracle_path'])[:int(round(secs * lib.FPS)) + 1])

def start_gap(L, secs=5.0):
    """The smallest gap, in map units, between the start point, standing still, and any enemy's or standing enemy
    tower's sight edge in the first secs seconds (Task 28: level 1 of a session needs at least 400 over 5 s, web/src/daily.ts
    START_GAP_MIN; Task 56.7: and 300 over 6 s, START_CLEAR_MIN); None with nothing to see it, or for a summary without
    its start (refresh_index fills it in from the level file). web/src/engine.ts startGap is the twin."""
    if L.get('start') is None:
        return None
    return path_gap(L, np.tile(np.array(L['start'], float), (int(round(secs * lib.FPS)) + 1, 1)))

def end_sights(L, secs=5.0, near=800):
    """How many enemy sights (each living enemy, each standing enemy tower) come within near map units of the proven
    route (oracle_path replayed) in its last secs seconds, edge to point (Task 65.1: level 1 has no more than 2 within
    800, web/src/daily.ts END_SIGHTS_MAX); None without a route."""
    if not L.get('oracle_path'):
        return None
    P = lib.replay(L['start'], L['oracle_path'])
    last = slice(max(0, len(P) - int(round(secs * lib.FPS)) - 1), len(P))
    return sum(1 for g in sight_gaps(L, P[last], (np.arange(len(P)) / lib.FPS)[last]) if g <= near)

def path_gap(L, P):
    """The smallest gap between P (one point per engine frame from the level's start) and any living enemy's or
    standing enemy tower's sight edge, rounded map units; None with nothing to see it."""
    g = min(sight_gaps(L, P, np.arange(len(P)) / lib.FPS), default=np.inf)
    return None if math.isinf(g) else round(float(g))

def sight_gaps(L, P, t):
    """Per enemy player and enemy tower, the smallest gap between P (one point at each time in t, seconds from the
    level's start) and its sight edge while it lives or stands; inf for one that never does then."""
    gaps = []
    for p in L['players']:
        tr = lib.track(p['samples']) if p['team'] == 'enemy' else None
        if tr is None:
            continue
        E = np.stack([np.interp(t, tr[0], tr[1]), np.interp(t, tr[0], tr[2])], 1)
        d = np.linalg.norm(P - E, axis=1) - lib.RC
        gaps.append(d[alive_at(p['alive'], t)].min(initial=np.inf))
    for w in L['towers']:
        if w['team'] == 'enemy':
            d = np.hypot(P[:, 0] - w['x'], P[:, 1] - w['y']) - lib.RT
            gaps.append(d[t < w['falls']].min(initial=np.inf) if w['falls'] is not None else d.min())
    return gaps

def alive_at(changes, t):
    """Alive at each time in t from [(time, alive)] changes (alive before the first)."""
    out = np.ones(len(t), bool)
    for (s, v) in changes:
        out[t >= s] = bool(v)
    return out

# Task 42.2: scripts/arrow.mjs's output, the share of jittered starts the arrow follower gets out from, by level id
# (null: no route or no start); since Task 54 only web/src/daily.ts's fallback for level 1 reads it
ARROW_RATES = OUT + '/arrow_rates.json'
# Task 51.3: the same for the ghost follower without the rewind (ghost_rate); Task 54: level 1 is drawn from the levels
# at daily.ts GHOST_RATE_MIN with a quiet start (daily.ts ghostPool)
GHOST_RATES = OUT + '/ghost_rates.json'

def arrow_rates():
    """arrow.mjs's rates by level id; {} before it has run."""
    return json.load(open(ARROW_RATES)) if os.path.exists(ARROW_RATES) else {}

def ghost_rates():
    """arrow.mjs's ghost follower rates by level id; {} before it has run."""
    return json.load(open(GHOST_RATES)) if os.path.exists(GHOST_RATES) else {}

def refresh_index(web):
    """Rewrite DATA/index.json in place with each shipped level's daily fields from its level file (the bots' current
    rates, as rebot.py left them) and its arrow_rate and ghost_rate when arrow.mjs measured them; ids, tiers, order
    and the featured level stay as they are."""
    path = web + '/index.json'
    index = json.load(open(path))
    rates, ghosts = arrow_rates(), ghost_rates()
    for c in index['levels']:
        c.update(daily_fields(json.load(open(web + '/levels/%s.json' % c['id']))))
        if c['id'] in rates:
            c['arrow_rate'] = rates[c['id']]
        if c['id'] in ghosts:
            c['ghost_rate'] = ghosts[c['id']]
    json.dump(index, open(path, 'w'), indent=1)
    print('index', len(index['levels']), 'levels refreshed')

def featured_pick(levels, override=None):
    """override (FEATURED=<level id>) wins if its oracle started exactly at the pro; else the hardest-but-fair level of that game 5."""
    if override:
        if not any(L['id'] == override and exact_start(L) for L in levels):
            raise ValueError('FEATURED=%s is not a level with an exact-start oracle win' % override)
        return override
    feat = [L for L in levels if L['series'] == FEATURED_SERIES and L['game'] == FEATURED_GAME and exact_start(L)
            and 0.12 <= L['stats']['casual']['rate'] <= 0.4 and L['stats']['random']['rate'] < 0.1]
    feat.sort(key=lambda L: abs(L['stats']['casual']['rate'] - 0.25))
    return feat[0]['id'] if feat else None

def build_index(chosen, featured):
    levels = [c for c in chosen if c['id'] != featured] if featured else chosen
    return dict(levels=levels, featured=featured, attract=featured or (levels[0]['id'] if levels else None))

def ship(lid, web):
    """Copy one level into the game, dropping repeated event lines (GRID can report one objective twice)."""
    L = json.load(open(OUT + '/levels/%s.json' % lid))
    seen, ev = set(), []
    for e in L['events']:
        k = (e['t'], e['text'])
        if k not in seen:
            seen.add(k); ev.append(e)
    L['events'] = ev
    json.dump(L, open(web + '/levels/%s.json' % lid, 'w'), separators=(',', ':'))

def main(web):
    os.makedirs(web + '/levels', exist_ok=True)
    write_map(web)
    write_walk(web)
    num = json.load(open(OUT + '/levels_numbers.json'))
    chosen = choose_levels(num['levels'])
    for c in chosen:
        ship(c['id'], web)
    featured = featured_pick(num['levels'], os.environ.get('FEATURED'))
    if featured:
        ship(featured, web)
    index = build_index(chosen, featured)
    json.dump(index, open(web + '/index.json', 'w'), indent=1)
    print('levels', len(index['levels']), {t: sum(1 for c in index['levels'] if c['tier'] == t) for t in (1, 2, 3)})

# the featured level's casual rate after its goal and time limit are retuned (Task 23)
FEATURED_CASUAL = (0.25, 0.45)
TENSION = '../docs/tension.txt'

def featured_goals(L):
    """Points Loki's team could have reached: the level's own goal, each of its standing towers moved 600 units toward
    its base (as levels.goals_for places a home goal) and the base itself, 1500 units out of the fountain."""
    base = np.array(lib.FOUNT[L['fan_side']], float)
    out = [tuple(L['goal'])]
    for w in L['towers']:
        if w['team'] == 'ally' and w['falls'] is None:
            out.append(toward((w['x'], w['y']), base, 600))
    out.append(toward(base, np.array(L['start'], float), 1500))
    return [g for g in dict.fromkeys(out) if lib.walkable(np.array([g], float))[0]]

def toward(p, q, dist):
    p = np.array(p, float); v = np.array(q, float) - p
    return tuple(int(c) for c in (p + v / (np.linalg.norm(v) + 1e-9) * dist).round())

def with_goal(L, goal, dur):
    return dict(L, goal=[int(goal[0]), int(goal[1])], dur=dur)

def casual_of(T):
    from levels import pack
    from rebot import level_of
    return pack(lib.sim('greedy', level_of(T), 400, 21))

def featured_dur(L, goal, shortest=20):
    """The time limit (whole seconds, at most the level's own) at which the casual bot wins FEATURED_CASUAL of its runs
    to goal, found by halving (a shorter limit never helps the bot), or None."""
    def rate(d):
        c = casual_of(with_goal(L, goal, d))
        return c['rate'] if c else 0.0
    lo, hi = shortest, int(L['dur'])
    if rate(hi) < FEATURED_CASUAL[0]:
        return None
    while hi - lo > 1:
        mid = (lo + hi) // 2; r = rate(mid)
        if FEATURED_CASUAL[0] <= r <= FEATURED_CASUAL[1]:
            return mid
        lo, hi = (lo, mid) if r > FEATURED_CASUAL[1] else (mid, hi)
    return hi if FEATURED_CASUAL[0] <= rate(hi) <= FEATURED_CASUAL[1] else None

def try_featured(L, goal):
    """L with this goal, the time limit featured_dur picks, its proven route and all bot stats, or None if it is not
    the chase asked for. The hold player (minutes) runs last."""
    from levels import shipped_oracle, pack
    from rebot import level_of
    dur = featured_dur(L, goal)
    if dur is None:
        return None
    T = with_goal(L, goal, dur)
    lv = level_of(T)
    casual = casual_of(T)
    if casual['close_median'] is None or casual['close_median'] > CLOSE_MAX:
        return None
    margin = lib.start_margin(lv)
    if not calm_start(dict(casual=casual, start_margin=margin)):
        return None
    orc = shipped_oracle(lv)
    if not orc['winnable']:
        return None
    hold = lib.hold(lv)
    if hold['rate'] > HOLD_MAX:
        return None
    T['oracle_path'] = orc['path']
    T['stats'] = dict(L['stats'], casual=casual, hold=hold, start_margin=margin,
                      sharp=pack(lib.sim('greedy', lv, 200, 22, sigma=0, margin=400, react=0.0)),
                      random=pack(lib.sim('random', lv, 400, 23)),
                      oracle=dict(L['stats']['oracle'], exact_start=True, arrival_s=lib.path_arrival(T['start'], T['goal'], orc['path'])))
    return T

def retune_featured(L):
    """The featured level as Loki's moment with a real chase: same game, start and moment; the first goal (the level's
    own first) whose try_featured passes. None if none passes."""
    for goal in featured_goals(L):
        T = try_featured(L, goal)
        if T:
            return T
    return None

def chase(web):
    """Tasks 23 and 24: ships only the real chases with a calm start among DATA's level files and the candidates in
    out/levels when present (and openers_by_hold while the chases hold too few openers), keeps the three tiers by the
    casual rate, retunes the featured level, and writes the before/after numbers and the openers to docs/tension.txt.
    Run rebot.py first so every level file has stats.hold, casual.close_median, casual.early and start_margin."""
    from rebot import walk_of
    lib.set_walk(walk_of(web))
    index = json.load(open(web + '/index.json'))
    before = level_files(web)
    featured = index.get('featured')
    tuned = retune_featured(before[featured]) if featured else None
    if tuned:
        json.dump(tuned, open(web + '/levels/%s.json' % featured, 'w'), separators=(',', ':'))
    chosen = choose_levels([L for lid, L in before.items() if lid != featured])
    for c in chosen:
        if not os.path.exists(web + '/levels/%s.json' % c['id']):
            ship(c['id'], web)
    new = build_index(chosen, featured)
    json.dump(new, open(web + '/index.json', 'w'), indent=1)
    write_tension(index, new, before, {featured: tuned} if tuned else {}, opener_lines(chosen, before))
    print('levels', len(new['levels']), {t: sum(1 for c in new['levels'] if c['tier'] == t) for t in (1, 2, 3)},
          'featured', featured, 'retuned' if tuned else 'NOT retuned')

def level_files(web):
    """Every level file by id: DATA's, then the candidates in out/levels that DATA lacks."""
    out = {}
    for d in (web + '/levels', OUT + '/levels'):
        for f in sorted(os.listdir(d)) if os.path.isdir(d) else []:
            if f.endswith('.json') and f[:-5] not in out:
                out[f[:-5]] = json.load(open(os.path.join(d, f)))
    return out

def numbers_of(L):
    s = L['stats']; c = s.get('casual') or {}
    return '%5s %5s %5s %5s %5s' % ((s.get('hold') or {}).get('rate', '-'), c.get('rate', '-'), c.get('close_median', '-'),
                                    c.get('early', '-'), s.get('start_margin', '-'))

def opener_lines(chosen, before):
    """How many shipped levels the daily pick can open on, at which arrival limit, and which of them ship outside the
    chase gate."""
    arrival = opener_arrival(chosen)
    openers = [c['id'] for c in chosen if is_opener(c, arrival)]
    by_hold = [lid for lid in openers if not real_chase(before[lid]['stats'])]
    lines = ['openers (tier 1, casual >= %.2f, arrival <= %d s, route near miss <= %d units in the first 8 s, casual close_median'
             ' <= %d): %d shipped, %d through the chase gate'
             % (OPENER_CASUAL, arrival, OPENER_GAP, OPENER_CLOSE, len(openers), len(openers) - len(by_hold))]
    if arrival > OPENER_ARRIVAL_S:
        lines.append('arrival relaxed from %d s to %d s: fewer than %d openers at %d s' % (OPENER_ARRIVAL_S, arrival, OPENERS_MIN, arrival - 1))
    if len(openers) < OPENERS_MIN:
        lines.append('FEWER THAN %d OPENERS even at %d s; the near miss is never relaxed' % (OPENERS_MIN, arrival))
    if by_hold:
        lines.append('fewer than %d, so these ship as openers on hold <= %.2f alone (the near miss in the first 8 s is their tension):'
                     % (OPENERS_MIN, HOLD_MAX))
        lines += ['  %s' % lid for lid in by_hold]
    return lines

def write_tension(old, new, before, after, openers):
    """One line a level that was or is shipped: hold rate, casual rate, close_median, early and start margin before and
    after; then the featured level's retune and the opener_lines."""
    was = {l['id'] for l in old['levels']} | {old.get('featured')}
    now = {l['id'] for l in new['levels']} | {new.get('featured')}
    cols = ' hold casual close early start'
    lines = ['Tasks 23-24: hold rate, casual rate, casual close_median (units), share of casual runs caught in the first 3 s'
             ' (early) and start margin (units) of every level shipped before or after.',
             'ship: kept / dropped / added. Gate: hold <= %.2f, close_median <= %d, early <= %.2f and start margin >= %d;'
             ' featured casual %.2f-%.2f.' % ((HOLD_MAX, CLOSE_MAX, EARLY_MAX, START_MIN) + FEATURED_CASUAL), '',
             '%-40s %-7s %-29s   %-29s' % ('level', 'ship', cols, cols)]
    for lid in sorted((was | now) - {None}):
        L = before[lid]
        fate = 'kept' if lid in was and lid in now else 'dropped' if lid in was else 'added'
        tail = numbers_of(after.get(lid, L)) if lid in now else '    -     -     -     -     -'
        lines.append('%-40s %-7s %s   %s' % (lid, fate, numbers_of(L), tail))
    for lid, T in after.items():
        lines.append('featured %s: goal %s -> %s, time limit %s -> %s s' % (lid, before[lid]['goal'], T['goal'], before[lid]['dur'], T['dur']))
    lines.append('shipped before %d, after %d' % (len(was - {None}), len(now - {None})))
    lines += openers
    open(TENSION, 'w').write('\n'.join(lines) + '\n')

def cli():
    args = sys.argv[1:]
    web = next((a for a in args if not a.startswith('--')), '../web/public/data')
    if '--index' in args:
        refresh_index(web)
    elif '--chase' in args:
        chase(web)
    else:
        main(web)

if __name__ == '__main__':
    cli()
