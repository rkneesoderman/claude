"""Jigokudani layout, shared by the mesh and level scripts (plain Python, no unreal). Units: cm. X runs down the
valley (west -> east), Y is across it (north positive), Z up. The Yokoyu river winds along the valley floor.

Walk (from the user's references): the bus drops you on the snowy road at the west end -> the wooden entrance hut
(you start in its front room) -> a trodden path cut into the north slope, snow banked high on the uphill side and a
fence on the river side, runs down east -> the monkey-bath terrace: a railed viewing ledge over the stone-walled
hot pool on the river bank -> a wooden bridge slopes over the river -> Korakukan, the old wooden inn on a dry-stone
wall on the south bank, its outdoor bath down by the water and the geyser steaming just past it."""
import math

X0, X1, Y0, Y1 = -9000.0, 26000.0, -9000.0, 9000.0
RW = 450.0                  # half width of the river channel
WATER_Z = 40.0
BANK = RW + 150.0           # the rocky strip either side of the water

def lerp_table(x, xs, vs):
    if x <= xs[0]: return vs[0]
    for i in range(1, len(xs)):
        if x <= xs[i]:
            t = (x - xs[i - 1]) / (xs[i] - xs[i - 1]); t = t * t * (3 - 2 * t)
            return vs[i - 1] + (vs[i] - vs[i - 1]) * t
    return vs[-1]

def river_y(x):
    return 260.0 * math.sin(x / 4200.0) + 170.0 * math.sin(x / 1900.0 + 1.0)

def river_yaw(x):
    e = 50.0; return math.degrees(math.atan2(river_y(x + e) - river_y(x - e), 2 * e))

# the north path: height, distance from the river centre, half width of the flat band
PX = [-9000, -2000, 1500, 6000, 10000, 13500, 14500, 17500, 18800, 21000, 22500]
PZ = [1300, 1300, 1300, 900, 600, 380, 380, 380, 380, 380, 380]
PD = [3600, 3600, 3400, 2600, 1900, 1600, 1900, 1900, 1400, 1300, 1300]
PW = [500, 900, 300, 250, 250, 400, 500, 500, 350, 220, 0]
def path_z(x): return lerp_table(x, PX, PZ)
def path_d(x): return lerp_table(x, PX, PD)
def path_w(x): return lerp_table(x, PX, PW)

HUT = (0.0, 3400.0)                      # entrance hut: x, distance north of the river
BATH = (15600.0, 14800.0, 16400.0)       # monkey pool centre x and the shelf's x range
BATH_Z = 140.0                           # the shelf the pool stands on
# Korakukan, west to east along the south bank (from the user's photos and their corrections): the steep
# stair-bridge up to the terrace, the lower wing built into the wall, the middle wing, the main inn on its high
# dry-stone wall (the geyser across the river from it), the main bridge from the north path, the far wing, then
# the flat footbridge and the rotenburo with its wooden bathhouse on a wide low ledge
BRIDGE_X = 20900.0                       # the main bridge
STAIR_BRIDGE_X = 18150.0                 # the steep stair-bridge from the north bank up to the terrace
FOOTBRIDGE_X = 22150.0                   # the flat footbridge at river level, to the rotenburo ledge
KZ = 520.0                               # Korakukan's terrace
KX = (16500.0, 24300.0)                  # terrace x range
KE = (1000.0, 3400.0)                    # terrace from/to distance south of the river (east of the ledge)
LOWERWING = (18150.0, 18960.0, 1600.0)    # the ground is dug out under the lower wing's bath (x from/to, distance south)
KWALL = 800.0                            # foot of the dry-stone wall (distance south, east of the ledge)
LEDGE = (22000.0, 22350.0, 1100.0)       # east of the inn the low ledge widens by 1100 (x 22000 -> 22350) for the rotenburo
OUTBATH = (22800.0, 950.0)               # the rotenburo: x, distance south
GEYSER = (19750.0, -700.0)               # on the north bank, across the river from the inn (negative = north)

