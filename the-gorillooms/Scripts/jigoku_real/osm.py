"""Features for Jigokudani (Real) from the OpenStreetMap extract (© OpenStreetMap contributors, ODbL)."""
import math
import os
import xml.etree.ElementTree as ET

from .geo import to_local

# OSM building id -> kind (29 buildings; see the design doc's building table)
BUILDING_KINDS = {
    "1329292494": "gift_shop", "1329292493": "roof", "1329292492": "booth", "1329292491": "booth",
    "810065045": "hut", "810065046": "hut",
    "1329563828": "shelter",
    "810065047": "teahouse", "1328989775": "shed",
    "1328989776": "shed", "1328989773": "shed", "1328989772": "shed", "1328989774": "shed",
    "1328989770": "shed", "1328989771": "shed",
    "520803597": "korakukan", "520803596": "korakukan", "520803600": "korakukan", "1328989781": "korakukan",
    "1328989780": "korakukan", "1328989777": "korakukan", "1329264240": "korakukan", "1329264241": "korakukan",
    "520803598": "park", "1328989767": "park_hut",
    "520803601": "scenery", "1329513864": "scenery", "1329513865": "scenery", "1329513866": "scenery",
}

# path name -> OSM way ids, in walking order (each way is flipped as needed to join the previous one)
PATH_WAYS = {
    "trailhead_steps": ["197984430"],
    "trail": ["164552413", "775670203", "164409620", "775670202"],
    "steps55": ["520803599"],
    "ramp": ["810065050"],
    "pool_path": ["349795221"],
    "pool_bridge_w": ["1329264242"],
    "pool_bridge_stair": ["810065051"],
    "pool_bridge_e": ["520803594"],
    "pool_steps": ["1329264243"],
    "pool_far": ["520803593"],
    "riverbed_path": ["520803591"],
    "west_bridge": ["323410898"],
    "main_bridge": ["197984427"],
    "inn_steps": ["520803595"],
    "canal_bridge": ["1329563816"],
    "inn_path": ["164409579"],
    "geyser_path": ["1329409956", "1329409957"],
}
CANAL_WAYS = ["1329563818"]
# OSM river ways, upstream (east) to downstream (west)
RIVER_WAYS = ["60251257", "779777511", "60245324", "60247079"]

# Points from OSM nodes, Wikipedia and the aerial photo (design doc, "Points" table)
POINTS = {
    "start": (-1467.2, -176.5),
    "geyser": (-26.0, 13.0),          # between OSM (-30, 15) and Wikipedia (-18, 11); the aerial's steam plume
    "memorial": (-20.0, 7.0),
    "shrine_a": (-58.0, 19.0),
    "shrine_b": (-156.0, 19.0),
    "pool": (133.3, 59.0),
    "shelter_board": (-632.0, -24.0),
    "history_board": (-701.0, -39.0),
    "signpost_07": (-701.0, -41.0),
    "map_board": (-11.0, 1.0),
    "ticket": (-2.0, 12.0),
    "weir_a": (32.0, 84.0),
    "weir_pool": (103.0, 66.0),
}


def _read(raw_dir):
    nodes, ways = {}, {}
    for f in ("map.osm", "wide.osm"):
        root = ET.parse(os.path.join(raw_dir, f)).getroot()
        for n in root.findall("node"):
            nodes[n.get("id")] = to_local(float(n.get("lat")), float(n.get("lon")))
        for w in root.findall("way"):
            ways.setdefault(w.get("id"), [nd.get("ref") for nd in w.findall("nd")])
    return nodes, ways


def _poly(ids, nodes, ways):
    out = []
    for wid in ids:
        pts = [nodes[r] for r in ways[wid] if r in nodes]
        if out:
            if math.dist(out[-1], pts[-1]) < math.dist(out[-1], pts[0]):
                pts = pts[::-1]
            if math.dist(out[-1], pts[0]) < 0.5:
                pts = pts[1:]
        elif len(ids) > 1:
            nxt = [nodes[r] for r in ways[ids[1]] if r in nodes]
            if min(math.dist(pts[0], nxt[0]), math.dist(pts[0], nxt[-1])) < min(math.dist(pts[-1], nxt[0]), math.dist(pts[-1], nxt[-1])):
                pts = pts[::-1]
        out.extend(pts)
    return [(round(x, 2), round(y, 2)) for x, y in out]


def min_rect(pts):
    """Minimum-area rectangle over the polygon's edge angles -> (cx, cy, length, width, yaw_deg in [0, 180))."""
    best = None
    for k in range(len(pts) - 1):
        a = math.atan2(pts[k + 1][1] - pts[k][1], pts[k + 1][0] - pts[k][0])
        c, s = math.cos(a), math.sin(a)
        u = [x * c + y * s for x, y in pts]
        v = [-x * s + y * c for x, y in pts]
        area = (max(u) - min(u)) * (max(v) - min(v))
        if best is None or area < best[0]:
            best = (area, a, u, v)
    _, a, u, v = best
    cu, cv = (max(u) + min(u)) / 2, (max(v) + min(v)) / 2
    c, s = math.cos(a), math.sin(a)
    cx, cy = cu * c - cv * s, cu * s + cv * c
    L, W = max(u) - min(u), max(v) - min(v)
    if W > L:
        L, W, a = W, L, a + math.pi / 2
    return cx, cy, L, W, (math.degrees(a) + 180) % 180


def load_features(raw_dir):
    nodes, ways = _read(raw_dir)
    buildings = []
    for wid, kind in BUILDING_KINDS.items():
        cx, cy, L, W, yaw = min_rect([nodes[r] for r in ways[wid] if r in nodes])
        buildings.append({"id": wid, "kind": kind, "cx": round(cx, 2), "cy": round(cy, 2),
                          "length": round(L, 2), "width": round(W, 2), "yaw_deg": round(yaw, 1)})
    paths = {k: _poly(ids, nodes, ways) for k, ids in PATH_WAYS.items()}
    # the trail is joined to the trailhead steps: make sure it starts at their top
    t = paths["trail"]
    top = paths["trailhead_steps"][-1]
    if math.dist(t[-1], top) < math.dist(t[0], top):
        paths["trail"] = t[::-1]
    return {"buildings": buildings, "paths": paths, "canal": _poly(CANAL_WAYS, nodes, ways), "points": dict(POINTS),
            "river_osm": _poly(RIVER_WAYS, nodes, ways)}
