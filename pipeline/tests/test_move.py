"""The wall rule the bots move by (lib.move) on tiny made-up rooms: a single arrow slides along a 45-degree wall,
walks around plus shapes and blobs up to 4 cells across, slides out of a concave pocket, a flat or long wall hit head
on still stops the light without a goal field, and with the level's goal_field (Task 18) a long wall hit head on slides
toward the goal, and one pressed into the long flat top of a block slides toward the top's end nearer the goal (Task
43.1); the positions match the browser engine exactly (tests/engine.test.ts checks the same numbers and cases against
web/src/engine.ts)."""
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

def test_a_diagonal_onto_a_narrow_block_goes_over_its_short_end():
    # Task 21: the axis part that gains more along the diagonal first; tests/engine.test.ts 'diagonals slide' checks the same case
    p = hold(blob(51, 52, 40, 60), (5305, 6105), (-1, -1), 60)
    assert p[0] < 5100 and p[1] < 6000
    assert p == pytest.approx([4756.467424686916, 5763.467424686916], abs=1e-6)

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

def test_diagonal_into_the_inner_corner_of_a_plus_bends_past_it():
    # Task 22: never under one cell (100 units) further in 0.5 s; tests/engine.test.ts checks the same case and numbers
    lib.set_walk(PLUS)
    H = np.array([[1.0, 1.0]]) / math.sqrt(2)
    for start in [(4700, 4740), (4800, 4840), (4850, 4900), (4600, 4650)]:
        P = np.array([start], float); W = None; trail = [P[0]]
        for _ in range(90):
            P, W = lib.move(P, H, W)
            assert lib.walkable(P)[0]
            trail.append(P[0])
        t = np.array(trail)
        assert (np.linalg.norm(t[15:] - t[:-15], axis=1) >= 100).all(), start
    assert hold(PLUS, (4700, 4740), (1, 1), 60) == pytest.approx([5258.637391362149, 5057.137391362149], abs=1e-6)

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

ST = lib.SPEED / lib.FPS
TURN = ST * math.sqrt(0.5)

def trail_to(w, start, heading, frames, goal, was=None):
    """Every position of holding the heading with the goal field of goal, as engine.ts Run moves the light (was: the
    step across it took the frame before, None for none)."""
    lib.set_walk(w)
    F = lib.goal_field(goal)
    P = np.array([start], float); W = None if was is None else np.array([was], float)
    H = np.array([heading], float); H /= np.linalg.norm(H)
    out = [P[0]]
    for _ in range(frames):
        Q, W = lib.move(P, H, W, F=F)
        assert lib.walkable(Q)[0]
        assert np.hypot(*(Q[0] - P[0])) <= ST + 1e-9
        P = Q; out.append(P[0])
    return np.array(out)

def test_long_wall_with_the_goal_to_one_side_slides_toward_it_and_gets_round():
    t = trail_to(blob(50, 50, 30, 70), (4995, 5000), (1, 0), 260, (6000, 7300))   # x 5000..5100, y 3000..7100
    assert (t[t[:, 1] < 7100, 0] == 4995).all()                                   # never through the wall
    assert (np.diff(t[:184, 1]) > 0).all()                                        # up, toward the goal side
    assert (np.linalg.norm(t - [6000, 7300], axis=1) < lib.GOALR).any()           # and on into the goal ring

def test_long_wall_with_the_goal_straight_behind_picks_the_shorter_side():
    t = trail_to(blob(50, 50, 30, 60), (4995, 5000), (1, 0), 200, (7000, 5000))   # y 3000..6100: north is nearer
    assert t[95] == pytest.approx([4995, 5000 + 95 * ST], abs=1e-9)
    assert t[96] == pytest.approx([4995 + TURN, 6092.5 + TURN], abs=1e-9)        # round the end by the 45-degree turn
    assert t[200] == pytest.approx([4995 + TURN + 104 * ST, 6092.5 + TURN], abs=1e-9)
    s = trail_to(blob(50, 50, 30, 60), (4995, 4000), (1, 0), 150, (7000, 4000))   # south is nearer from here
    assert s[60][0] == 4995 and s[60][1] < 4000
    assert s[150][0] > 5100 and s[150][1] < 3000