def kwall(x):
    """Distance south of the river where the dry-stone wall starts to rise."""
    return KWALL + LEDGE[2] * ease((x - LEDGE[0]) / (LEDGE[1] - LEDGE[0]))

def ke0(x):
    """Distance south where the terrace (KZ) starts."""
    return kwall(x) + (KE[0] - KWALL)

def noise(x, y):
    return (math.sin(x / 730.0 + math.sin(y / 510.0)) * 0.5 + math.sin(y / 390.0 + x / 1170.0) * 0.35
            + math.sin((x + y) / 233.0) * 0.15)

def ease(t):
    t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)

def height(x, y):
    d = y - river_y(x)
    a = abs(d)
    if a < RW: return -40.0 + 40.0 * (a / RW) ** 2
    if a < BANK: return (a - RW) / 150.0 * 20.0 + noise(x, y) * 6.0
    if d > 0:     # north side: down from the path band to the river, the band, then steep snow above
        P, D, W = path_z(x), path_d(x), path_w(x)
        lo, hi = D - W, D + W
        if W > 1.0 and a < lo:
            h = 20.0 + (P - 20.0) * ease((a - BANK) / max(lo - BANK, 1.0))
            if BATH[1] <= x <= BATH[2]:     # the flat shelf the monkey pool stands on, a 2.4 m terrace wall above it
                edge = ease(min((x - BATH[1]) / 300.0, (BATH[2] - x) / 300.0))
                shelf = 20.0 + (BATH_Z - 20.0) * ease((a - BANK) / 120.0)
                shelf += (P - shelf) * ease((a - (lo - 260.0)) / 260.0)
                h = h + (shelf - h) * edge
            return h
        if W > 1.0 and a <= hi: return P
        base = P if W > 1.0 else 20.0 + (a - BANK) * 0.75
        over = (a - hi) if W > 1.0 else 0.0
        return base + over * 0.85 + noise(x, y) * 120.0 * min(1.0, over / 600.0 if W > 1.0 else (a - BANK) / 800.0)
    # south side
    if KX[0] <= x <= KX[1]:
        edge = min(1.0, (x - KX[0]) / 400.0, (KX[1] - x) / 400.0)
        slope = 20.0 + (a - BANK) * 0.75 + noise(x, y) * 120.0 * min(1.0, (a - BANK) / 800.0)
        kw, k0 = kwall(x), ke0(x)
        if a < kw: flat = 20.0
        elif a < k0: flat = 20.0 + (KZ - 20.0) * ease((a - kw) / (k0 - kw))
        elif a < KE[1]: flat = KZ
        else: flat = KZ + (a - KE[1]) * 0.85 + noise(x, y) * 120.0 * min(1.0, (a - KE[1]) / 600.0)
        if LOWERWING[0] < x < LOWERWING[1] and a < LOWERWING[2]: flat = 20.0   # under the double-height bath
        return flat * edge + slope * (1 - edge)
    return 20.0 + (a - BANK) * 0.75 + noise(x, y) * 120.0 * min(1.0, (a - BANK) / 800.0)

def to_world(x, d):
    """A point 'd' cm north of the river centre at valley position x."""
    return x, river_y(x) + d

def zone(x, y):
    d = y - river_y(x); a = abs(d)
    if a < BANK + 100: return "river"
    if d > 0:
        lo, hi = path_d(x) - path_w(x), path_d(x) + path_w(x)
        if path_w(x) > 1.0 and lo - 300 < a < hi + 250: return "path"
        if BATH[1] - 300 <= x <= BATH[2] + 300 and a < hi + 250: return "bath"
    else:
        if KX[0] - 300 <= x <= KX[1] + 300 and a < KE[1] + 300: return "inn"
        if abs(x - GEYSER[0]) < 900 and a < 1500: return "geyser"
    if abs(x - BRIDGE_X) < 500 and a < 2200: return "bridge"
    return "slope"
