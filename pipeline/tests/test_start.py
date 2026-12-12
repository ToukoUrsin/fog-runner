"""Task 24 on made-up levels (no GRID data): the start margin (standing still on the start for 2 s) and the share of
the casual bot's runs caught in the first 3 s."""
import numpy as np
import pytest
import lib
from test_levels import room, south_guard, north_leaver, level, START

@pytest.fixture(autouse=True)
def walk():
    lib.set_walk(room())
    yield
    lib.set_walk(None)

def still(dx):
    return lambda t: np.stack([np.full_like(t, START[0] + dx), np.full_like(t, START[1])], 1)

def toward_start(dx, speed):
    """From dx units east of the start, walking west through it at speed units a second."""
    return lambda t: np.stack([START[0] + dx - speed * t, np.full_like(t, START[1])], 1)

def test_a_standing_enemy_leaves_its_distance_less_the_sight_radius():
    assert lib.start_margin(level(still(1500))) == round(1500 - lib.RC)

def test_counts_only_the_first_two_seconds():
    # at 200 units a second from 2000 units out: 1600 out at 2 s, inside the sight later
    assert lib.start_margin(level(toward_start(2000, 200))) == round(1600 - lib.RC)

def test_a_dead_enemy_sees_nothing():
    lv = level(still(1200), still(3000))
    lv['A'][:, 0] = False
    assert lib.start_margin(lv) == round(3000 - lib.RC)

def test_nothing_to_see_the_start_gives_none():
    lv = dict(level(still(1200)), Tf=np.array([0.0]))      # the made-up levels' one tower is off the map; fallen here
    lv['A'][:] = False
    assert lib.start_margin(lv) is None

def test_a_tower_counts_until_it_falls():
    lv = dict(level(still(4000)), Tw=np.array([[START[0], START[1] + 1300]], float))
    assert lib.start_margin(lv) == round(1300 - lib.RT)
    assert lib.start_margin(dict(lv, Tf=np.array([0.0]))) == round(4000 - lib.RC)

def test_a_start_inside_a_sight_is_negative():
    assert lib.start_margin(level(toward_start(1400, 300))) == round(800 - lib.RC)

def test_an_enemy_rushing_the_start_catches_every_run_early():
    r = lib.sim('greedy', level(toward_start(lib.RC + 400, 1000)), 20, 1)
    assert r['early'] == 1.0

def test_enemies_far_from_the_start_catch_no_run_early():
    r = lib.sim('greedy', level(south_guard, north_leaver), 20, 1)
    assert r['early'] == 0.0
