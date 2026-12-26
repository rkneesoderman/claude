"""Learn in two stages: hold his head up in place (while being shoved), then walk to a spot and stop there, smoothly.
Tries many variations, keeps the best, repeats (CMA-ES).
Usage: python learn.py [rounds] [seed] [--more]      --more carries on from the saved walk"""
import json, os, pathlib, sys
os.environ["OMP_NUM_THREADS"] = "1"
from multiprocessing import Pool
import cma
import numpy as np
from monkey import BARE, PADS
from walk import N, NAMES, rollout, score_go, score_hold, spot

WALK = pathlib.Path(__file__).parent / "walk.json"
FLOORS = [BARE, PADS, 0.6]


def grade(job):
    stage, params, seeds, secs, fall, shove = job
    s = []
    for sd in seeds:                              # each try is on a different floor
        grip = FLOORS[sd % 3]
        if stage == "hold": s.append(score_hold(rollout(params, grip, secs, sd, shove=shove), secs, fall))
        else: s.append(score_go(rollout(params, grip, secs, sd, goal=spot(sd)), secs, fall) + 0.5 * score_hold(rollout(params, grip, 3, sd, shove=shove), 3, 1))
    return -(0.7 * np.mean(s) + 0.3 * np.min(s)) + 0.01 * np.mean(np.maximum(0, np.abs(params) - 3) ** 2)


def learn(stage, start, spread, rounds, seed, pool):
    es = cma.CMAEvolutionStrategy(start, spread, dict(popsize=28, seed=seed, verbose=-9))
    final = 4.0 if stage == "hold" else 14.0
    for r in range(rounds):
        part = min(2, 3 * r // rounds)            # short tries where falling is cheap, then longer and stricter
        secs, fall, shove = final * (0.5, 0.75, 1.0)[part], (0.3, 0.7, 1.0)[part], (0.1, 0.15, 0.2)[part]
        X = es.ask(); es.tell(X, pool.map(grade, [(stage, x, range(1000 * seed + 3 * r, 1000 * seed + 3 * r + 3), secs, fall, shove) for x in X]))
        if r % 20 == 0 or r == rounds - 1:
            print(stage, "round", r, "score", round(-np.mean(pool.map(grade, [(stage, es.mean, [s], final, 1.0, 0.2) for s in range(12)])), 2), flush=True)
    return es.mean


if __name__ == "__main__":
    more = "--more" in sys.argv
    n = [int(a) for a in sys.argv[1:] if a.isdigit()]
    rounds, seed = (n + [60, 1][len(n):])[:2]
    with Pool() as pool:
        p = np.array(list(json.loads(WALK.read_text())["walk"].values())) if more else learn("hold", np.zeros(N), 0.5, rounds // 2, seed, pool)
        p = learn("go", p, 0.25 if more else 0.6, rounds, seed, pool)
    WALK.write_text(json.dumps(dict(walk=dict(zip(NAMES, map(float, p)))), indent=1))
    print("saved")
