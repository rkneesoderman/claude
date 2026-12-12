"""Build Jigokudani (Real)'s data: python -m jigoku_real.prep  (run from Scripts/)

Writes Scripts/jigoku_real_data/{heights.bin, heights.json, layout.json} and the preview renders in
docs/jigokudani-reference/.
"""
import json
import math
import os

import numpy as np

from . import geo, osm, scatter, terrain

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPTS = os.path.dirname(HERE)
RAW = os.path.join(SCRIPTS, "jigoku_real_raw")
OUT = os.path.join(SCRIPTS, "jigoku_real_data")
DOCS = os.path.join(os.path.dirname(SCRIPTS), "docs", "jigokudani-reference")

ATTRIBUTION = ("Map data © OpenStreetMap contributors, ODbL (openstreetmap.org/copyright). "
               "Elevation: 国土地理院 (Geospatial Information Authority of Japan) DEM5A/DEM10B tiles.")
STEPS = set(terrain.STEPS)
BRIDGES = {"pool_bridge_w", "pool_bridge_stair", "pool_bridge_e", "west_bridge", "main_bridge", "canal_bridge"}


def _r(v, n=3):
    return round(float(v), n)


def build(raw=RAW):
    dem = geo.Dem.load(os.path.join(raw, "dem.npz"))
    feats = osm.load_features(raw)
    river = terrain.river_centreline(dem, feats)
    grid = terrain.build_grid(dem, feats, river)
    sc = scatter.scatter(grid, feats, river)
    paths = {}
    for name, poly in feats["paths"].items():
        w = terrain.PATH_WIDTH[name]
        if name in grid.profiles:
            pts, kind = [list(p) for p in grid.profiles[name]], "walk"
        else:
            kind = "steps" if name in STEPS else "bridge"
            za, zb = grid.h(*poly[0]), grid.h(*poly[-1])
            L = sum(math.dist(a, b) for a, b in zip(poly, poly[1:])) or 1.0
            acc, pts = 0.0, []
            for i, p in enumerate(poly):
                if i:
                    acc += math.dist(poly[i - 1], p)
                pts.append([p[0], p[1], _r(za + (zb - za) * acc / L)])
        paths[name] = {"kind": kind, "width": w, "pts": pts}
    pg = feats["pool_ground"]
    lay = {
        "attribution": ATTRIBUTION,
        "origin": {"lat": geo.LAT0, "lon": geo.LON0, "unreal": "X = x*100, Y = -y*100, Z = (elev - 800 m)*100"},
        "box": {"x0": scatter.BOX[0], "x1": scatter.BOX[1], "y0": scatter.BOX[2], "y1": scatter.BOX[3]},
        "river": [list(p) for p in river],
        "buildings": feats["buildings"],
        "paths": paths,
        "canal": [[x, y, _r(grid.h(x, y))] for x, y in feats["canal"]],
        "points": {k: [x, y, _r(grid.h(x, y))] for k, (x, y) in feats["points"].items()},
        "pool": {"x": feats["points"]["pool"][0], "y": feats["points"]["pool"][1], "yaw": 156.0, "rx": 5.7, "ry": 3.05,
                 "ground_z": _r(pg), "water_z": _r(pg - 0.25), "floor_z": _r(pg - 1.1)},
        "trees": [list(t) for t in sc["trees"]],
        "rocks": [list(t) for t in sc["rocks"]],
        "monkeys": [list(t) for t in sc["monkeys"]],
        "snacks": [list(t) for t in sc["snacks"]],
        "signs": sc["signs"],
    }
    return grid, lay


