"""The wall rule the bots move by (lib.move) on tiny made-up rooms: a single arrow slides along a 45-degree wall,
walks around plus shapes and blobs up to 4 cells across, slides out of a concave pocket, a flat or long wall hit head
on still stops the light, and the positions match the browser engine exactly (tests/engine.test.ts checks the same
numbers and cases against web/src/engine.ts)."""
import math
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
    P = np.array([start], float); W = None
    H = np.array([heading], float); H /= np.linalg.norm(H)
    for _ in range(frames):
        P, W = lib.move(P, H, W)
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
    assert hold(room(SLANTED), (5000, 3000), (1, 0), 120) == pytest.approx([6192.631727983645, 3192.1317279836453], abs=1e-6)
    assert hold(room(SLANTED), (5000, 3000), (1, 0), 400) == pytest.approx([7883.371103705607, 4802.371103705612], abs=1e-6)

def test_standing_still_or_cornered_does_not_move():
    lib.set_walk(room())
    P = np.array([[5000.0, 5000.0], [2005.0, 2005.0]])
    H = np.array([[0.0, 0.0], [-1.0, -1.0]]) / [[1], [np.sqrt(2)]]
    assert (lib.move(P, H)[0] == P).all()

def blob(i0, i1, j0, j1):
    """The room with walk cells i0..i1 x j0..j1 (inclusive) blocked."""
    return room(lambda i, j: ~((i >= i0) & (i <= i1) & (j >= j0) & (j <= j1)))

def frames_past(w, start, x, frames, heading=(1.0, 0.0)):
    """Frames of holding the heading until the light is past x (or -1); every frame on open floor, at most one step."""
    lib.set_walk(w)
    P = np.array([start], float); H = np.array([heading]); H /= np.linalg.norm(H); W = None
    for f in range(1, frames + 1):
        Q, W = lib.move(P, H, W)
        assert lib.walkable(Q)[0]
        assert np.hypot(*(Q[0] - P[0])) <= lib.SPEED / lib.FPS + 1e-9
        P = Q
        if P[0, 0] > x:
            return f
    return -1

def straight(a, b):
    """Frames an unblocked walk from x = a to past x = b takes."""
    return math.floor((b - a) / (lib.SPEED / lib.FPS)) + 1

def test_head_on_into_a_one_cell_blob_goes_around_it():
    w = blob(50, 50, 50, 50)                        # x, y 5000..5100; dead centre: both sides equally open
    assert 0 < frames_past(w, (4995, 5050), 5000, 20)
    assert 0 < frames_past(w, (4995, 5050), 5100, 40)

def test_head_on_into_a_two_cell_blob_goes_around_it():
    w = blob(50, 51, 50, 51)                        # x, y 5000..5200
    assert 0 < frames_past(w, (4995, 5100), 5000, 20)
    assert 0 < frames_past(w, (4995, 5100), 5200, 40)

PLUS = room(lambda i, j: ~(((i >= 49) & (i <= 51) & (j == 50)) | ((i == 50) & (j >= 49) & (j <= 51))))   # x, y 4900..5200

def test_head_on_into_a_3_cell_plus_goes_around_it():
    assert 0 < frames_past(PLUS, (4895, 5050), 5200, straight(4895, 5200) + 30)   # dead centre on the arm
    assert 0 < frames_past(PLUS, (4895, 5080), 5200, straight(4895, 5200) + 30)

def test_head_on_into_a_4_cell_blob_goes_around_it():
    w = blob(50, 53, 48, 51)                        # x 5000..5400, y 4800..5200
    assert 0 < frames_past(w, (4995, 5000), 5400, straight(4995, 5400) + 30)   # dead centre: a tie, never dithers
    assert 0 < frames_past(w, (4995, 4850), 5400, straight(4995, 5400) + 30)

POCKET = room(lambda i, j: ~(((j == 55) & (i >= 48) & (i <= 52)) | (((i == 48) | (i == 52)) & (j >= 52) & (j <= 55))))
# a pocket open to the south: inside x 4900..5200, y 5200..5500

def test_diagonal_into_a_concave_pocket_slides_out_along_the_open_axis():
    assert 0 < frames_past(POCKET, (5150, 5450), 5300, 80, heading=(1.0, 1.0))

U = room(lambda i, j: ~((((j == 48) | (j == 52)) & (i >= 48) & (i <= 52)) | ((i == 52) & (j >= 48) & (j <= 52))))
# a U open to the west: inside x 4800..5200, y 4900..5200

def test_right_into_a_3_cell_wide_dead_end_backs_out_and_goes_over_it():
    assert 0 < frames_past(U, (5150, 5050), 5300, 150)
    assert 0 < frames_past(U, (5150, 5150), 5300, 150)

def test_diagonal_into_a_concave_corner_moves_along_the_open_axis():
    w = room(lambda i, j: ~((i == 50) & (j >= 40) & (j <= 60)) & ~((j == 40) & (i >= 30) & (i <= 50)))   # corner at (5000, 4100)
    p = hold(w, (4995, 4500), (1, -1), 20)
    assert p[0] == 4995 and p[1] == pytest.approx(4500 - 20 * lib.SPEED / lib.FPS, abs=1e-6)
    q = hold(w, (4995, 4500), (1, -1), 80)
    assert lib.walkable(q[None])[0] and q[0] == 4995 and q[1] >= 4100

def test_straight_into_a_long_wall_does_not_go_through():
    p = hold(blob(50, 50, 30, 70), (4995, 5000), (1, 0), 200)   # x 5000..5100, y 3000..7100: no way around within reach
    assert (p == [4995, 5000]).all()

def test_every_row_moves_on_its_own():
    lib.set_walk(room(SLANTED))
    P = np.array([[5000.0, 3000.0], [6095.0, 3000.0]])
    out, _ = lib.move(P, np.array([[1.0, 0.0], [1.0, 0.0]]))
    assert out[0] == pytest.approx([5000 + lib.SPEED / lib.FPS, 3000])   # open floor: the straight step
    assert out[1][1] > 3000                                               # against the wall: turned up along it
