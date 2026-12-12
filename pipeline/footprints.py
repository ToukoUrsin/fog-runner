"""Footprint map: where pro players stood in every game of the public GRID LoL set.
Runs on a remote machine. Input: the data repo's lol/events_*.zst files.
Output (aggregates only, no raw data):
  out/foot50.npy   counts per 50x50-unit cell (300x300), all games
  out/foot25.npy   counts per 25x25-unit cell (600x600), for the film's terrain
  out/foot_stats.json
"""
import sys, json, io, glob, os
import numpy as np, zstandard
from multiprocessing import Pool

MAPN = 15000.0

def one(path):
    a50 = np.zeros((300, 300), np.uint32)
    a25 = np.zeros((600, 600), np.uint32)
    n = 0
    games = set()
    last = {}
    with open(path, 'rb') as fh:
        r = io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(fh), encoding='utf-8')
        for line in r:
            env = json.loads(line)
            for e in env.get('events', []):
                for g in (e.get('seriesState') or {}).get('games') or []:
                    gid = g.get('id')
                    for tm in g.get('teams') or []:
                        for pl in tm.get('players') or []:
                            pos = pl.get('position')
                            if not pos or 'x' not in pos:
                                continue
                            x, y = pos['x'], pos['y']
                            key = (gid, pl['id'])
                            if last.get(key) == (x, y):
                                continue
                            last[key] = (x, y)
                            if not (0 <= x < MAPN and 0 <= y < MAPN):
                                continue
                            a50[int(x // 50), int(y // 50)] += 1
                            a25[int(x // 25), int(y // 25)] += 1
                            n += 1
                            games.add(gid)
    return a50, a25, n, len(games)

def main():
    files = sorted(glob.glob(os.path.join(sys.argv[1], 'events_*.zst')))
    os.makedirs('out', exist_ok=True)
    sum50 = np.zeros((300, 300), np.uint64); sum25 = np.zeros((600, 600), np.uint64); samples = 0; n_games = 0
    with Pool(4) as p:
        for a50, a25, n, ng in p.imap_unordered(one, files):
            sum50 += a50; sum25 += a25; samples += n; n_games += ng
    np.save('out/foot50.npy', sum50.astype(np.uint32))
    np.save('out/foot25.npy', sum25.astype(np.uint32))
    json.dump(dict(series=len(files), games=n_games, position_samples=int(samples)), open('out/foot_stats.json', 'w'))
    print('footprints', len(files), n_games, samples)

if __name__ == '__main__':
    main()
