"""Tier rules and the featured pick in publish.py, on made-up level summaries (no GRID data)."""
import json
import pytest
import publish

def summary(lid, casual, rnd=0.05, exact=True, series='2754509', game=1, hold=0.0, close=150, early=0.0, start=1000):
    return dict(id=lid, series=series, game=game, teams='A vs B', clock_start='12:34', kind='catch',
                stats=dict(casual=dict(rate=casual, close_median=close, early=early), random=dict(rate=rnd), hold=dict(rate=hold),
                           start_margin=start, oracle=dict(exact_start=exact, arrival_s=10.0)))

def game5(lid, casual, rnd=0.05, exact=True):
    return summary(lid, casual, rnd, exact, publish.FEATURED_SERIES, publish.FEATURED_GAME)

@pytest.mark.parametrize('rate, tier', [
    (0.95, 0), (0.9, 1), (0.7, 1), (0.55, 1),
    (0.549, 2), (0.4, 2), (0.30, 2),
    (0.299, 3), (0.15, 3), (0.08, 3),
    (0.079, 0), (0.0, 0),
])
def test_tier_by_casual_rate(rate, tier):
    assert publish.tier_of(rate) == tier

def test_chosen_levels_carry_their_tier_and_drop_the_rest():
    chosen = publish.choose_levels([summary('easy', 0.7), summary('mid', 0.4), summary('hard', 0.1),
                                    summary('trivial', 0.95), summary('impossible', 0.02)])
    assert [(c['id'], c['tier']) for c in chosen] == [('easy', 1), ('mid', 2), ('hard', 3)]
    assert chosen[0]['title'] == 'A vs B G1 12:34'

def test_only_real_chases_ship():
    chosen = publish.choose_levels([summary('chase', 0.4), summary('held', 0.4, hold=0.2), summary('far', 0.4, close=900),
                                    dict(summary('unmeasured', 0.4), stats=dict(casual=dict(rate=0.4), random=dict(rate=0.05),
                                         oracle=dict(exact_start=True, arrival_s=10.0)))])
    assert [c['id'] for c in chosen] == ['chase']

def test_no_level_ships_that_catches_before_the_fan_can_act():
    chosen = publish.choose_levels([summary('calm', 0.4, early=0.05, start=150), summary('early', 0.4, early=0.06),
                                    summary('rim', 0.4, start=149), summary('inside', 0.4, start=-4),
                                    dict(summary('unmeasured', 0.4), stats=dict(summary('x', 0.4)['stats'], start_margin=None))])
    assert [c['id'] for c in chosen] == ['calm']

def test_chosen_levels_carry_what_the_daily_pick_reads():
    chosen = publish.choose_levels([summary('easy', 0.7)])
    assert (chosen[0]['casual'], chosen[0]['arrival'], chosen[0]['close_median']) == (0.7, 10.0, 150)

def test_index_refresh_adds_the_daily_fields_and_keeps_the_rest(tmp_path):
    (tmp_path / 'levels').mkdir()
    (tmp_path / 'levels' / 'easy.json').write_text(json.dumps(summary('easy', 0.62)))
    old = dict(levels=[dict(id='easy', tier=1, title='t', casual=0.7)], featured='g5', attract='g5')
    (tmp_path / 'index.json').write_text(json.dumps(old))
    publish.refresh_index(str(tmp_path))
    index = json.loads((tmp_path / 'index.json').read_text())
    assert index['levels'] == [dict(id='easy', tier=1, title='t', casual=0.62, arrival=10.0, route_min_gap_8s=None, close_median=150,
                                    start_gap_5s=None, start_gap_6s=None, end_sights_5s=None)]
    assert (index['featured'], index['attract']) == ('g5', 'g5')

