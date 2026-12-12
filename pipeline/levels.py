"""Finds real Cloud9 Kia moments in the public GRID LoL data and turns them into Fog Runner levels.
Runs on a remote machine. Inputs: /tmp/ex/*.pkl (extract.py on the 53 Cloud9 Kia series), out/foot50.npy, c9_series.csv, meta games.csv.
Outputs: out/levels/*.json (small excerpts: ten players' samples inside one window), out/levels_numbers.json."""
import sys, os, json, csv, time
import numpy as np
from multiprocessing import Pool
import lib
from lib import *

C9 = '47351'
OUT = 'out'

# ---------- walk mask from footprints ----------
def build_walk():
    f50 = np.load(OUT + '/foot50.npy').astype(np.int64)
    f100 = f50.reshape(150, 2, 150, 2).sum(axis=(1, 3))
    stats = {}
    th = None
    for t in (3, 5, 8, 12, 20, 30, 50, 80):
        share = float((f100 >= t).mean())
        stats[t] = round(share, 3)
        if th is None and share <= 0.70:
            th = t
    th = th or 8
    w = f100 >= th
    try:
        from scipy import ndimage
        w = ndimage.binary_closing(w, iterations=1)
        lab, n = ndimage.label(w)
        sizes = ndimage.sum(w, lab, range(1, n + 1))
        w = lab == (1 + int(np.argmax(sizes)))   # keep the one big connected map
    except Exception as ex:
        print('no scipy', ex)
    return w, dict(threshold=int(th), share_by_threshold=stats, share=round(float(w.mean()), 3))

def meta():
    S = {r['series_id']: r for r in csv.DictReader(open('c9_series.csv'), fieldnames=['series_id', 'event', 'stage', 'scheduled_start', 'teams', 'file'])}
    game_meta = {}
    for r in csv.DictReader(open('/tmp/g/meta/games.csv')):
        game_meta[r['game_id']] = r
    return S, game_meta

# the game shows original names only, never the official objective names in the data
OBJW = [('slayBaron', 'the north boss'), ('slayElder', 'the elder beast'), ('slayDragon', 'a south beast'), ('Drake', 'a south beast'),
        ('slayRiftHerald', 'the river herald'), ('slayVoidGrub', 'the river grubs'), ('slayThornboundAtakhan', 'the river titan'),
        ('destroyTower', 'a tower'), ('destroyFortifier', 'a base gate'), ('destroyInhibitor', 'a base gate'), ('destroyNexus', 'the core')]
NORTH_PIT_TAKES = ('slayBaron', 'slayThornboundAtakhan')
def objword(t):
    for k, w in OBJW:
        if k in t:
            return w
    return None

