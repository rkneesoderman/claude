"""Balancing on your moving, tilting hand (VR). Nothing holds him: he only has his reflexes and quick steps. He practises in the demo's own physics (needs Node).
python ride.py         test it          python ride.py 60 .5    practise for 60 seconds, with steps of size .5"""
import json, math, os, pathlib, subprocess, sys, time
import numpy as np
from concurrent.futures import ThreadPoolExecutor
import catch as C
from walk import CENTRE, FEWEST, MOST, NAMES, SCALE

here = pathlib.Path(__file__).parent; SAVED = here / "ride.json"
STAND = [n for n in NAMES if n in ("height", "ahead", "width", "lean", "wrist_tilt", "wrist_spin", "reach_tilt", "reach_spin", "side_tilt", "side_spin", "push_tilt", "push_spin")]
OWN = dict(start=(.30, .08), tip=(.25, .06), far=(3., 1.5), home=(.4, .3), slope=(1., .2))      # start, step


def start():
    walk = np.clip(CENTRE + SCALE * np.array(list(json.loads((here / "walk.json").read_text())["walk"].values())), FEWEST, MOST); v = dict(zip(NAMES, walk.tolist())); scale = dict(zip(NAMES, np.broadcast_to(SCALE, len(NAMES)).tolist()))
    step = dict(zip(C.NAMES, np.asarray(C.numbers(np.array(json.loads(C.SAVED.read_text())["pads"]))).tolist()))
    return {("stand", n): (v[n], .5 * scale[n]) for n in STAND} | {("step", n): (x, max(.2 * abs(x), .01)) for n, x in step.items()} | {("own", n): x for n, x in OWN.items()}


def numbers(p):
    out = dict(stand={}, step={}, own={})
    for ((part, n), (a, b)), x in zip(start().items(), p): out[part][n] = a + b * float(x)
    s, w = out["step"], out["stand"]; s["hold"] = min(.8, max(.3, s["hold"])); s["pace"] = min(6., max(1., s["pace"])); w["height"] = min(.17, max(.10, w["height"])); w["width"] = min(.10, max(.045, w["width"])); s["height"] = min(.17, max(.10, s["height"])); s["width"] = min(.10, max(.045, s["width"]))
    own = out.pop("own"); own["start"] = max(.08, own["start"]); own["tip"] = max(.08, own["tip"]); own["far"] = max(0., own["far"]); return out | own


class Tester:
    def __init__(self): self.p = subprocess.Popen(["node", str(here / "ride_try.mjs")], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    def __call__(self, ride, hands): self.p.stdin.write(json.dumps(dict(ride=ride, hands=hands)) + "\n"); self.p.stdin.flush(); return json.loads(self.p.stdout.readline())


def hand(r, far, fast, tilt, turn=.3, long=5): return dict(far=far, fast=fast, tilt=tilt, turn=turn, a=r.uniform(0, 6.28, 6).tolist(), face=float(r.uniform(0, 6.28)), long=long, **{"from": np.clip(r.normal(0, .017, 2), -.04, .04).tolist()}, up=float(r.uniform(0, .6)))


def hands(r, n):      # from calm to wild: swings, and tilts up to about 30 degrees
    out = []
    for i in range(n): k = (i + r.random()) / n; out.append(hand(r, float(r.uniform(.15, .35)), float(1 + 2.4 * k), float(r.uniform(0, .5) * r.random() ** .5), float(r.uniform(0, 1))))
    return out


KINDS = {"still": (.01, 5, .02), "slow carry": (.25, 1, .05), "normal carry": (.3, 2, .08), "quick": (.3, 3, .12), "tilting 10 degrees": (.03, 1.2, .17), "tilting 15 degrees": (.03, 1.2, .26), "tilting 20 degrees": (.03, 1.2, .35), "tilting 30 degrees": (.03, 1.2, .52)}


def report(T, ride):
    r = np.random.default_rng(5); out = []
    for name, k in KINDS.items():
        with ThreadPoolExecutor(len(T)) as e: R = sum(e.map(lambda a: a[0](ride, a[1]), zip(T, [[hand(r, *k, long=10) for _ in range(8)] for _ in T])), [])
        out.append(f"{name} {np.mean([x['t'] >= 1 for x in R]):.0%} ({10 * np.mean([x['t'] for x in R]):.1f} s)")
    return "still on your hand after 10 s: " + ", ".join(out)


if __name__ == "__main__":
    a = sys.argv[1:] + [None] * 3; seconds = float(a[0] or 0); sigma = float(a[1] or .5); cores = int(a[2] or os.cpu_count()); T = [Tester() for _ in range(cores)]
    p = np.array(json.loads(SAVED.read_text())) if SAVED.exists() else np.zeros(len(start()))
    if seconds:
        import cma
        es = cma.CMAEvolutionStrategy(p, sigma, dict(popsize=max(16, cores * 5), seed=int(time.time()) % 9999 + 1, verbose=-9)); t0 = last = time.time(); r = np.random.default_rng(int(t0)); score = lambda R: float(np.mean([2 * x["t"] + (x["t"] >= 1) * (1 + .2 * x["quiet"] - .3 * x["off"]) for x in R]))
        while time.time() - t0 < seconds:
            X = es.ask(); H = hands(r, 14)
            def some(i): return [(n, -score(T[i](numbers(X[n]), H)) + .01 * float(np.mean(np.maximum(0, np.abs(X[n]) - 4) ** 2))) for n in range(i, len(X), cores)]
            with ThreadPoolExecutor(cores) as e: F = dict(sum(e.map(some, range(cores)), []))
            es.tell(X, [F[n] for n in range(len(X))])
            if time.time() - last > 30: last = time.time(); SAVED.write_text(json.dumps(es.mean.tolist())); print(f"{last - t0:.0f}s round {es.countiter} best {-min(F.values()):.2f} middle {-np.median(list(F.values())):.2f}", flush=True)
        p = es.mean; SAVED.write_text(json.dumps(p.tolist()))
    print(report(T, numbers(p)), flush=True)
    for t in T: t.p.kill()
