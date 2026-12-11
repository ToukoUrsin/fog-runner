"""Turns pipeline outputs into the game's data folder: map art from footprints, walk mask, chosen levels, index.json.
Light numpy/PIL work; run it with the out/ folder.
usage: cd pipeline && python3 publish.py [DATA]            (DATA = ../web/public/data by default)
       cd pipeline && python3 publish.py --index [DATA]    (only refresh the index's daily fields from DATA's level files)"""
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
    Image.fromarray(rgb.astype(np.uint8), 'RGB').save(web + '/map.png', optimize=True)

def write_walk(web):
    w = np.load(OUT + '/walk100.npy').astype(np.uint8)            # [ix, iy]
    open(web + '/walk.bin', 'wb').write(w.tobytes())

def tier_of(rate):
    """1 easy, 2 medium, 3 hard by the casual bot's win rate; 0 = too easy or too hard to ship."""
    return 1 if 0.55 <= rate <= 0.9 else 2 if 0.30 <= rate < 0.55 else 3 if 0.08 <= rate < 0.30 else 0

def exact_start(L):
    """The oracle won from exactly where the pro stood, so the shipped winning path is real."""
    return bool(L['stats']['oracle']['exact_start'])

def choose_levels(levels):
    chosen = []
    for L in levels:
        if not exact_start(L):
            continue
        r = L['stats']['casual']['rate']
        tier = tier_of(r)
        if tier:
            chosen.append(dict(id=L['id'], tier=tier, title='%s G%d %s' % (L['teams'], L['game'], L['clock_start']),
                               kind=L['kind'], series=L['series'], **daily_fields(L)))
    return chosen

def daily_fields(L):
    """What the game's daily pick (web/src/daily.ts) reads to open each day on a quick level."""
    return dict(casual=L['stats']['casual']['rate'], arrival=round(L['stats']['oracle']['arrival_s'], 3),
                route_min_gap_8s=route_min_gap(L))

def route_min_gap(L, secs=8.0):
    """The smallest gap, in map units, between the proven route (oracle_path replayed) and any enemy's or standing enemy
    tower's sight edge in the route's first secs seconds; None without a route."""
    if not L.get('oracle_path'):
        return None
    P = lib.replay(L['start'], L['oracle_path'])[:int(round(secs * lib.FPS)) + 1]
    t = np.arange(len(P)) / lib.FPS
    gaps = [np.inf]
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
    g = min(gaps)
    return None if math.isinf(g) else round(float(g))

def alive_at(changes, t):
    """Alive at each time in t from [(time, alive)] changes (alive before the first)."""
    out = np.ones(len(t), bool)
    for (s, v) in changes:
        out[t >= s] = bool(v)
    return out

def refresh_index(web):
    """Rewrite DATA/index.json in place with each shipped level's daily fields from its level file (the bots' current
    rates, as rebot.py left them); ids, tiers, order and the featured level stay as they are."""
    path = web + '/index.json'
    index = json.load(open(path))
    for c in index['levels']:
        c.update(daily_fields(json.load(open(web + '/levels/%s.json' % c['id']))))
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

if __name__ == '__main__':
    args = sys.argv[1:]
    web = next((a for a in args if a != '--index'), '../web/public/data')
    if '--index' in args:
        refresh_index(web)
    else:
        main(web)
