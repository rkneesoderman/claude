"""Learn in two stages: hold its head up in place, then keep it up while getting to a spot.
Tries many variations, keeps the best, repeats (CMA-ES). 
Usage: python learn.py pads|bare|both [rounds] [seeds] [--fresh]
Learning from nothing (--fresh) sometimes gets stuck, so it normally carries on from walks/first.json, an earlier walk learned from nothing on bare hands."""
import json, os, pathlib, sys
os.environ["OMP_NUM_THREADS"] = "1"
from multiprocessing import Pool
import cma
import numpy as np
from monkey import BARE, PADS
from walk import N, rollout, score_go, score_hold, spot

SURFACES = {"pads": [PADS], "bare": [BARE], "both": [PADS, BARE]}
WALKS = pathlib.Path(__file__).parent / "walks"


def grade(job):
    stage, params, grips, seeds, secs, fall = job
    if stage == "hold":
        s = [score_hold(rollout(params, g, secs, sd), secs, fall) for g in grips for sd in seeds]
    else:
        s = [score_go(rollout(params, g, secs, sd, goal=spot(sd)), secs, fall) for g in grips for sd in seeds]
    return -(0.7 * np.mean(s) + 0.3 * np.min(s)) + 0.01 * np.mean(np.maximum(0, np.abs(params) - 3) ** 2)


def learn(stage, name, start, spread, rounds, seed, pool):
    grips = SURFACES[name]
    es = cma.CMAEvolutionStrategy(start, spread, dict(popsize=32, seed=seed, verbose=-9))
    final = 8.0 if stage == "hold" else 15.0
    for r in range(rounds):
        part = min(2, 3 * r // rounds)            # short tries where falling is cheap, then longer and stricter
        secs, fall = final * (0.4, 0.7, 1.0)[part], (0.2, 0.6, 1.0)[part]
        seeds = [1000 * seed + 3 * r + i for i in range(3)]
        X = es.ask(); es.tell(X, pool.map(grade, [(stage, x, grips, seeds, secs, fall) for x in X]))
        if r % 40 == 0 or r == rounds - 1:
            print(name, stage, "round", r, "score", round(-grade((stage, es.mean, grips, range(8), final, 1.0)), 2), flush=True)
    return es.mean, -grade((stage, es.mean, grips, range(500, 516), final, 1.0))


if __name__ == "__main__":
    fresh = "--fresh" in sys.argv
    if fresh: sys.argv.remove("--fresh")
    first = {} if fresh else json.loads((WALKS / "first.json").read_text())
    name, rounds = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 40
    seeds = [int(x) for x in sys.argv[3].split(",")] if len(sys.argv) > 3 else [1]
    with Pool() as pool:
        hold = max((learn("hold", name, first.get("hold", np.zeros(N)), 0.7 if fresh else 0.3, rounds, s, pool) for s in seeds), key=lambda b: b[1])
        go = max((learn("go", name, first.get("go", hold[0]), 0.5 if fresh else 0.3, rounds * 2, s, pool) for s in seeds), key=lambda b: b[1])
    WALKS.mkdir(exist_ok=True)
    (WALKS / f"{name}.json").write_text(json.dumps(dict(surface=name, hold=list(map(float, hold[0])), go=list(map(float, go[0])),
                                                        hold_score=hold[1], go_score=go[1])))
    print("saved", name, "hold", round(hold[1], 2), "go", round(go[1], 2))
