
import zstandard, json, io, sys, os, pickle, collections, csv
from datetime import datetime
def rd(p):
    with open(p,'rb') as fh:
        r=io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(fh),encoding='utf-8')
        for l in r: yield json.loads(l)
def wall(s):
    return datetime.fromisoformat(s.replace('Z','+00:00')).timestamp()
OBJ_KEYS=('slayBaron','slayElder','destroyTower','destroyFortifier','destroyNexus','destroyBase','slayDragon','Drake','slayRiftHerald','slayVoidGrub','slayThornboundAtakhan','destroyInhibitor','destroyBarracks')
def extract(path):
    games={}
    clk_state={}  # gid -> (clock, wall)
    cur=None
    struct_ids=collections.Counter()
    for env in rd(path):
        w=wall(env['occurredAt'])
        for e in env['events']:
            ss=e.get('seriesState') or {}
            et=e['type']
            gl=ss.get('games') or []
            for g in gl:
                gid=g['id']
                G=games.get(gid)
                if G is None:
                    G=games[gid]=dict(gid=gid,teams={},players={},pos=collections.defaultdict(list),alive=collections.defaultdict(list),kills=[],obj=[],nw=collections.defaultdict(list),winner=None,end_t=None,structs=set(),sdead={})
                c=(g.get('clock') or {}).get('currentSeconds')
                if c is not None:
                    prev=clk_state.get(gid)
                    if prev is None or prev[0]!=c: clk_state[gid]=(c,w)
                cs=clk_state.get(gid)
                if cs is None: continue
                # refine integer clock with wall time (cap 1.2 s), only if clock is integral
                t=cs[0]+ (min(max(w-cs[1],0),1.2) if float(cs[0]).is_integer() else 0.0)
                if g.get('paused'): t=cs[0]
                G['last_t']=t
                for s in g.get('structures') or []:
                    G['structs'].add((s.get('id'),s.get('type')))
                    if s.get('destroyed') and s.get('id') not in G['sdead']: G['sdead'][s['id']]=t
                for tm in g.get('teams') or []:
                    tid=tm['id']
                    if tid not in G['teams']: G['teams'][tid]={}
                    if tm.get('name'): G['teams'][tid]['name']=tm['name']
                    if tm.get('side'): G['teams'][tid]['side']=tm['side']
                    if tm.get('won'): G['winner']=tid
                    if 'netWorth' in tm and t>0: G['nw'][tid].append((t,tm['netWorth']))
                    for pl in tm.get('players') or []:
                        pid=pl['id']
                        P=G['players'].setdefault(pid,{'tid':tid})
                        if pl.get('name'): P['name']=pl['name'].strip()
                        pos=pl.get('position')
                        if pos and 'x' in pos and t>0:
                            L=G['pos'][pid]
                            xy=(pos['x'],pos['y'])
                            if L and abs(L[-1][0]-t)<1e-6: L[-1]=(t,)+xy
                            elif not L or L[-1][1:]!=xy: L.append((t,)+xy)
                        if 'alive' in pl and t>0:
                            A=G['alive'][pid]
                            if not A or A[-1][1]!=pl['alive']: A.append((t,pl['alive']))
                cur=gid
            if cur is None: continue
            G=games[cur]; t=G.get('last_t',0)
            if et=='player-killed-player':
                a=e['actor']['state']; b=e['target']['state']
                ag=a.get('game',{}); bg=b.get('game',{})
                ap=ag.get('position') or {}; bp=bg.get('position') or {}
                ass=[x['playerId'] for x in (e['actor'].get('stateDelta',{}).get('game',{}).get('killAssistsReceivedFromPlayer') or [])]
                G['kills'].append(dict(t=t,killer=a['id'],ktid=a.get('teamId'),victim=b['id'],vtid=b.get('teamId'),vx=bp.get('x'),vy=bp.get('y'),kx=ap.get('x'),ky=ap.get('y'),assist=ass))
            elif any(k in et for k in OBJ_KEYS) or et in ('team-won-game','series-ended-game'):
                act=e.get('actor',{}); tg=e.get('target',{})
                G['obj'].append(dict(t=t,type=et,atid=(act.get('state') or {}).get('teamId', act.get('id')),aid=act.get('id'),target=tg.get('id')))
                if et=='team-won-game':
                    G['winner']=act.get('id'); G['end_t']=t
    out=[]
    for gid,G in games.items():
        if not G['pos']: continue
        G['pos']={k:v for k,v in G['pos'].items()}; G['alive']=dict(G['alive']); G['nw']=dict(G['nw']); G['structs']=sorted(x for x in G['structs'] if x[0])
        if G['end_t'] is None: G['end_t']=G.get('last_t')
        out.append(G)
    return out

if __name__=='__main__':
    meta={}
    for r in csv.DictReader(open(sys.argv[1])):
        meta[r['game_id']]=r
    os.makedirs('/tmp/ex',exist_ok=True)
    for p in sys.argv[2:]:
        sid=p.split('_')[1]
        try:
            gs=extract(p)
        except Exception as ex:
            print('ERR',p,ex); continue
        for G in gs:
            m=meta.get(G['gid'],{})
            G['series']=sid; G['num']=int(m.get('game_number',0) or 0)
            pickle.dump(G,open('/tmp/ex/%s_%s.pkl'%(sid,G['gid']),'wb'))
    print('extracted',len(os.listdir('/tmp/ex')))