def test_index_refresh_adds_the_arrow_rate_where_arrow_mjs_measured_it(tmp_path, monkeypatch):
    (tmp_path / 'levels').mkdir()
    for lid in ('easy', 'lost', 'new'):
        (tmp_path / 'levels' / ('%s.json' % lid)).write_text(json.dumps(summary(lid, 0.7)))
    (tmp_path / 'index.json').write_text(json.dumps(dict(levels=[dict(id=lid, tier=1) for lid in ('easy', 'lost', 'new')])))
    (tmp_path / 'arrow_rates.json').write_text(json.dumps({'easy': 1.0, 'lost': None, 'gone': 0.5}))
    monkeypatch.setattr(publish, 'ARROW_RATES', str(tmp_path / 'arrow_rates.json'))
    publish.refresh_index(str(tmp_path))
    levels = json.loads((tmp_path / 'index.json').read_text())['levels']
    assert [(c['id'], c.get('arrow_rate', 'unmeasured')) for c in levels] == [('easy', 1.0), ('lost', None), ('new', 'unmeasured')]

def test_index_refresh_adds_the_ghost_rate_where_arrow_mjs_measured_it(tmp_path, monkeypatch):
    (tmp_path / 'levels').mkdir()
    for lid in ('easy', 'lost', 'new'):
        (tmp_path / 'levels' / ('%s.json' % lid)).write_text(json.dumps(summary(lid, 0.7)))
    (tmp_path / 'index.json').write_text(json.dumps(dict(levels=[dict(id=lid, tier=1) for lid in ('easy', 'lost', 'new')])))
    (tmp_path / 'ghost_rates.json').write_text(json.dumps({'easy': 0.9, 'lost': None, 'gone': 0.5}))
    monkeypatch.setattr(publish, 'ARROW_RATES', str(tmp_path / 'none.json'))
    monkeypatch.setattr(publish, 'GHOST_RATES', str(tmp_path / 'ghost_rates.json'))
    publish.refresh_index(str(tmp_path))
    levels = json.loads((tmp_path / 'index.json').read_text())['levels']
    assert [(c['id'], c.get('ghost_rate', 'unmeasured')) for c in levels] == [('easy', 0.9), ('lost', None), ('new', 'unmeasured')]
    assert all('arrow_rate' not in c for c in levels)

def test_index_refresh_without_ghost_rates_leaves_them_out(tmp_path, monkeypatch):
    monkeypatch.setattr(publish, 'GHOST_RATES', str(tmp_path / 'none.json'))
    assert publish.ghost_rates() == {}

def test_index_refresh_without_arrow_rates_leaves_them_out(tmp_path, monkeypatch):
    monkeypatch.setattr(publish, 'ARROW_RATES', str(tmp_path / 'none.json'))
    assert publish.arrow_rates() == {}

def route_level(players, towers=()):
    """A made-up level: the route walks right from (5000, 5000) for 7 s (30 oracle moves of 7 frames)."""
    return dict(start=[5000, 5000], oracle_path=[[1, 0]] * 30, players=players, towers=list(towers))

def standing(x, y, team='enemy', alive=()):
    return dict(name='p', team=team, fan=False, samples=[[-1.0, x, y], [20.0, x, y]], alive=list(alive))

def test_route_min_gap_is_the_closest_sight_edge_in_the_first_8_s():
    # the route passes x = 6000 at 2.9 s, 1400 units from the enemy: 250 outside its 1150 sight
    assert publish.route_min_gap(route_level([standing(6000, 6400)])) == 250
    # an ally, a dead enemy and a tower that fell before the start do not count; an enemy tower does
    assert publish.route_min_gap(route_level([standing(6000, 5100, team='fan'), standing(6000, 5100, alive=[[0.0, False]])],
                                             [dict(x=6000, y=5100, team='enemy', falls=-1.0)])) is None
    assert publish.route_min_gap(route_level([], [dict(x=6000, y=6400, team='enemy', falls=None)])) == 300
    # only the first 8 s count: the route is at x 7415 by then, far from an enemy at x 12000
    assert publish.route_min_gap(route_level([standing(12000, 5000)])) == round(12000 - 7415 - 1150)
    assert publish.route_min_gap(dict(start=[0, 0], oracle_path=None, players=[], towers=[])) is None

def walking_to(x0, x1, y):
    """An enemy walking from (x0, y) at 0 s to (x1, y) at 10 s."""
    return dict(name='p', team='enemy', fan=False, samples=[[0.0, x0, y], [10.0, x1, y]], alive=[])

