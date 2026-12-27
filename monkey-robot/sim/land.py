"""Landing when he is thrown: hands out towards where he flies, then quick braking steps. He practises in the demo's own physics (needs Node).
python land.py bare        test it          python land.py bare 60 .5    practise for 60 seconds, with steps of size .5"""
import json, math, os, pathlib, subprocess, sys, time
import numpy as np
from concurrent.futures import ThreadPoolExecutor
import catch as C

here = pathlib.Path(__file__).parent; SAVED = here / "land.json"
AIR = dict(air_x=(.05, .04), air_y=(.05, .04), air_pitch=(0, .1), air_ahead=(.02, .02), air_width=(.07, .015), air_height=(.145, .015), air_tip=(0, .15), first=(.0, .25), reach=(.09, .02))      # start, step


def start(hands):
    v = dict(zip(C.NAMES, np.asarray(C.numbers(np.array(json.loads(C.SAVED.read_text())[hands]))).tolist())); return {k: (x, max(.2 * abs(x), .01)) for k, x in v.items()} | AIR


def numbers(p, hands):
    out = {k: a + b * float(x) for (k, (a, b)), x in zip(start(hands).items(), p)}
    out["hold"] = min(.8, max(.3, out["hold"])); out["pace"] = min(6., max(1., out["pace"])); out["first"] %= 1; out["reach"] = min(.13, max(.03, out["reach"])); out["air_height"] = min(.17, max(.09, out["air_height"])); return out


class Tester:
    def __init__(self): self.p = subprocess.Popen(["node", str(here / "land_try.mjs")], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    def __call__(self, hands, land, drops): self.p.stdin.write(json.dumps(dict(grip=hands, land=land, drops=drops)) + "\n"); self.p.stdin.flush(); return json.loads(self.p.stdout.readline())


def drops(r, n, fast=2.0): return [(float(r.uniform(.05, 1.5)), float(fast * (i + r.random()) / n), float(r.uniform(-math.pi, math.pi)), float(r.normal(0, .7)), [float(x) for x in r.normal(0, .3, 2)]) for i in range(n)]


def report(testers, hands, land):
    r = np.random.default_rng(5); out = []
    for v in (.3, .6, 1., 1.5, 2.):
        jobs = [[(h, v, w, 0.0, [0, 0]) for h, w in zip(r.uniform(.1, 1.5, 15).tolist(), r.uniform(-3.14, 3.14, 15).tolist())] for _ in testers]
        with ThreadPoolExecutor(len(testers)) as e: R = sum(e.map(lambda a: a[0](hands, land, a[1]), zip(testers, jobs)), [])
        out.append(f"{v} m/s {np.mean([x['up'] for x in R]):.0%}")
    return f"{hands}, stays up when dropped from 10 to 150 cm at " + ", ".join(out)


if __name__ == "__main__":
    a = sys.argv[1:] + [None] * 4; hands = a[0] or "bare"; seconds = float(a[1] or 0); sigma = float(a[2] or .5); cores = int(a[3] or os.cpu_count()); fast = 2.0
    saved = json.loads(SAVED.read_text()) if SAVED.exists() else {}; p = np.array(saved.get(hands) or np.zeros(len(start(hands)))); T = [Tester() for _ in range(cores)]
    if seconds:
        import cma
        es = cma.CMAEvolutionStrategy(p, sigma, dict(popsize=cores * 5, seed=int(time.time()) % 9999 + 1, verbose=-9)); t0 = last = time.time(); r = np.random.default_rng(int(t0)); score = lambda R: float(np.mean([2 + x["still"] if x["up"] else x["t"] / 4 for x in R]))
        while time.time() - t0 < seconds:
            X = es.ask(); D = drops(r, 18, fast)
            def some(i): return [(n, -score(T[i](hands, numbers(X[n], hands), D)) + .01 * float(np.mean(np.maximum(0, np.abs(X[n]) - 4) ** 2))) for n in range(i, len(X), cores)]
            with ThreadPoolExecutor(cores) as e: F = dict(sum(e.map(some, range(cores)), []))
            es.tell(X, [F[n] for n in range(len(X))])
            if time.time() - last > 30: last = time.time(); print(f"{last - t0:.0f}s round {es.countiter} best {-min(F.values()):.2f} middle {-np.median(list(F.values())):.2f}", flush=True)
        saved = json.loads(SAVED.read_text()) if SAVED.exists() else {}; saved[hands] = es.mean.tolist(); SAVED.write_text(json.dumps(saved)); p = es.mean
    print(report(T, hands, numbers(p, hands)), flush=True)
    for t in T: t.p.kill()