def preview(grid, lay, out_dir):
    from PIL import Image, ImageDraw
    z = grid.z.astype(float)
    gy, gx = np.gradient(z, grid.d)
    sl = np.arctan(np.hypot(gx, gy))
    asp = np.arctan2(-gx, gy)
    az, alt = math.radians(315), math.radians(45)
    hs = np.clip(np.sin(alt) * np.cos(sl) + np.cos(alt) * np.sin(sl) * np.cos(az - asp), 0, 1)
    img = Image.fromarray((hs[::-1] * 200 + 40).astype(np.uint8)).convert("RGB")
    S = 2
    img = img.resize((img.width * S, img.height * S))
    dr = ImageDraw.Draw(img)

    def P(x, y):
        return ((x - grid.x0) / grid.d * S, (grid.ny - 1 - (y - grid.y0) / grid.d) * S)

    for t in lay["trees"][::2]:
        x, y = P(t[0], t[1])
        dr.point((x, y), fill=(40, 110, 50) if t[3] == "cedar" else (150, 120, 90))
    dr.line([P(p[0], p[1]) for p in lay["river"]], fill=(60, 140, 230), width=4)
    b = lay["box"]
    dr.rectangle([P(b["x0"], b["y1"]), P(b["x1"], b["y0"])], outline=(255, 255, 255))
    col = {"walk": (240, 220, 120), "steps": (255, 140, 0), "bridge": (230, 60, 60)}
    for p in lay["paths"].values():
        dr.line([P(q[0], q[1]) for q in p["pts"]], fill=col[p["kind"]], width=2)
    for bl in lay["buildings"]:
        a = math.radians(bl["yaw_deg"])
        c, s = math.cos(a), math.sin(a)
        L, W = bl["length"] / 2, bl["width"] / 2
        dr.polygon([P(bl["cx"] + u * c - v * s, bl["cy"] + u * s + v * c) for u, v in ((-L, -W), (L, -W), (L, W), (-L, W))],
                   fill=(20, 20, 20), outline=(255, 255, 255))
    for m in lay["monkeys"]:
        x, y = P(m[0], m[1])
        dr.ellipse([x - 1, y - 1, x + 1, y + 1], fill=(255, 120, 160))
    for sn in lay["snacks"]:
        x, y = P(sn[0], sn[1])
        dr.ellipse([x - 4, y - 4, x + 4, y + 4], outline=(255, 255, 0), width=2)
    for g in lay["signs"]:
        x, y = P(g["x"], g["y"])
        dr.rectangle([x - 2, y - 2, x + 2, y + 2], fill=(0, 255, 255))
    dr.text((8, img.height - 18), lay["attribution"][:150], fill=(255, 255, 255))
    img.save(os.path.join(out_dir, "preview_top.png"))
    # core close-up
    x0, y0 = P(-200, 110)
    x1, y1 = P(170, -50)
    img.crop((int(x0), int(y0), int(x1), int(y1))).resize((int(x1 - x0) * 2, int(y1 - y0) * 2), Image.NEAREST) \
        .save(os.path.join(out_dir, "preview_core.png"))

    # trail height profile, from the entrance to the pool
    order = ["trailhead_steps", "trail"]
    pts = []
    for n in order:
        pts += lay["paths"][n]["pts"]
    s = [0.0]
    for a, b2 in zip(pts, pts[1:]):
        s.append(s[-1] + math.dist(a[:2], b2[:2]))
    W_, H_ = 1200, 360
    im = Image.new("RGB", (W_, H_), (250, 250, 250))
    d2 = ImageDraw.Draw(im)
    zs = [p[2] for p in pts]
    lo, hi = min(zs) - 5, max(zs) + 5
    d2.line([(20 + v / s[-1] * (W_ - 40), H_ - 20 - (z_ - lo) / (hi - lo) * (H_ - 40)) for v, z_ in zip(s, zs)],
            fill=(30, 90, 160), width=2)
    for g in lay["signs"]:
        if g["kind"] == "board":
            k = min(range(len(pts)), key=lambda i: math.dist(pts[i][:2], (g["x"], g["y"])))
            X = 20 + s[k] / s[-1] * (W_ - 40)
            d2.line([(X, 20), (X, H_ - 20)], fill=(200, 120, 0))
            d2.text((X + 3, 22), g["name"][-1], fill=(0, 0, 0))
    d2.text((24, 4), "Trail profile: %.0f m, %.1f -> %.1f m" % (s[-1], zs[0], zs[-1]), fill=(0, 0, 0))
    im.save(os.path.join(out_dir, "preview_profile.png"))


def main(out_dir=OUT, preview_dir=DOCS):
    grid, lay = build()
    terrain.write_grid(grid, out_dir)
    with open(os.path.join(out_dir, "layout.json"), "w", encoding="utf-8") as f:
        json.dump(lay, f, ensure_ascii=False, separators=(",", ":"))
    os.makedirs(preview_dir, exist_ok=True)
    preview(grid, lay, preview_dir)
    print("trees %d, rocks %d, monkeys %d, buildings %d -> %s" % (len(lay["trees"]), len(lay["rocks"]),
                                                                  len(lay["monkeys"]), len(lay["buildings"]), out_dir))


if __name__ == "__main__":
    main()