def test_start_gap_is_the_closest_sight_edge_to_the_start_standing_still_for_5_s():
    # standing: 1400 units away, 250 outside its sight; the route does not count
    assert publish.start_gap(route_level([standing(5000, 6400)])) == 250
    # walking toward the start, 100 units a second: by 5 s it is 2500 away, 1350 outside its sight
    assert publish.start_gap(route_level([walking_to(8000, 7000, 5000)])) == 1350
    # Task 56.7 (start_gap_6s): over 6 s it is 2400 away, 1250 outside its sight
    assert publish.start_gap(route_level([walking_to(8000, 7000, 5000)]), 6.0) == 1250
    # an enemy tower counts until it falls; an ally does not
    assert publish.start_gap(route_level([standing(5000, 5100, team='fan')], [dict(x=5000, y=6500, team='enemy', falls=None)])) == 400
    assert publish.start_gap(route_level([], [dict(x=5000, y=5100, team='enemy', falls=-1.0)])) is None
    # a summary without its start has none
    assert publish.start_gap(summary('easy', 0.7)) is None

def test_end_sights_counts_the_sights_within_800_of_the_routes_last_5_s():
    # the route's last 5 s run from x 5690 to 7415 along y 5000
    near = standing(7000, 6900)                                 # 1900 away: 750 outside its sight
    far = standing(7000, 7000)                                  # 850 outside
    early = standing(3500, 5000)                                # 350 outside at the start, 1040 by the last 5 s
    dead = standing(7000, 5500, alive=[[1.0, False]])
    ally = standing(7000, 5100, team='fan')
    towers = [dict(x=7400, y=6400, team='enemy', falls=None),    # 300 outside
              dict(x=7000, y=5100, team='enemy', falls=-1.0)]
    assert publish.end_sights(route_level([near, far, early, dead, ally], towers)) == 2
    assert publish.end_sights(route_level([far, early])) == 0
    assert publish.end_sights(dict(start=[0, 0], oracle_path=None, players=[], towers=[])) is None

def opener(lid, casual=0.7, hold=0.0, close=150, enemy_y=6400, arrival=10.0, early=0.0, start=1000):
    """A rookie level whose route passes enemy_y - 6150 units from an enemy's sight in its first 8 s (250 by default)."""
    L = dict(summary(lid, casual, hold=hold, close=close, early=early, start=start), **route_level([standing(6000, enemy_y)]))
    L['stats']['oracle']['arrival_s'] = arrival
    return L

def entry(lid, arrival=10.0, gap=250, close=150, casual=0.7):
    return dict(id=lid, tier=publish.tier_of(casual), casual=casual, arrival=arrival, route_min_gap_8s=gap, close_median=close)

@pytest.mark.parametrize('c, ok', [
    (entry('quick'), True), (entry('at-limits', arrival=20, gap=400, close=350), True),
    (entry('slow', arrival=20.1), False), (entry('far-route', gap=401), False), (entry('far-bot', close=351), False),
    (entry('no-route', gap=None), False), (entry('no-wins', close=None), False), (entry('pro', casual=0.5), False),
])
def test_an_opener_is_a_quick_rookie_level_with_a_near_miss(c, ok):
    assert publish.is_opener(c) == ok

def test_arrival_relaxes_a_second_at_a_time_until_six_openers():
    six = [entry('o-%d' % k) for k in range(publish.OPENERS_MIN)]
    assert publish.opener_arrival(six) == 20
    assert publish.opener_arrival(six[:5] + [entry('late', arrival=22.0)]) == 22
    assert publish.opener_arrival(six[:5] + [entry('late', arrival=21.5)]) == 22

def test_arrival_never_relaxes_past_24_s_nor_the_near_miss():
    assert publish.opener_arrival([entry('o-%d' % k, arrival=30.0) for k in range(9)]) == 24
    assert publish.opener_arrival([entry('o-%d' % k, close=360) for k in range(9)]) == 24

