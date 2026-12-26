"""The grip test: every learned walk on every surface, 40 tries each it never practised on. Prints a table and writes ../RESULTS.json."""
import json, os, pathlib
os.environ["OMP_NUM_THREADS"] = "1"
from multiprocessing import Pool
import numpy as np
from monkey import BARE, PADS
from walk import rollout, spot

HERE = pathlib.Path(__file__).parent
TRIES = range(900, 940)
SLIPPERY_TO_GRIPPY = [0.1, 0.2, 0.3, 0.45, 0.6, 0.8, 1.0, 1.3]


def one(job):
    stage, params, grip, seed = job
    return rollout(np.array(params), grip, 8 if stage == "hold" else 20, seed, goal=spot(seed) if stage == "go" else None)


def summary(rs):
    pick = lambda k: float(np.mean([r[k] for r in rs]))
    there = [r["time"] for r in rs if r["arrived"]]
    return dict(arrived=pick("arrived"), fell=pick("fell"), head_up=pick("head_up"), off_floor=pick("clear"), one_hand=pick("one_hand"),
                skid_cm_per_s=100 * float(np.mean([r["slip"] / r["time"] for r in rs])), seconds=float(np.mean(there)) if there else None,
                motor_load=pick("torque"))


if __name__ == "__main__":
    out = {}
    with Pool() as pool:
        test = lambda stage, p, grip: summary(pool.map(one, [(stage, p, grip, s) for s in TRIES]))
        for name in ("pads", "bare", "both"):
            f = HERE / "walks" / f"{name}.json"
            if not f.exists(): continue
            w = json.loads(f.read_text()); out[name] = {}
            for surface, grip in (("pads", PADS), ("bare", BARE)):
                hold, go = test("hold", w["hold"], grip), test("go", w["go"], grip)
                out[name][surface] = dict(hold=hold, go=go)
                t = f"{go['seconds']:.1f}s" if go["seconds"] else "-"
                print(f"learned on {name:4} tested on {surface:4} | in place: head up {hold['head_up']:4.0%} fell {hold['fell']:4.0%} | to the spot: "
                      f"arrived {go['arrived']:4.0%} in {t:>5} fell {go['fell']:4.0%} head up {go['head_up']:4.0%} off floor {go['off_floor']:4.0%} "
                      f"one hand {go['one_hand']:4.0%} skid {go['skid_cm_per_s']:.1f}cm/s load {go['motor_load']:.2f}")
            out[name]["sweep"] = {str(g): test("go", w["go"], g)["arrived"] for g in SLIPPERY_TO_GRIPPY}
            print("   arrives at friction", "  ".join(f"{g}: {a:.0%}" for g, a in out[name]["sweep"].items()))
    (HERE.parent / "RESULTS.json").write_text(json.dumps(out, indent=1))
