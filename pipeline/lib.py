"""Shared level maths: interpolation with the snap rule, sight, bots and the oracle.
The browser engine (web/src/engine.ts) implements the same rules; tests check they agree."""
import math, glob, pickle, heapq
import numpy as np

SPEED = 345.0      # the light's speed, map units per second (a champion's base move speed)
RC = 1150.0        # sight radius of an enemy champion (approximation: the feed has no wards)
RT = 1100.0        # sight radius of an enemy tower
GOALR = 300.0      # reach radius of the goal
SNAP = 1100.0      # a jump faster than this (recall, flash, teleport) blinks instead of gliding
FPS = 30
MAPN = 15000.0
WC = 100.0         # walk-mask cell
NWC = int(MAPN // WC)
LOOK = 8           # steps of open floor compared on each side when a wall turns the light
AROUND = 35        # steps looked across, on each side, for a way past an obstacle (4 walk cells)
C45 = math.sqrt(0.5)

TOW = {'blue-turret-top-1': (981, 10441), 'blue-turret-top-2': (1512, 6699), 'blue-turret-top-3': (1169, 4287),
       'blue-turret-mid-1': (5846, 6396), 'blue-turret-mid-2': (5048, 4812), 'blue-turret-mid-3': (3651, 3696),
       'blue-turret-bot-1': (10504, 1029), 'blue-turret-bot-2': (6919, 1483), 'blue-turret-bot-3': (4281, 1253),
       'blue-turret-base-1': (1748, 2270), 'blue-turret-base-2': (2177, 1807),
       'red-turret-top-1': (4318, 13875), 'red-turret-top-2': (7943, 13411), 'red-turret-top-3': (10481, 13650),
       'red-turret-mid-1': (8955, 8510), 'red-turret-mid-2': (9767, 10113), 'red-turret-mid-3': (11134, 11207),
       'red-turret-bot-1': (13866, 4505), 'red-turret-bot-2': (13327, 8226), 'red-turret-bot-3': (13624, 10572),
       'red-turret-base-1': (12611, 13084), 'red-turret-base-2': (13052, 12612)}
FOUNT = {'blue': (400, 420), 'red': (14340, 14390)}
PITS = {'Baron pit': (5000, 10400), 'Dragon pit': (9866, 4414)}

WALK = np.zeros((NWC, NWC), bool)  # bool [NWC, NWC] indexed [ix, iy]; no floor until set_walk() (an array, not None, so it reads as one)
FIELDS = {}  # goal_field() of the current WALK, by goal

def set_walk(w):
    global WALK, FIELDS
    WALK = w
    FIELDS = {}

def walkable(p):
    i = np.clip((p[..., 0] // WC).astype(int), 0, NWC - 1)
    j = np.clip((p[..., 1] // WC).astype(int), 0, NWC - 1)
    inb = (p[..., 0] >= 0) & (p[..., 0] < MAPN) & (p[..., 1] >= 0) & (p[..., 1] < MAPN)
    return WALK[i, j] & inb

def ok(x, y):
    """walkable() for one point, computed the way web/src/engine.ts Walk.ok computes it."""
    if not (0 <= x < MAPN and 0 <= y < MAPN):
        return False
    return bool(WALK[min(NWC - 1, math.floor(x / WC)), min(NWC - 1, math.floor(y / WC))])

ORTHO, DIAG = 10, 14   # walking distance per walk cell straight and diagonally (whole numbers, as in engine.ts)
NEIGHBOURS = ((1, 0, ORTHO), (-1, 0, ORTHO), (0, 1, ORTHO), (0, -1, ORTHO), (1, 1, DIAG), (1, -1, DIAG), (-1, 1, DIAG), (-1, -1, DIAG))

def goal_field(goal):
    """The walking distance to the goal from every walk cell of WALK ([ix, iy]), as engine.ts goalField() builds it:
    8 neighbours, never across a wall's corner, from every open cell whose centre is inside the goal ring; inf where the
    goal cannot be walked to. Cached per goal until set_walk()."""
    key = (float(goal[0]), float(goal[1]))
    if key not in FIELDS:
        FIELDS[key] = walking_distance(key)
    return FIELDS[key]

def walking_distance(goal):
    d = np.full((NWC, NWC), np.inf)
    c = (np.arange(NWC) + 0.5) * WC
    dx, dy = np.meshgrid(c - goal[0], c - goal[1], indexing='ij')
    seeds = WALK.astype(bool) & (dx * dx + dy * dy < GOALR * GOALR)
    d[seeds] = 0
    heap = [(0, int(i), int(j)) for i, j in np.argwhere(seeds)]
    heapq.heapify(heap)
    while heap:
        k, i, j = heapq.heappop(heap)
        if d[i, j] != k:
            continue                                       # reached by a shorter way since it was queued
        for di, dj, w in NEIGHBOURS:
            if step_open(i, j, di, dj) and k + w < d[i + di, j + dj]:
                d[i + di, j + dj] = k + w
                heapq.heappush(heap, (k + w, i + di, j + dj))
    return d

def cell_open(i, j):
    return 0 <= i < NWC and 0 <= j < NWC and bool(WALK[i, j])

def step_open(i, j, di, dj):
    """One step from cell (i, j) to its neighbour: onto open floor, and a diagonal not across a wall's corner."""
    if not cell_open(i + di, j + dj):
        return False
    return not (di and dj) or (cell_open(i + di, j) and cell_open(i, j + dj))

def field_at(F, x, y):
    """The walking distance to the goal from the walk cell of point (x, y); inf off the map."""
    if not (0 <= x < MAPN and 0 <= y < MAPN):
        return math.inf
    return float(F[min(NWC - 1, math.floor(x / WC)), min(NWC - 1, math.floor(y / WC))])

def move(P, H, W=None, st=SPEED / FPS, F=None):
    """One frame of movement for each row of P with unit heading H (or zero), as web/src/engine.ts slide() moves the light.
    W per row is the step across move() returned last frame for the same heading (zeros, or None, after a change), the
    memory engine.ts Run keeps. F is goal_field() of the level's goal, as engine.ts Run passes it (None: no slide along
    a long wall toward the goal). Returns the new positions and the new W. The open straight step of rows not going
    around is taken for all of them at once, except for diagonals with a wall within AROUND steps ahead (they may dodge a
    corner, pocket_dodge()); the rest go through slide_one()."""
    P = np.asarray(P, float); H = np.asarray(H, float)
    W = np.zeros_like(P) if W is None else np.asarray(W, float).copy()
    still = (H[:, 0] == 0) & (H[:, 1] == 0)
    Q = P + H * st
    free = ~still & walkable(Q) & (W == 0).all(1)
    free &= ~wall_ahead(P, H, free & (H[:, 0] != 0) & (H[:, 1] != 0), st)
    out = np.where(free[:, None], Q, P)
    W[still | free] = 0
    for i in np.flatnonzero(~still & ~free):
        x, y, w = slide_one(P[i, 0], P[i, 1], (H[i, 0], H[i, 1]), (W[i, 0], W[i, 1]), st, F)
        out[i] = (x, y); W[i] = w
    return out, W

def wall_ahead(P, H, rows, st):
    """For the given rows, whether a step along H within AROUND steps lands off the walkable floor (open_floor() < AROUND)."""
    hit = np.zeros(len(P), bool)
    for k in range(1, AROUND + 1):
        look = rows & ~hit
        if not look.any():
            break
        hit[look] = ~walkable(P[look] + H[look] * st * k)
    return hit

def dot(u, v):
    return u[0] * v[0] + u[1] * v[1]

def slide_one(x, y, h, was, st, F=None):
    """engine.ts slide() for one point (move() has already taken the open straight step of rows not going around and
    with no corner to dodge): a diagonal not going around that heads into a concave corner dodges it (pocket_dodge());
    else the straight step, then the turns and axis parts ahead (leaving out any that undo last frame's step across), each
    only if it leads on while going around; else walk around (around()); else a step ahead that does not lead on; else
    a step along a long wall toward the goal or a block's flat top's end (wall_slide()); else the axis parts of the more
    open turn; else stay.
    Returns x, y and the step across."""
    going = was[0] != 0 or was[1] != 0; backing = dot(was, h) < 0
    on = [h] if backing else [h, was]                       # backing out, the floor behind does not count
    def leads(s):
        return s is not None and (not going or passes(s[1][0], s[1][1], [s[0]] + on))
    straight = first_step(x, y, [h], st)
    dodge = pocket_dodge(x, y, h, st) if straight and not going and h[0] and h[1] else None
    if dodge:
        return dodge[0], dodge[1], (0.0, 0.0)
    # backing out of a dead end goes on until the straight step is out of it
    if leads(straight) and not (backing and dead_end(straight[1][0], straight[1][1], h, st)):
        return straight[1][0], straight[1][1], (0.0, 0.0)
    near, far, open_side = turns(x, y, h, st)
    first = parts_by_gain(x, y, h, near, far, st) if h[0] and h[1] else [near, far]
    ahead = first_step(x, y, [u for u in first + [(h[0], 0.0), (0.0, h[1])] if dot(u, was) >= 0], st)
    if leads(ahead):
        return ahead[1][0], ahead[1][1], was
    w = around(x, y, h, was, st)
    across = first_step(x, y, ([] if w[0] is h else [w[0]]) + [w[1], (w[1][0], 0.0), (0.0, w[1][1])], st) if w else None
    if across:
        return across[1][0], across[1][1], w[1]
    if straight:
        return straight[1][0], straight[1][1], (0.0, 0.0)
    if ahead:
        return ahead[1][0], ahead[1][1], was
    d = wall_slide(x, y, h, was, F, st) if F is not None else None
    if d:
        return x + d[0] * st, y + d[1] * st, d
    p = first_step(x, y, turn_parts(near, open_side), st)
    if p:
        return p[1][0], p[1][1], was
    return x, y, was

def along_wall(x, y, h, was, F, st):
    """engine.ts alongWall(): an axis heading against a wall it cannot walk around steps across toward the side whose cell
    next to the light is nearer the goal by walking than the light's own cell (a tie keeps last frame's side, else
    left); None for a diagonal, when neither side is nearer, or when that step is blocked."""
    if h[0] and h[1]:
        return None
    l = (-h[1], h[0]); r = (h[1], -h[0])
    here = field_at(F, x, y)
    dl, dr = field_at(F, x + l[0] * WC, y + l[1] * WC), field_at(F, x + r[0] * WC, y + r[1] * WC)
    if min(dl, dr) >= here:
        return None
    d = r if dr < dl or (dr == dl and dot(r, was) > 0) else l
    return d if ok(x + d[0] * st, y + d[1] * st) else None

def wall_slide(x, y, h, was, F, st):
    """engine.ts wallSlide(): along_wall()'s step, unless it undoes last frame's step across: then that step across
    again while it is open and still leads on to a top's end or to floor nearer the goal than here (still_down()), else
    flat_top()'s, else along_wall()'s after all."""
    a = along_wall(x, y, h, was, F, st)
    if a and dot(a, was) >= 0:
        return a
    if dot(was, h) == 0 and (was[0] or was[1]) and still_down(x, y, h, was, F, st):
        return was
    return flat_top(x, y, h, was, F, st) or a

def still_down(x, y, h, d, F, st):
    """engine.ts stillDown(): along d a top's end is within reach, or the floor gets nearer the goal than here."""
    return to_flat_end(x, y, h, d, F, st) < math.inf or lowest_along(x, y, d, F, st) < field_at(F, x, y)

def flat_top(x, y, h, was, F, st):
    """engine.ts flatTop() (Task 41.3): an axis heading pressed into a block's flat top steps across toward the end of
    the top whose way to the goal is shorter (to_flat_end()); with no end within reach either way, toward the side whose
    floor along the top gets nearest the goal (lowest_along()), if it gets nearer than the light's own cell; a tie keeps
    last frame's side, else left. None for a diagonal, with neither, or when that step is blocked."""
    if h[0] and h[1]:
        return None
    l = (-h[1], h[0]); r = (h[1], -h[0])
    cl, cr = to_flat_end(x, y, h, l, F, st), to_flat_end(x, y, h, r, F, st)
    if cl == math.inf and cr == math.inf:
        cl, cr = lowest_along(x, y, l, F, st), lowest_along(x, y, r, F, st)
        if min(cl, cr) >= field_at(F, x, y):
            return None
    d = r if cr < cl or (cr == cl and dot(r, was) > 0) else l
    return d if ok(x + d[0] * st, y + d[1] * st) else None

def flat_reach(st):
    """Steps looked along a top each way (50 walk cells), as engine.ts FLAT_REACH."""
    return math.ceil(50 * WC / st)

def to_flat_end(x, y, h, d, F, st):
    """engine.ts toFlatEnd(): the first point along d (over open floor, within flat_reach()) from where the floor goes on
    two walk cells' worth of steps along h; the walk there in walking-distance units plus the walking distance to the
    goal from there; inf if a wall across comes first or no end is within reach."""
    depth = 2 * math.ceil(WC / st)
    for k in range(1, flat_reach(st) + 1):
        px, py = x + d[0] * st * k, y + d[1] * st * k
        if not ok(px, py):
            return math.inf
        if open_floor(px, py, h, st, depth) == depth:
            return k * st * ORTHO / WC + field_at(F, px, py)
    return math.inf

def lowest_along(x, y, d, F, st):
    """engine.ts lowestAlong(): the lowest walking distance to the goal over the open floor along d, within
    flat_reach(); inf if the first step is blocked."""
    low = math.inf
    for k in range(1, flat_reach(st) + 1):
        px, py = x + d[0] * st * k, y + d[1] * st * k
        if not ok(px, py):
            break
        low = min(low, field_at(F, px, py))
    return low

def first_step(x, y, tries, st):
    """The first of the unit directions whose step lands on open floor, as (direction, (x, y)); None if none."""
    for u in tries:
        if (u[0] != 0 or u[1] != 0) and ok(x + u[0] * st, y + u[1] * st):
            return u, (x + u[0] * st, y + u[1] * st)
    return None

def turns(x, y, h, st):
    """The step turned 45 degrees each way, the turn toward the side with more open floor first, and that side
    (1 left, -1 right, 0 when both are equally open)."""
    hx, hy = h
    left = (hx * C45 - hy * C45, hx * C45 + hy * C45); right = (hx * C45 + hy * C45, -hx * C45 + hy * C45)
    gl, gr = open_floor(x, y, (-hy, hx), st), open_floor(x, y, (hy, -hx), st)
    if gr > gl:
        return right, left, -1
    return left, right, 1 if gl > gr else 0

def parts_by_gain(x, y, h, near, far, st):
    """engine.ts partsByGain(): a diagonal h blocked ahead tries its two axis parts (unit steps), the one that gains more
    along h first (a tie keeps the order of the turns)."""
    px = (math.copysign(1.0, h[0]), 0.0); py = (0.0, math.copysign(1.0, h[1]))
    gx, gy = gain(x, y, h, px, st), gain(x, y, h, py, st)
    if gx == gy:
        return [near, far]
    return [px, py] if gx > gy else [py, px]

def gain(x, y, h, p, st):
    """engine.ts gain(): how far along h (in steps) the light gets in AROUND frames by walking along p, then on along h
    from the best point on the way."""
    best = 0.0
    for k in range(1, AROUND + 1):
        qx, qy = x + p[0] * st * k, y + p[1] * st * k
        if not ok(qx, qy):
            break
        best = max(best, k * dot(p, h) + open_floor(qx, qy, h, st, AROUND - k))
    return best

def pocket_dodge(x, y, h, st):
    """engine.ts pocketDodge(): a diagonal h whose way straight ahead ends within AROUND steps in a concave corner (from
    where it ends, both axis parts are blocked within a walk cell): where the step along the axis part that gets further
    along h (gain()) than going straight lands; None when the way ahead ends elsewhere, neither part gets further, or
    that step is blocked."""
    run = open_floor(x, y, h, st, AROUND)
    if run >= AROUND:
        return None
    ex, ey = x + h[0] * st * run, y + h[1] * st * run
    px = (math.copysign(1.0, h[0]), 0.0); py = (0.0, math.copysign(1.0, h[1]))
    cell = math.ceil(WC / st)
    if open_floor(ex, ey, px, st, cell) == cell or open_floor(ex, ey, py, st, cell) == cell:
        return None
    gx, gy = gain(x, y, h, px, st), gain(x, y, h, py, st)
    if max(gx, gy) <= run:
        return None
    s = first_step(x, y, [px if gx >= gy else py], st)
    return s[1] if s else None

def turn_parts(near, open_side):
    """The axis parts of the more open turn, none when both sides are equally open."""
    return [] if open_side == 0 else [(near[0], 0.0), (0.0, near[1])]

def around(x, y, h, was, st):
    """The way around as (heading, step across, steps): the one going on across the way it went last frame, else the
    heading's own, else the nearer of the other headings' (x first on a tie): a diagonal's axis parts (a concave pocket),
    or for an axis heading in a dead end (or already backing out of one) the two headings across it; None if none."""
    if h[0] and h[1]:
        heads = [h, (math.copysign(1.0, h[0]), 0.0), (0.0, math.copysign(1.0, h[1]))]
    elif dot(was, h) < 0 or dead_end(x, y, h, st):
        heads = [h, (-h[1], h[0]), (h[1], -h[0])]
    else:
        heads = [h]
    ways = [w for w in (way_around(x, y, h, a, was, st) for a in heads) if w]
    for w in ways:
        if dot(w[1], was) > 0.99:
            return w
    if ways and ways[0][0] is h:
        return ways[0]
    best = None
    for w in ways:
        if best is None or w[2] < best[2]:
            best = w
    return best

def way_around(x, y, h, a, was, st):
    """For heading a (the arrow h, or one tried in its place), the step across (left or right) whose way around is
    nearer: the first point straight across, over open floor, from where the step along a is open, at most AROUND steps
    away; None if neither side has one; a tie keeps last frame's side (left if none)."""
    l = (-a[1], a[0]); r = (a[1], -a[0])
    kl, kr = steps_around(x, y, h, a, l, st), steps_around(x, y, h, a, r, st)
    if kl > AROUND and kr > AROUND:
        return None
    if kr < kl or (kr == kl and dot(r, was) > 0):
        return a, r, kr
    return a, l, kl

def steps_around(x, y, h, a, d, st):
    """Steps along d (1..AROUND) to the first point from where the step along a is open and leads on (along a, or on
    across along d unless d goes back against the arrow h); AROUND + 1 if none or d hits a wall first."""
    on = [a, d] if dot(d, h) >= 0 else [a]
    for k in range(1, AROUND + 1):
        qx, qy = x + d[0] * st * k, y + d[1] * st * k
        if not ok(qx, qy):
            break
        if passes(qx + a[0] * st, qy + a[1] * st, on):
            return k
    return AROUND + 1

def passes(x, y, dirs):
    """(x, y) is open and leads on: a walk cell further along one of the directions is open too."""
    return ok(x, y) and any(ok(x + d[0] * WC, y + d[1] * WC) for d in dirs)

def dead_end(x, y, h, st):
    """Walls close the floor across h on both sides, at most AROUND steps apart in all."""
    return open_floor(x, y, (-h[1], h[0]), st, AROUND) + open_floor(x, y, (h[1], -h[0]), st, AROUND) < AROUND

def open_floor(x, y, d, st, most=LOOK):
    """How many steps in a row are walkable from (x, y) along unit direction d, up to most."""
    k = 0
    while k < most and ok(x + d[0] * st * (k + 1), y + d[1] * st * (k + 1)):
        k += 1
    return k

def load_games(d='/tmp/ex'):
    return [pickle.load(open(f, 'rb')) for f in sorted(glob.glob(d + '/*.pkl'))]

def side(G, tid):
    return G['teams'].get(tid, {}).get('side')

def track(L):
    """Samples [(t,x,y)] -> arrays with the snap rule: a too-fast segment holds, then jumps."""
    if not L:
        return None
    T = [L[0][0]]; X = [L[0][1]]; Y = [L[0][2]]
    for a, b in zip(L, L[1:]):
        dt = b[0] - a[0]
        if dt <= 0:
            continue
        if math.hypot(b[1] - a[1], b[2] - a[2]) / dt > SNAP:
            T.append(b[0] - 1e-3); X.append(a[1]); Y.append(a[2])
        T.append(b[0]); X.append(b[1]); Y.append(b[2])
    return np.array(T), np.array(X, float), np.array(Y, float)

def posarr(G, pid, times):
    tr = track(G['pos'].get(pid) or [])
    if tr is None:
        return np.full((len(times), 2), np.nan)
    T, X, Y = tr
    return np.stack([np.interp(times, T, X), np.interp(times, T, Y)], 1)

def alivearr(G, pid, times):
    out = np.ones(len(times), bool)
    for (t, v) in G['alive'].get(pid) or []:
        out[times >= t] = bool(v)
    return out

def towers_alive(G, side_name, t):
    out = []
    for k, xy in TOW.items():
        if not k.startswith(side_name):
            continue
        dt = G.get('sdead', {}).get(k)
        if dt is None or dt > t:
            out.append(xy)
    return out

def level_arrays(G, t0, dur, fan_tid):
    F = int(dur * FPS) + 1
    times = t0 + np.arange(F) / FPS
    en = [p for p, v in G['players'].items() if v['tid'] != fan_tid]
    E = np.stack([posarr(G, p, times) for p in en], 1)
    A = np.stack([alivearr(G, p, times) for p in en], 1)
    A &= ~np.isnan(E[..., 0])
    E = np.nan_to_num(E, nan=-1e5)
    es = [v.get('side') for t, v in G['teams'].items() if t != fan_tid][0]
    tw = np.array(towers_alive(G, es, t0) or [(-1e5, -1e5)], float)  # stricter than the browser, which drops a tower when it falls
    return times, E, A, tw, en

def seen(p, E, A, tw, extra=0.0):
    d = np.linalg.norm(p[:, None, :] - E[None], axis=2)
    c = ((d < RC + extra) & A[None]).any(1)
    dt = np.linalg.norm(p[:, None, :] - tw[None], axis=2)
    return c | (dt < RT + extra).any(1)

DIRS = np.array([[math.cos(a), math.sin(a)] for a in np.linspace(0, 2 * math.pi, 16, endpoint=False)] + [[0, 0]])

def starts(N, base, E0, A0, tw, rng, jit=150):
    out = []; tries = 0
    while len(out) < N and tries < N * 200:
        tries += 1
        r = jit * math.sqrt(rng.random()); a = rng.random() * 2 * math.pi
        p = np.array([[base[0] + r * math.cos(a), base[1] + r * math.sin(a)]])
        if not walkable(p)[0] or seen(p, E0, A0, tw)[0]:
            continue
        out.append(p[0])
    return np.array(out)

def sim(bot, lvl, N, seed, sigma=25.0, margin=300.0, L=1.0, react=0.25):
    """casual = greedy with heading noise and reaction delay; sharp = sigma 0, react 0; random = goal-biased walk."""
    times, E, A, tw, goal, base = lvl['times'], lvl['E'], lvl['A'], lvl['Tw'], np.array(lvl['goal'], float), lvl['start']
    rng = np.random.default_rng(seed)
    P = starts(N, base, E[0], A[0], tw, rng)
    N = len(P)
    if N == 0:
        return None
    alive = np.ones(N, bool); won = np.zeros(N, bool); heading = np.zeros((N, 2)); wt = np.full(N, np.nan); ct = np.full(N, np.inf)
    across = np.zeros((N, 2)); last = heading.copy(); F = goal_field(goal); close = np.full(N, np.inf)
    step = SPEED / FPS; dec = int(0.25 * FPS); rk = int(react * FPS)
    for f in range(len(times)):
        act = alive & ~won
        if not act.any():
            break
        if f % dec == 0:
            if bot == 'greedy':
                fr = max(0, f - rk); fr2 = max(0, fr - int(0.5 * FPS))
                ev = (E[fr] - E[fr2]) / max(1e-9, (fr - fr2) / FPS) if fr > fr2 else np.zeros_like(E[fr])
                ev = np.where(np.linalg.norm(ev, axis=1, keepdims=True) > 800, 0, ev)
                ep = E[fr] + ev * L
                cand = P[:, None, :] + DIRS[None] * SPEED * L
                near = P[:, None, :] + DIRS[None] * SPEED * 0.25
                cost = np.linalg.norm(cand - goal, axis=2)
                for eq in (E[fr], ep):
                    dd = np.linalg.norm(cand[:, :, None, :] - eq[None, None], axis=3)
                    cost += 4 * (np.clip(RC + margin - dd, 0, None) * A[fr][None, None]).sum(2)
                    dd2 = np.linalg.norm(near[:, :, None, :] - eq[None, None], axis=3)
                    cost += 8 * (np.clip(RC + margin - dd2, 0, None) * A[fr][None, None]).sum(2)
                dt_ = np.linalg.norm(cand[:, :, None, :] - tw[None, None], axis=3)
                cost += 4 * np.clip(RT + margin - dt_, 0, None).sum(2)
                cost[~walkable(near)] += 1e7
                k = np.argmin(cost, 1)
                h = DIRS[k]
                ang = np.arctan2(h[:, 1], h[:, 0]) + np.deg2rad(rng.normal(0, sigma, N))
                mv = np.linalg.norm(h, axis=1) > 0
                heading = np.where(mv[:, None], np.stack([np.cos(ang), np.sin(ang)], 1), 0)
            elif bot == 'random' and f % FPS == 0:
                g = goal - P
                ga = np.arctan2(g[:, 1], g[:, 0]) + np.deg2rad(rng.uniform(-100, 100, N))
                heading = np.stack([np.cos(ga), np.sin(ga)], 1)
        across[(heading != last).any(1)] = 0; last = heading.copy()   # as engine.ts Run forgets it when the arrows change
        Q, across = move(P, heading, across, step, F)
        P = np.where(act[:, None], Q, P)
        close = np.where(act, np.minimum(close, sight_gap(P, E[f], A[f])), close)
        s = seen(P, E[f], A[f], tw) & act
        ct[s] = times[f] - times[0]
        alive &= ~s
        w = act & ~s & (np.linalg.norm(P - goal, axis=1) < GOALR)
        wt[w] = times[f] - times[0]; won |= w
    return dict(n=int(N), wins=int(won.sum()), rate=float(won.mean()), caught=int((~alive).sum()),
                median_time=float(np.nanmedian(wt)) if won.any() else None, close_median=close_median(close[won]),
                early=float((ct < EARLY_S).mean()))

# Task 24: a run caught within EARLY_S of play was caught before the fan could act; a fan standing still on the start
# point for START_S has start_margin() units to the nearest sight edge
EARLY_S, START_S = 3.0, 2.0

def start_margin(lvl, secs=START_S):
    """The smallest distance, map units, from the start point to any living enemy player's or standing enemy tower's
    sight edge over the first secs seconds, standing still (negative inside); None when nothing living or standing is
    given. Towers drop when they fall, from lvl['Tf'] when given, as in hold_rows."""
    p = np.array([lvl['start']], float); times, tw = lvl['times'], lvl['Tw']
    tf = np.asarray(lvl.get('Tf', np.full(len(tw), np.inf)), float)
    gaps = [np.inf]
    for f in range(min(len(times), int(round(secs * FPS)) + 1)):
        standing = tw[tf > times[f] - times[0]]
        gaps.append(sight_gap(p, lvl['E'][f], lvl['A'][f])[0])
        gaps.append((np.linalg.norm(standing - p, axis=1) - RT).min(initial=np.inf))
    g = min(gaps)
    return None if math.isinf(g) else round(float(g))

def sight_gap(P, E, A):
    """Per row of P, the distance to the nearest living enemy player's sight edge (negative inside); inf with none."""
    d = np.linalg.norm(P[:, None, :] - E[None], axis=2) - RC
    return np.where(A[None], d, np.inf).min(1, initial=np.inf)

def close_median(gaps):
    """The median of the winning runs' closest calls, in map units; None without a win or an enemy player."""
    g = gaps[np.isfinite(gaps)]
    return float(np.median(g)) if len(g) else None

# The hold player: one of the 8 arrow directions held for t seconds, then another of the 8 until the end, for every t
# in HOLD_STEP steps shorter than the level (8 x 7 x the number of switch times plans). A level's hold rate is the share
# of these plans that reach the goal unseen: how often two held arrows clear it without reading the danger.
# engine.ts holdRate() is the twin.
HOLD_STEP = 0.5
HOLD_DIRS = ((1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1))

def hold_switches(dur):
    """The moves after which the hold player changes arrows: t = HOLD_STEP, 2 HOLD_STEP, ... while t < dur."""
    out = []; k = 1
    while k * HOLD_STEP < dur:
        out.append(round(k * HOLD_STEP * FPS)); k += 1
    return out

def unit(d):
    n = math.hypot(d[0], d[1])
    return d[0] / n, d[1] / n

def hold(lvl):
    """Every hold plan on one level, moved, seen and ended as engine.ts Run does (towers drop when they fall, from
    lvl['Tf'] when given). The 8 single-arrow runs are played once; each plan then branches off its arrow's run at its
    switch (the step across forgotten, as Run does when the arrows change), unless that run had already ended there.
    Returns n plans, wins and rate."""
    nf = len(lvl['times']) - 1
    dirs = np.array([unit(d) for d in HOLD_DIRS])
    start = np.tile(np.array(lvl['start'], float), (len(dirs), 1))
    won1, end1, trail = hold_rows(lvl, start, np.zeros_like(start), dirs, np.zeros(len(dirs), int), keep=True)
    plans = [(i, s, j) for i in range(len(dirs)) for s in hold_switches(nf / FPS) for j in range(len(dirs)) if j != i]
    branch = [p for p in plans if end1[p[0]] > p[1]]
    won = dict(((i, s, j), won1[i]) for (i, s, j) in plans if end1[i] <= s)
    if branch:
        P = np.array([trail[s, i, :2] for i, s, _ in branch])
        wb, _, _ = hold_rows(lvl, P, np.zeros_like(P), dirs[[j for _, _, j in branch]], np.array([s for _, s, _ in branch]))
        won.update(zip(branch, wb))
    wins = int(sum(bool(won[p]) for p in plans))
    return dict(n=len(plans), wins=wins, rate=round(wins / max(1, len(plans)), 3))

def hold_rows(lvl, P, W, H, f0, keep=False):
    """Rows that hold unit heading H from move f0 on (per row; P and W their position and step across after f0 moves),
    until reached, seen or out of time. A row whose move changes neither its position nor its step across is held
    against a wall for good (move() does not depend on time) and is not moved again. Returns won, the move count at
    which each row ended (nf when out of time) and (keep) the trail of positions and steps across, [move, row, x y wx wy]."""
    times, E, A, tw = lvl['times'], lvl['E'], lvl['A'], lvl['Tw']
    tf = np.asarray(lvl.get('Tf', np.full(len(tw), np.inf)), float)
    goal = np.array(lvl['goal'], float); F = goal_field(goal); nf = len(times) - 1
    P = P.astype(float).copy(); W = W.astype(float).copy(); n = len(P)
    live = np.zeros(n, bool); won = np.zeros(n, bool); parked = np.zeros(n, bool); end = np.full(n, nf)
    trail = np.repeat(np.concatenate([P, W], 1)[None], nf + 1, 0) if keep else None
    for f in range(int(f0.min()) if n else nf, nf):
        live |= f0 == f
        mv = live & ~parked
        if mv.any():
            Q, w2 = move(P[mv], H[mv], W[mv], F=F)
            parked[mv] = (Q == P[mv]).all(1) & (w2 == W[mv]).all(1)
            P[mv] = Q; W[mv] = w2
        if keep:
            trail[f + 1] = np.concatenate([P, W], 1)
        t = times[f + 1] - times[0]
        s = live & seen(P, E[f + 1], A[f + 1], tw[tf > t])
        r = live & ~s & (np.linalg.norm(P - goal, axis=1) < GOALR)
        won |= r; end[s | r] = f + 1; live &= ~(s | r)
    return won, end, trail

def oracle(lvl, nstart=1, jit=0, seed=1, want_path=False, extra=0.0, erode=False):
    """Time-expanded reachability on a grid with full knowledge of the future: is the level winnable,
    and (want_path) one winning path from the exact start. One grid step = one arrow held for step_frames frames,
    so the browser test can replay the path as key presses."""
    times, E, A, tw, goal = lvl['times'], lvl['E'], lvl['A'], lvl['Tw'], np.array(lvl['goal'], float)
    step_frames = 7                          # frames per grid step
    fc = SPEED * step_frames / FPS           # 80.5 units: exactly what the light moves in step_frames frames
    nf = int(MAPN // fc) + 1
    fx = (np.arange(nf) + 0.5) * fc
    X, Y = np.meshgrid(fx, fx, indexing='ij'); C = np.stack([X, Y], -1).reshape(-1, 2)
    rng = np.random.default_rng(seed)
    S = [np.array(lvl['start'], float)] if jit == 0 else list(starts(nstart, lvl['start'], E[0], A[0], tw, rng, jit))
    wins = 0; path = None; arr = []
    nsteps = (len(times) - 1) // step_frames
    for s in S:
        # the lattice is anchored on the start point, so a path is exact moves from the real start
        off = s - fx[np.clip((s // fc).astype(int), 0, nf - 1)]
        cs = C + off
        W = walkable(cs).reshape(nf, nf)
        if erode:   # keep a margin so the replay never clips a wall corner
            wn = W.copy(); wn[1:] &= W[:-1]; wn[:-1] &= W[1:]; wn[:, 1:] &= W[:, :-1]; wn[:, :-1] &= W[:, 1:]; W = wn
        gmask = (np.linalg.norm(cs - goal, axis=1) < GOALR - (60 if extra else 0)).reshape(nf, nf)
        R = np.zeros((nf, nf), bool); i0 = np.clip((s // fc).astype(int), 0, nf - 1); R[i0[0], i0[1]] = True
        hist = [R]; reached = False
        for k in range(nsteps):
            fe = (k + 1) * step_frames; fm = k * step_frames + step_frames // 2
            D = R.copy()
            D[1:] |= R[:-1]; D[:-1] |= R[1:]; D[:, 1:] |= R[:, :-1]; D[:, :-1] |= R[:, 1:]
            sn = seen(cs, E[fe], A[fe], tw, extra).reshape(nf, nf) | seen(cs, E[fm], A[fm], tw, extra).reshape(nf, nf)
            R = D & W & ~sn
            hist.append(R)
            if (R & gmask).any():
                reached = True; arr.append(times[fe] - times[0]); break
            if not R.any():
                break
        wins += reached
        if reached and want_path and path is None:
            cur = np.argwhere(hist[-1] & gmask)[0]
            cells = [cur]
            for R0 in reversed(hist[:-1]):
                for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                    q = cur + (dx, dy)
                    if 0 <= q[0] < nf and 0 <= q[1] < nf and R0[q[0], q[1]]:
                        cur = q; break
                cells.append(cur)
            cells.reverse()
            # moves as (dx, dy) per step of step_frames frames
            path = [[int(b[0] - a[0]), int(b[1] - a[1])] for a, b in zip(cells, cells[1:])]
    return dict(n=len(S), winnable=wins, share=wins / max(1, len(S)), arrival=float(np.median(arr)) if arr else None, path=path, step_frames=7)

def replay(start, path, step_frames=7):
    """The light's position on every frame while it follows oracle moves, moved the way the game moves it
    (SPEED / FPS per frame, diagonals normalised). Row f is frame f; row 0 is the start."""
    st = SPEED / FPS
    P = [np.array(start, float)]
    for dx, dy in path:
        h = np.array([dx, dy], float)
        n = math.hypot(dx, dy)
        if n:
            h /= n
        for _ in range(step_frames):
            P.append(P[-1] + h * st)
    return np.array(P)

def path_arrival(start, goal, path, step_frames=7):
    """Seconds until the replayed path is first inside the goal ring, counted as the game counts it; None if never."""
    d = np.linalg.norm(replay(start, path, step_frames)[1:] - np.array(goal, float), axis=1)
    inside = np.flatnonzero(d < GOALR)
    return float((inside[0] + 1) / FPS) if len(inside) else None

def wilson(k, n, z=1.96):
    if n == 0:
        return None
    p = k / n; d = 1 + z * z / n; c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return [round(c - h, 3), round(c + h, 3)]
