"""The oracle on a tiny made-up level (no GRID data): a square room split by a wall with a gap at each end.
One enemy paces in the south gap; a second one either walks away from the north gap or paces in it."""
import numpy as np
import pytest
import lib
import levels

DUR = 45
TIMES = np.arange(int(DUR * lib.FPS) + 1) / lib.FPS
START, GOAL = [2500.0, 5000.0], [7500.0, 5000.0]
NO_TOWERS = np.array([(-1e5, -1e5)], float)

def room():
    w = np.zeros((lib.NWC, lib.NWC), bool)     # [ix, iy], 100-unit cells
    w[20:80, 20:80] = True                      # the room: x and y 2000..8000
    w[48:52, 30:70] = False                     # the wall: x 4800..5200, y 3000..7000; gaps at y 2000..3000 and 7000..8000
    return w

def south_guard(t):
    return np.stack([5000 + 150 * np.sin(t), np.full_like(t, 2500)], 1)

def north_guard(t):
    return np.stack([5000 + 150 * np.sin(t), np.full_like(t, 7500)], 1)

def north_leaver(t):
    return np.stack([np.full_like(t, 5000), 7500 + 200 * t], 1)

def level(*tracks):
    E = np.stack([track(TIMES) for track in tracks], 1)
    return dict(times=TIMES, E=E, A=np.ones(E.shape[:2], bool), Tw=NO_TOWERS, goal=GOAL, start=START)

@pytest.fixture(autouse=True)
def walk():
    lib.set_walk(room())
    yield
    lib.set_walk(None)

@pytest.fixture
def open_level():
    return level(south_guard, north_leaver)

@pytest.fixture
def found(open_level):
    r = levels.shipped_oracle(open_level)
    assert r['winnable'] == 1 and r['path'], 'the north gap opens once the second enemy walks away'
    return r

@pytest.fixture
def route(found):
    return lib.replay(START, found['path'])

def test_finds_a_route_through_the_gap_that_opens(route):
    assert route[:, 1].max() > 7000            # went through the north gap
    assert route[-1, 0] > 5200                 # and came out past the wall

def test_reports_no_route_when_every_gap_is_watched():
    r = levels.shipped_oracle(level(south_guard, north_guard))
    assert r['winnable'] == 0
    assert r['path'] is None
    assert r['arrival'] is None

def test_route_never_steps_on_an_unwalkable_cell(route):
    assert lib.walkable(route).all()

def test_route_moves_the_same_under_the_game_wall_rule(found, route):
    # the shipped route never leans on a wall, so the game's slide rule (lib.move with the goal field and the step across
    # kept while the arrows stay the same, as engine.ts Run and rebot.py move the light) leaves it exactly as planned
    P = np.array([START], float); out = [P[0]]; F = lib.goal_field(GOAL); W = None; last = None
    for dx, dy in found['path']:
        H = np.array([[dx, dy]], float); n = np.hypot(dx, dy)
        if n:
            H /= n
        if (dx, dy) != last:
            W, last = None, (dx, dy)
        for _ in range(found['step_frames']):
            P, W = lib.move(P, H, W, F=F); out.append(P[0])
    assert np.array_equal(np.array(out), route)

def test_route_replayed_frame_by_frame_is_never_seen(route, open_level):
    assert len(route) <= len(TIMES)
    for f in range(len(route)):
        assert not lib.seen(route[f:f + 1], open_level['E'][f], open_level['A'][f], open_level['Tw'])[0], 'seen on frame %d' % f

def test_route_ends_inside_the_goal_ring(route):
    assert np.linalg.norm(route[-1] - GOAL) < lib.GOALR

def test_arrival_is_the_first_frame_inside_the_goal_ring():
    # 11.5 units a frame from 400 units out: inside 300 on frame 9
    assert lib.path_arrival([1000, 1000], [1400, 1000], [[1, 0], [1, 0]]) == pytest.approx(9 / lib.FPS)

def test_arrival_is_none_when_the_path_never_gets_there():
    assert lib.path_arrival([1000, 1000], [1400, 1000], [[0, 1]]) is None
    assert lib.path_arrival([1000, 1000], [1400, 1000], []) is None

@pytest.mark.parametrize('kind, word', [('slayBaron', 'the north boss'), ('slayDragon', 'a south beast'), ('slayElder', 'the elder beast'),
                                        ('slayThornboundAtakhan', 'the river titan'), ('destroyInhibitor', 'a base gate'),
                                        ('destroyFortifier', 'a base gate'), ('destroyNexus', 'the core')])
def test_event_lines_use_original_names(kind, word):
    assert levels.objword(kind) == word

def test_no_official_objective_name_is_ever_written():
    official = ('baron', 'dragon', 'drake', 'elder dragon', 'atakhan', 'inhibitor', 'fortifier', 'nexus', 'rift', 'void')
    for _, word in levels.OBJW:
        assert not any(o in word.lower() for o in official), word

def test_the_game_counts_arrival_no_later_than_the_search(found):
    # the search stops on a lattice step inside a tighter ring; the game's 300 ring can be entered a little earlier
    t = lib.path_arrival(START, GOAL, found['path'])
    assert found['arrival'] == pytest.approx(len(found['path']) * found['step_frames'] / lib.FPS)
    assert t is not None and t <= found['arrival'] + 1e-9