def test_openers_ship_on_hold_alone_while_fewer_than_six_chases_are_openers():
    chosen = publish.choose_levels([opener('chase'), opener('near', close=340, hold=0.1), opener('held', close=340, hold=0.11),
                                    opener('far-miss', close=340, enemy_y=7000), opener('far-bot', close=360),
                                    opener('late', close=340, arrival=23.5), opener('slow', close=340, arrival=24.5),
                                    opener('pro', casual=0.4, close=340)])
    # two openers at 20 s, three at 24 s: the limit relaxes to 24 s and both spare openers ship, nearest miss then id
    assert [c['id'] for c in chosen] == ['chase', 'late', 'near']
    assert all(publish.is_opener(c, 24) for c in chosen)

def test_no_opener_ships_on_hold_alone_once_six_chases_are_openers():
    chases = [opener('chase-%d' % k) for k in range(publish.OPENERS_MIN)]
    assert [c['id'] for c in publish.choose_levels(chases + [opener('near', close=340)])] == [L['id'] for L in chases]

def test_openers_by_hold_fill_up_to_six_nearest_miss_first():
    chosen = publish.choose_levels([opener('chase')] + [opener('near-%d' % k, close=340, enemy_y=6500 - 10 * k) for k in range(9)])
    assert [c['id'] for c in chosen] == ['chase'] + ['near-%d' % k for k in range(8, 3, -1)]

def test_an_opener_with_an_early_catch_never_ships():
    chosen = publish.choose_levels([opener('chase'), opener('rushed', early=0.2), opener('rim', start=100)])
    assert [c['id'] for c in chosen] == ['chase']

def test_tension_names_the_openers_that_ship_on_hold_alone():
    levels = [opener('chase'), opener('near', close=340)]
    lines = publish.opener_lines(publish.choose_levels(levels), {str(L['id']): L for L in levels})
    assert lines[0].endswith('arrival <= 24 s, route near miss <= 400 units in the first 8 s, casual close_median <= 350): 2 shipped, 1 through the chase gate')
    assert lines[1] == 'arrival relaxed from 20 s to 24 s: fewer than 6 openers at 23 s'
    assert lines[2] == 'FEWER THAN 6 OPENERS even at 24 s; the near miss is never relaxed'
    assert lines[4:] == ['  near']

def test_a_level_without_an_exact_start_oracle_win_is_never_chosen():
    assert publish.choose_levels([summary('lucky', 0.4, exact=False)]) == []

def test_featured_is_the_game5_level_nearest_a_quarter_casual_rate():
    levels = [game5('g5-a', 0.38), game5('g5-b', 0.27), game5('g5-c', 0.13), summary('other', 0.25)]
    assert publish.featured_pick(levels) == 'g5-b'

@pytest.mark.parametrize('level', [
    game5('too-easy', 0.41), game5('too-hard', 0.11),
    game5('random-walk-wins', 0.25, rnd=0.1),
    summary('other-game', 0.25),
])
def test_featured_rules_exclude(level):
    assert publish.featured_pick([level]) is None

def test_featured_never_lacks_an_exact_start():
    levels = [game5('jittered-only', 0.25, exact=False), game5('real', 0.38)]
    assert publish.featured_pick(levels) == 'real'
    assert publish.featured_pick([game5('jittered-only', 0.25, exact=False)]) is None

def test_override_must_have_an_exact_start():
    levels = [summary('ok', 0.4), summary('lucky', 0.4, exact=False)]
    assert publish.featured_pick(levels, 'ok') == 'ok'
    with pytest.raises(ValueError):
        publish.featured_pick(levels, 'lucky')
    with pytest.raises(ValueError):
        publish.featured_pick(levels, 'missing')

def test_index_moves_the_featured_level_out_of_the_tiers():
    levels = [summary('easy', 0.7), game5('g5', 0.25)]
    chosen = publish.choose_levels(levels)
    index = publish.build_index(chosen, publish.featured_pick(levels))
    assert index['featured'] == 'g5' and index['attract'] == 'g5'
    assert [c['id'] for c in index['levels']] == ['easy']

def test_index_without_a_featured_level_attracts_with_the_first_level():
    index = publish.build_index(publish.choose_levels([summary('easy', 0.7)]), None)
    assert index['featured'] is None and index['attract'] == 'easy'
    assert [c['id'] for c in index['levels']] == ['easy']
