"""Re-runs the bots and the route check on every shipped level after a change to the wall rule (lib.move), keeping
level ids, paths and everything else as they are. Runs on a remote machine, from the shipped level files alone (no GRID
pickles): the enemies' tracks come from the players' samples in each level file, as the browser reads them.
Writes the new stats.casual / sharp / random / hold (with close_median, Task 23; with early, the share of runs caught
in the first 3 s, and stats.start_margin, Task 24) into DATA/levels/<id>.json,
out/levels/<id>.json when present and out/levels_numbers.json, for every shipped level and every candidate in out/levels (publish.py picks from those by
hold rate, close_median, early and start margin); index.json (tiers, the featured level) is left as it is, and levels whose tier the new
casual rate would move are listed. Exits 1 if a shipped route no longer replays unseen into the goal.
usage: cd pipeline && python3 rebot.py [DATA]   (DATA = ../web/public/data by default)"""
import json, os, sys
from multiprocessing import Pool
import numpy as np
import lib
from levels import bot_stats, OUT
from publish import tier_of

def walk_of(data):
    m = np.frombuffer(open(os.path.join(data, 'walk.bin'), 'rb').read(), np.uint8)
    return m.reshape(lib.NWC, lib.NWC).astype(bool)          # [ix, iy], as publish.write_walk wrote it

def alive_of(p, times):
    out = np.ones(len(times), bool)
    for t, v in p['alive']:
        out[times >= t] = bool(v)
    return out

def level_of(L):
    """lib's level arrays from a level file: times from 0, enemy positions and life, enemy towers standing at the start
    (Tw) and the time each one falls (Tf, inf when it stands to the end; the hold player drops them as engine.ts does)."""
    times = np.arange(int(L['dur'] * lib.FPS) + 1) / lib.FPS
    en = [p for p in L['players'] if p['team'] == 'enemy']
    E = np.full((len(times), len(en), 2), np.nan); A = np.ones((len(times), len(en)), bool)
    for k, p in enumerate(en):
        tr = lib.track(p['samples'])
        if tr is not None:
            T, X, Y = tr
            E[:, k] = np.stack([np.interp(times, T, X), np.interp(times, T, Y)], 1)
        A[:, k] = alive_of(p, times)
    A &= ~np.isnan(E[..., 0])
    E = np.nan_to_num(E, nan=-1e5)
    ew = [w for w in L['towers'] if w['team'] == 'enemy']
    tw = np.array([(w['x'], w['y']) for w in ew] or [(-1e5, -1e5)], float)
    tf = np.array([np.inf if w['falls'] is None else w['falls'] for w in ew] or [np.inf], float)
    return dict(times=times, E=E, A=A, Tw=tw, Tf=tf, goal=L['goal'], start=L['start'])

def route_ok(L, lv):
    """The shipped route, held as arrows through lib.move frame by frame, goes exactly where it was planned (it never
    leans on a wall), is never seen and ends inside the goal ring."""
    if not L.get('oracle_path'):
        return False
    plan = lib.replay(L['start'], L['oracle_path'])
    P = np.array([L['start']], float); W = None; out = [P[0]]; last = None; F = lib.goal_field(L['goal'])
    for dx, dy in L['oracle_path']:
        H = np.array([[dx, dy]], float); n = np.hypot(dx, dy)
        if n:
            H /= n
        if (dx, dy) != last:
            W, last = None, (dx, dy)                          # the arrows changed: engine.ts Run forgets the step across
        for _ in range(7):
            P, W = lib.move(P, H, W, F=F); out.append(P[0])
    out = np.array(out)
    if not np.allclose(out, plan) or len(out) > len(lv['times']):
        return False
    if any(lib.seen(out[f:f + 1], lv['E'][f], lv['A'][f], lv['Tw'])[0] for f in range(len(out))):
        return False
    return bool((np.linalg.norm(out - np.array(L['goal'], float), axis=1) < lib.GOALR).any())

def rewrite(path, stats):
    if not os.path.exists(path):
        return
    L = json.load(open(path))
    L['stats'].update(stats)
    json.dump(L, open(path, 'w'), separators=(',', ':'))

def measure(job):
    """One level's new bot stats and route check (a worker process; the hold player takes minutes a level)."""
    data, lid = job
    lib.set_walk(walk_of(data))
    L = json.load(open(level_path(data, lid)))
    lv = level_of(L)
    return lid, L, bot_stats(lv), route_ok(L, lv)

def level_path(data, lid):
    """A shipped level's file in DATA, else the candidate's in out/levels."""
    shipped = os.path.join(data, 'levels', lid + '.json')
    return shipped if os.path.exists(shipped) else os.path.join(OUT, 'levels', lid + '.json')

def candidate_ids():
    d = os.path.join(OUT, 'levels')
    return sorted(f[:-5] for f in os.listdir(d) if f.endswith('.json')) if os.path.isdir(d) else []

def main(data):
    index = json.load(open(os.path.join(data, 'index.json')))
    shipped = [l['id'] for l in index['levels']] + ([index['featured']] if index.get('featured') else [])
    ids = shipped + candidate_ids()
    tiers = {l['id']: l['tier'] for l in index['levels']}
    numbers_path = os.path.join(OUT, 'levels_numbers.json')
    numbers = json.load(open(numbers_path)) if os.path.exists(numbers_path) else None
    bad = []
    with Pool(workers()) as pool:
        done = pool.imap_unordered(measure, [(data, lid) for lid in dict.fromkeys(ids)])
        for lid, L, stats, ok in done:
            failed = note(lid, L, stats, ok, data, numbers, tiers)
            bad += failed if lid in shipped else []
    if numbers:
        json.dump(numbers, open(numbers_path, 'w'), indent=1)
    print('levels', len(dict.fromkeys(ids)), 'routes failing', len(bad), bad)
    sys.exit(1 if bad else 0)

def workers():
    """One worker per CPU this process may run on (a sandbox's share, not the host's cores), at most 64."""
    usable = len(os.sched_getaffinity(0)) if hasattr(os, 'sched_getaffinity') else os.cpu_count() or 1
    return max(1, min(usable, 64))

def note(lid, L, stats, ok, data, numbers, tiers):
    """Writes one level's new stats everywhere they are kept and prints them; [lid] when its route fails, else []."""
    for path in (os.path.join(data, 'levels', lid + '.json'), os.path.join(OUT, 'levels', lid + '.json')):
        rewrite(path, stats)
    for n in (numbers or {}).get('levels', []):
        if n['id'] == lid:
            n['stats'].update(stats)
    was = L['stats']['casual']['rate'] if L['stats'].get('casual') else None
    now = stats['casual']['rate'] if stats['casual'] else None
    moved = lid in tiers and now is not None and tier_of(now) != tiers[lid]
    print('%-40s casual %s -> %s  close %s  early %s  start %s  hold %s  sharp %s  random %s  route %s%s' % (
        lid, was, now, stats['casual'] and stats['casual']['close_median'], stats['casual'] and stats['casual']['early'],
        stats['start_margin'], stats['hold']['rate'],
        stats['sharp'] and stats['sharp']['rate'], stats['random'] and stats['random']['rate'],
        'ok' if ok else 'FAILS', '  tier %d -> %d' % (tiers[lid], tier_of(now)) if moved else ''), flush=True)
    return [] if ok else [lid]

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '../web/public/data')
