"""The grip test: the learned walk on slippery to grippy floors, 40 tries each he never practised on. Writes ../RESULTS.json."""
import json, os, pathlib
os.environ["OMP_NUM_THREADS"] = "1"
from multiprocessing import Pool
import numpy as np
from monkey import BARE, PADS
from walk import rollout, spot

HERE = pathlib.Path(__file__).parent
FLOORS = [0.1, 0.2, BARE, 0.6, PADS, 1.3]
SHOVES = [0.2, 0.3, 0.4, 0.5]
P = np.array(list(json.loads((HERE / "walk.json").read_text())["walk"].values()))


def trip(a): return rollout(P, a[0], 14, a[1], goal=spot(a[1]))
def shoved(a): return rollout(P, a[0], 5, a[1], shove=a[2])["fell"]


if __name__ == "__main__":
    out = dict(floors={}, shoves={})
    with Pool() as pool:
        for g in FLOORS:
            R = pool.map(trip, [(g, s) for s in range(900, 940)]); mean = lambda k: float(np.mean([r[k] for r in R]))
            there = [r["when"] for r in R if r["arrived"]]
            o = out["floors"][str(g)] = dict(arrived=mean("arrived"), seconds=float(np.mean(there)) if there else None, **{k: mean(k) for k in ("fell", "head_up", "clear", "one_hand", "roll", "pitch", "twist", "bob", "shake", "torque", "tilt", "swing", "speed")})
            print(f"friction {g}: " + "  ".join(f"{k} {v:.2f}" for k, v in o.items() if v is not None))
        for v in SHOVES:
            out["shoves"][str(v)] = float(np.mean(pool.map(shoved, [(g, s, v) for g in (BARE, PADS) for s in range(20)])))
            print(f"shoved every second at {v} m/s: fell {out['shoves'][str(v)]:.0%}")
    F = HERE.parent / "RESULTS.json"; F.write_text(json.dumps({**json.loads(F.read_text()), **out}, indent=1))