# The wall's cells 30..70 and the light's cell 50 are symmetric about y = 5050, so a goal ring centred on y = 5050 makes
# both ways round equally long (with the goal at y = 5000 the south way is a cell shorter, and the light rightly goes
# down). The tie rule: last frame's side, else the left of the arrow (up for right).
def test_long_wall_at_equal_ways_goes_left_without_a_side():
    t = trail_to(blob(50, 50, 30, 70), (4995, 5000), (1, 0), 300, (7500, 5050))
    assert (t[:151, 0] == 4995).all() and np.diff(t[:151, 1]) == pytest.approx(np.full(150, ST))   # a tie: left (up)
    assert t[300][0] > 5100 and t[300][1] > 7100

def test_long_wall_at_equal_ways_keeps_last_frames_side():
    t = trail_to(blob(50, 50, 30, 70), (4995, 5000), (1, 0), 300, (7500, 5050), was=(0.0, -1.0))
    assert (t[:151, 0] == 4995).all() and np.diff(t[:151, 1]) == pytest.approx(np.full(150, -ST))  # a tie: right (down), kept
    assert t[300][0] > 5100 and t[300][1] < 3000

def test_a_flat_wall_pushed_away_from_the_goal_still_stops_the_light():
    t = trail_to(room(lambda i, j: i < 61), (5000, 3000), (1, 0), 200, (2500, 3000))
    assert t[-1] == pytest.approx([6092.5, 3000])

# Task 43.1: a block x 4000..6100 rising from the room's south wall to a flat top at y = 5000, the goal north of it, so
# the walking distance along the top is lowest straight above the light and neither side of a head-on push falls
FLAT_TOP = blob(40, 60, 20, 49)

def test_down_into_a_flat_top_slides_to_the_end_nearer_the_goal():
    t = trail_to(FLAT_TOP, (4700, 5300), (0, -1), 240, (4500, 7000))
    assert t[30] == pytest.approx([4654, 5001], abs=1e-9)
    assert t[60] == pytest.approx([4309, 5001], abs=1e-9)                     # west, the nearer end
    assert t[90] == pytest.approx([3998.5, 4966.5], abs=1e-9)                 # round it, and on down
    assert t[240] == pytest.approx([3998.5, 3241.5], abs=1e-9)

def test_down_into_the_middle_of_a_flat_top_goes_left_of_the_arrow():
    t = trail_to(FLAT_TOP, (5050, 5300), (0, -1), 240, (5050, 7000))           # both ends equally far: a tie
    assert t[60] == pytest.approx([5441, 5001], abs=1e-9)                     # left of Down is east
    assert t[120] == pytest.approx([6104.631727983645, 4969.868272016355], abs=1e-9)
    assert t[240] == pytest.approx([6104.631727983645, 3589.868272016355], abs=1e-9)

def test_goal_field_values_match_the_browser_engine():
    lib.set_walk(room())
    F = lib.goal_field((5050, 5050))
    assert lib.field_at(F, 5050, 5050) == 0 and lib.field_at(F, 5250, 5050) == 0
    assert lib.field_at(F, 5550, 5050) == 30 and lib.field_at(F, 5550, 5550) == 42
    assert lib.field_at(F, 1000, 1000) == math.inf
    lib.set_walk(room(lambda i, j: ~((i == 50) & (j <= 60))))
    F = lib.goal_field((6050, 5050))
    assert lib.field_at(F, 4950, 5050) > lib.field_at(F, 4950, 5150)
    assert lib.field_at(F, 4950, 6050) == lib.field_at(F, 4950, 6150) + 10     # round the end, not across its corner

def test_every_row_moves_on_its_own():
    lib.set_walk(room(SLANTED))
    P = np.array([[5000.0, 3000.0], [6095.0, 3000.0]])
    out, _ = lib.move(P, np.array([[1.0, 0.0], [1.0, 0.0]]))
    assert out[0] == pytest.approx([5000 + lib.SPEED / lib.FPS, 3000])   # open floor: the straight step
    assert out[1][1] > 3000                                               # against the wall: turned up along it