def clock(t):
    return '%d:%02d' % (int(t) // 60, int(t) % 60)

def name(G, pid):
    return G['players'].get(pid, {}).get('name', '?')

def tname(G, tid):
    return G['teams'].get(tid, {}).get('name', '?')

# ---------- moments ----------
BIG = ('slayBaron', 'slayElder', 'slayThornboundAtakhan', 'slayDragon', 'destroyFortifier', 'destroyNexus')
def moments(G):
    out = []
    ks = sorted(G['kills'], key=lambda kill: kill['t'])
    obs = sorted(G['obj'], key=lambda o: o['t'])
    for k in ks:
        if k['vtid'] != C9 or k['t'] < 360:
            continue
        t = k['t']
        later_deaths = [x for x in ks if x['vtid'] == C9 and t < x['t'] <= t + 45]
        later_obj = [o for o in obs if o['atid'] != C9 and t < o['t'] <= t + 60 and any(b in o['type'] for b in BIG)]
        if len(later_deaths) >= 2 or later_obj:
            out.append(dict(kind='catch', t=t, fan=k['victim'], spot=(k['vx'], k['vy']), kill=k))
    for o in obs:
        if o['atid'] == C9 and any(b in o['type'] for b in ('slayBaron', 'slayElder', 'slayThornboundAtakhan')):
            jg = None
            # the Cloud9 player who completed it (usually the jungler)
            if o.get('aid') in G['players']:
                jg = o['aid']
            if jg:
                out.append(dict(kind='take', t=o['t'], fan=jg, obj=o))
    return out

def goals_for(G, m, fan_side):
    gs = []
    if m['kind'] == 'take':
        north = any(k in m['obj']['type'] for k in NORTH_PIT_TAKES)
        gs.append(('pit', PITS['Baron pit'] if north else PITS['Dragon pit']))
    else:
        sx, sy = m['spot'] if m['spot'][0] is not None else (None, None)
        if sx is None:
            return gs
        for nm_, p in PITS.items():
            if math.hypot(sx - p[0], sy - p[1]) < 3500:
                gs.append(('pit', p))
        # escape: the Cloud9 side's nearest standing tower, nudged 600 units toward its own base
        own = towers_alive(G, fan_side, m['t'])
        if own:
            tw = min(own, key=lambda q: math.hypot(q[0] - sx, q[1] - sy))
            fo = FOUNT[fan_side]
            v = np.array(fo, float) - np.array(tw, float); v = v / (np.linalg.norm(v) + 1e-9)
            gs.append(('home', tuple((np.array(tw, float) + v * 600).round())))
    return gs

def candidates(G):
    out = []
    fan_side = side(G, C9)
    for m in moments(G):
        for gk, goal in goals_for(G, m, fan_side):
            for D in (40, 50, 60):
                t_end = m['t'] + (2 if m['kind'] == 'catch' else -6)
                t0 = t_end - D
                if t0 < 90:
                    continue
                if not alivearr(G, m['fan'], np.array([t0]))[0]:
                    continue
                sp = posarr(G, m['fan'], np.array([t0]))[0]
                if np.isnan(sp[0]):
                    continue
                dist = math.hypot(sp[0] - goal[0], sp[1] - goal[1])
                if dist < 2500 or dist > SPEED * D * 0.85:
                    continue
                out.append(dict(series=G['series'], num=G['num'], gid=G['gid'], kind=m['kind'], goal_kind=gk, t_m=float(m['t']), t0=float(t0), dur=D,
                                fan=m['fan'], start=[float(sp[0]), float(sp[1])], goal=[float(goal[0]), float(goal[1])], dist=round(dist)))
    return out

GAMES = {}
def lvl_of(c):
    G = GAMES[c['gid']]
    times, E, A, tw, en = level_arrays(G, c['t0'], c['dur'], C9)
    return dict(times=times, E=E, A=A, Tw=tw, goal=c['goal'], start=c['start'])

def scan_one(c):
    lv = lvl_of(c)
    if seen(np.array([c['start']]), lv['E'][0], lv['A'][0], lv['Tw'])[0]:
        return None
    r = sim('greedy', lv, 48, 11)
    if r is None:
        return None
    c = dict(c); c['casual48'] = r['rate']
    return c

def shipped_oracle(lv):
    """The winning path the game ships: 120 units of spare sight margin and a wall margin, so the replay is safe frame by frame."""
    return oracle(lv, want_path=True, extra=120.0, erode=True)

def pack(r):
    if r is None:
        return None
    close = None if r['close_median'] is None else round(r['close_median'])
    return dict(n=r['n'], wins=r['wins'], rate=round(r['rate'], 3), wilson95=wilson(r['wins'], r['n']),
                median_time_s=r['median_time'], close_median=close, early=round(r['early'], 3))

def bot_stats(lv):
    """The casual, sharp, random and hold players on one level, as the level file's stats store them (rebot.py re-runs
    these). close_median: the median, over a bot's winning runs, of the closest it came to an enemy player's sight edge;
    early: the share of a bot's runs caught in the first lib.EARLY_S of play; start_margin: lib.start_margin."""
    return dict(casual=pack(sim('greedy', lv, 400, 21)), sharp=pack(sim('greedy', lv, 200, 22, sigma=0, margin=400, react=0.0)),
                random=pack(sim('random', lv, 400, 23)), hold=hold(lv), start_margin=lib.start_margin(lv))

def final_one(c):
    lv = lvl_of(c)
    out = dict(c)
    orc = shipped_oracle(lv)
    orj = oracle(lv, nstart=10, jit=150, seed=5)
    out.update(bot_stats(lv), oracle=dict(exact_start=bool(orc['winnable'])),
               oracle_jitter=dict(n=orj['n'], winnable=orj['winnable']), oracle_path=orc['path'])
    return out

def init(walk):
    lib.set_walk(walk)
    for G in load_games():
        GAMES[G['gid']] = G

def export(c, G, S, game_meta):
    t0, D = c['t0'], c['dur']
    lo, hi = t0 - 3, t0 + D + 3
    fan_tid = C9
    players = []
    for pid, v in G['players'].items():
        L = [p for p in G['pos'].get(pid, []) if lo <= p[0] <= hi]
        before = [p for p in G['pos'].get(pid, []) if p[0] < lo]
        if before:
            L = [before[-1]] + L
        after = [p for p in G['pos'].get(pid, []) if p[0] > hi]
        if after:
            L = L + [after[0]]
        al = [[round(t - t0, 2), bool(a)] for (t, a) in (G['alive'].get(pid) or []) if t <= hi]
        players.append(dict(name=v.get('name', '?'), team='ally' if v['tid'] == fan_tid else 'enemy', fan=(pid == c['fan']),
                            samples=[[round(p[0] - t0, 2), int(p[1]), int(p[2])] for p in L], alive=al))
    es = [v.get('side') for t, v in G['teams'].items() if t != fan_tid][0]
    fs = side(G, fan_tid)
    towers = []
    for k, xy in TOW.items():
        dt = G.get('sdead', {}).get(k)
        if dt is not None and dt <= t0:
            continue
        towers.append(dict(x=xy[0], y=xy[1], team='enemy' if k.startswith(es) else 'ally', falls=None if dt is None or dt > hi else round(dt - t0, 2)))
    # what really happened: Cloud9 deaths and kills and objectives from the window start to 45 s after
    ev = []
    for k in G['kills']:
        if t0 <= k['t'] <= t0 + D + 45:
            if k['vtid'] == fan_tid:
                who = [name(G, k['killer'])] + [name(G, a) for a in k['assist']]
                ev.append(dict(t=round(k['t'] - t0, 2), clock=clock(k['t']), kind='death', text='%s caught by %s' % (name(G, k['victim']), ', '.join(who)), x=k['vx'], y=k['vy']))
            else:
                ev.append(dict(t=round(k['t'] - t0, 2), clock=clock(k['t']), kind='kill', text='%s takes down %s' % (name(G, k['killer']), name(G, k['victim'])), x=k['vx'], y=k['vy']))
    for o in G['obj']:
        w = objword(o['type'])
        if w and t0 <= o['t'] <= t0 + D + 45 and 'Tower' not in o['type']:
            ev.append(dict(t=round(o['t'] - t0, 2), clock=clock(o['t']), kind='objective', text='%s take %s' % (tname(G, o['atid']), w)))
    ev.sort(key=lambda e: e['t'])
    s = S.get(G['series'], {})
    gm = game_meta.get(G['gid'], {})
    winner = gm.get('winner_team_id') or G.get('winner')
    teams = {tid: v.get('name') for tid, v in G['teams'].items()}
    opp = [n for tid, n in teams.items() if tid != fan_tid][0]
    fan_name = name(G, c['fan'])
    fanpath = [[round(t - t0, 2), int(x), int(y)] for (t, x, y) in G['pos'].get(c['fan'], []) if t0 <= t <= t0 + D + 1]
    start, goal = [int(v) for v in c['start']], [int(v) for v in c['goal']]
    # arrival as the game counts it: the first frame the replayed oracle path is inside the goal ring
    arrival = path_arrival(start, goal, c['oracle_path']) if c['oracle_path'] else None
    return dict(id='%s-g%d-%s-%s-%s' % (G['series'], G['num'], clock(c['t0']).replace(':', ''), fan_name.lower().replace(' ', ''), c['goal_kind']), series=G['series'], game=G['num'],
                event=s.get('event'), stage=s.get('stage'), date=(s.get('scheduled_start') or '')[:10], teams=s.get('teams'),
                fan_team='Cloud9 Kia', opponent=opp, fan_side=fs, winner=teams.get(winner, winner), game_end=clock(G['end_t'] or 0),
                clock_start=clock(t0), t0=t0, dur=D, kind=c['kind'], goal_kind=c['goal_kind'], fan=fan_name,
                start=start, goal=goal,
                moment=dict(t=round(c['t_m'] - t0, 2), clock=clock(c['t_m'])), players=players, towers=towers, events=ev, fan_path=fanpath,
                stats=dict(casual=c['casual'], sharp=c['sharp'], random=c['random'], oracle=dict(c['oracle'], arrival_s=arrival), oracle_jitter=c['oracle_jitter']),
                oracle_path=c['oracle_path'])

def scan(cands, walk, t_start):
    if os.path.exists(OUT + '/scan.json'):
        scanned = json.load(open(OUT + '/scan.json'))
        print('scan reused', len(scanned), flush=True)
        return scanned
    with Pool(4, initializer=init, initargs=(walk,)) as p:
        scanned = [c for c in p.map(scan_one, cands, chunksize=4) if c]
    print('scanned', len(scanned), time.time() - t_start, flush=True)
    json.dump(scanned, open(OUT + '/scan.json', 'w'))
    return scanned

def finalists(scanned):
    # keep the band 0.10..0.80 and prefer distinct moments
    band = [c for c in scanned if 0.08 <= c['casual48'] <= 0.85]
    band.sort(key=lambda b: (b['series'], b['num'], b['t_m'], abs(b['casual48'] - 0.4)))
    seen_m = set(); pick = []
    for cand in band:
        key = (cand['gid'], round(cand['t_m']), cand['goal_kind'])
        if key in seen_m:
            continue
        seen_m.add(key); pick.append(cand)
    # always keep the named moments
    must = [c for c in scanned if (c['series'], c['num']) in (('2825047', 5), ('2885358', 4)) and c['kind'] == 'catch']
    for cand in must:
        if cand not in pick:
            pick.append(cand)
    # at most 2 moments per game, at most 140 in all, nearest to the tier targets first
    per = {}; pick2 = []
    for cand in sorted(pick, key=lambda p: min(abs(p['casual48'] - x) for x in (0.65, 0.42, 0.22))):
        gid = cand['gid']
        if per.get(gid, 0) >= 2 and cand not in must:
            continue
        per[gid] = per.get(gid, 0) + 1; pick2.append(cand)
    return pick2[:140] + [c for c in must if c not in pick2[:140]]

def tune(pick, walk, t_start):
    # SHARD=k/n: this machine tunes every n-th finalist and saves them; MERGE=n: join the shards and export
    shard, merge = os.environ.get('SHARD'), os.environ.get('MERGE')
    fin = []
    if merge:
        for k in range(int(merge)):
            fin += pickle.load(open(OUT + '/fin_%d.pkl' % k, 'rb'))
        order = {(c['gid'], c['t0'], c['goal_kind'], c.get('dur')): i for i, c in enumerate(pick)}
        fin.sort(key=lambda f: order.get((f['gid'], f['t0'], f['goal_kind'], f.get('dur')), 1e9))
        return fin
    mine = pick if not shard else pick[int(shard.split('/')[0])::int(shard.split('/')[1])]
    with Pool(os.cpu_count() or 4, initializer=init, initargs=(walk,)) as p:
        for done in p.imap(final_one, mine, chunksize=1):
            fin.append(done)
            if len(fin) % 5 == 0:
                print('final', len(fin), '/', len(mine), round(time.time() - t_start), flush=True)
    if shard:
        pickle.dump(fin, open(OUT + '/fin_%s.pkl' % shard.split('/')[0], 'wb'))
        print('shard saved', shard, len(fin), round(time.time() - t_start), flush=True)
        sys.exit(0)
    return fin

def write_levels(fin, games, S, game_meta):
    os.makedirs(OUT + '/levels', exist_ok=True)
    allout = []
    for c in fin:
        L = export(c, games[c['gid']], S, game_meta)
        json.dump(L, open(OUT + '/levels/%s.json' % L['id'], 'w'), separators=(',', ':'))
        allout.append({k: L[k] for k in ('id', 'series', 'game', 'event', 'date', 'teams', 'opponent', 'winner', 'clock_start', 'dur', 'kind', 'goal_kind', 'fan', 'moment', 'stats')} | dict(n_events=len(L['events'])))
    return allout

def main():
    t_start = time.time()
    walk, wstats = build_walk()
    np.save(OUT + '/walk100.npy', walk)
    lib.set_walk(walk)
    S, game_meta = meta()
    games = {}
    for G in load_games():
        games[G['gid']] = G
    cands = []
    for G in games.values():
        if C9 in G['teams'] and len(G['players']) == 10:
            cands += candidates(G)
    print('candidates', len(cands), flush=True)
    scanned = scan(cands, walk, t_start)
    pick = finalists(scanned)
    print('finalists', len(pick), flush=True)
    fin = tune(pick, walk, t_start)
    print('finals done', time.time() - t_start, flush=True)
    allout = write_levels(fin, games, S, game_meta)
    json.dump(dict(walk=wstats, n_games=len(games), n_candidates=len(cands), n_scanned=len(scanned), n_final=len(fin), levels=allout,
                   seconds=round(time.time() - t_start)), open(OUT + '/levels_numbers.json', 'w'), indent=1)
    print('done', len(fin), time.time() - t_start)

if __name__ == '__main__':
    main()
