"""Turns pipeline outputs into the game's data folder: map art from footprints, walk mask, chosen levels, index.json.
Light numpy/PIL work; run it on drun with the out/ folder."""
import json, glob, os, sys, shutil
import numpy as np
from PIL import Image, ImageFilter

OUT = 'out'; WEB = sys.argv[1] if len(sys.argv) > 1 else '../web/public/data'
os.makedirs(WEB + '/levels', exist_ok=True)

# ---- map art: where pros walked, 1,741 games ----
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
Image.fromarray(rgb.astype(np.uint8), 'RGB').save(WEB + '/map.png', optimize=True)

# ---- walk mask ----
w = np.load(OUT + '/walk100.npy').astype(np.uint8)            # [ix, iy]
open(WEB + '/walk.bin', 'wb').write(w.tobytes())

# ---- levels ----
num = json.load(open(OUT + '/levels_numbers.json'))
chosen = []
for L in num['levels']:
    st = L['stats']
    if not st['oracle']['exact_start']:
        continue
    r = st['casual']['rate']
    tier = 1 if 0.55 <= r <= 0.9 else 2 if 0.30 <= r < 0.55 else 3 if 0.08 <= r < 0.30 else 0
    if tier:
        chosen.append(dict(id=L['id'], tier=tier, title='%s G%d %s' % (L['teams'], L['game'], L['clock_start']), casual=r, kind=L['kind'], series=L['series']))
def ship(lid):
    """Copy one level into the game, dropping repeated event lines (GRID can report one objective twice)."""
    L = json.load(open(OUT + '/levels/%s.json' % lid))
    seen, ev = set(), []
    for e in L['events']:
        k = (e['t'], e['text'])
        if k not in seen:
            seen.add(k); ev.append(e)
    L['events'] = ev
    json.dump(L, open(WEB + '/levels/%s.json' % lid, 'w'), separators=(',', ':'))

for c in chosen:
    ship(c['id'])
# the opening level is the real moment the film is about: 100 Thieves vs Cloud9 Kia, game 5, Blaber at 26:04
# (FEATURED=<level id> overrides; else the hardest-but-fair level of that game 5)
feat = [L for L in num['levels'] if L['series'] == '2825047' and L['game'] == 5 and L['stats']['oracle']['exact_start']
        and 0.12 <= L['stats']['casual']['rate'] <= 0.4 and L['stats']['random']['rate'] < 0.1]
feat.sort(key=lambda L: abs(L['stats']['casual']['rate'] - 0.25))
featured = os.environ.get('FEATURED') or (feat[0]['id'] if feat else None)
if featured:
    ship(featured)
    chosen = [c for c in chosen if c['id'] != featured]
att = featured or (chosen[0]['id'] if chosen else None)
json.dump(dict(levels=chosen, featured=featured, attract=att), open(WEB + '/index.json', 'w'), indent=1)
print('levels', len(chosen), {t: sum(1 for c in chosen if c['tier'] == t) for t in (1, 2, 3)})
