"""The wall rule the bots move by (lib.move) on tiny made-up rooms: a single arrow slides along a 45-degree wall,
a flat wall hit head on still stops the light, and the positions match the browser engine exactly
(tests/engine.test.ts checks the same numbers against web/src/engine.ts)."""
import numpy as np
import pytest
import lib

def room(cut=None):
    w = np.zeros((lib.NWC, lib.NWC), bool)      # [ix, iy], 100-unit cells
    w[20:80, 20:80] = True                       # x and y 2000..8000
    if cut is not None:
        i, j = np.meshgrid(np.arange(lib.NWC), np.arange(lib.NWC), indexing='ij')
        w &= cut(i, j)
    return w

def hold(w, start, heading, frames):
    lib.set_walk(w)
    P = np.array([start], float)
    H = np.array([heading], float); H /= np.linalg.norm(H)
    for _ in range(frames):
        P = lib.move(P, H)
    return P[0]

@pytest.fixture(autouse=True)
def no_walk_left_behind():
    yield
    lib.set_walk(None)

SLANTED = lambda i, j: j >= i - 30              # the floor ends along a 45-degree staircase: y = x - 3000

def test_one_arrow_slides_along_a_45_degree_wall():
    p = hold(room(SLANTED), (5000, 3000), (1, 0), 120)
    assert p[0] > 6100 and p[1] > 3100
    q = hold(room(SLANTED), (5000, 3000), (1, 0), 150)
    assert np.hypot(*(q - p)) > 150             # still moving, not stopped dead

def test_turns_toward_the_open_side():
    p = hold(room(lambda i, j: i + j <= 90), (5000, 3000), (1, 0), 120)
    assert p[0] > 6100 and p[1] < 2950

def test_a_flat_wall_head_on_still_stops_the_light():
    p = hold(room(lambda i, j: i < 61), (5000, 3000), (1, 0), 200)
    assert p[0] == pytest.approx(6092.5) and p[1] == 3000

def test_same_positions_as_the_browser_engine():
    assert hold(room(SLANTED), (5000, 3000), (1, 0), 120) == pytest.approx([6192.631727983645, 3138.23937572197], abs=1e-6)
    assert hold(room(SLANTED), (5000, 3000), (1, 0), 400) == pytest.approx([7594.475919754673, 4504.369676974358], abs=1e-6)

def test_standing_still_or_cornered_does_not_move():
    lib.set_walk(room())
    P = np.array([[5000.0, 5000.0], [2005.0, 2005.0]])
    H = np.array([[0.0, 0.0], [-1.0, -1.0]]) / [[1], [np.sqrt(2)]]
    assert (lib.move(P, H) == P).all()

def test_every_row_moves_on_its_own():
    lib.set_walk(room(SLANTED))
    P = np.array([[5000.0, 3000.0], [6095.0, 3000.0]])
    out = lib.move(P, np.array([[1.0, 0.0], [1.0, 0.0]]))
    assert out[0] == pytest.approx([5000 + lib.SPEED / lib.FPS, 3000])   # open floor: the straight step
    assert out[1][1] > 3000                                               # against the wall: turned up along it
