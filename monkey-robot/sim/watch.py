"""Watch the monkey in a 3D window.  python watch.py [pads|bare|both] [hold|go] [--floor pads|bare]
Drag to look around, scroll to zoom, close the window to stop."""
import argparse, json, pathlib, sys, time
import mujoco.viewer
import numpy as np
from monkey import BARE, PADS
from walk import DT, rollout, spot


class Closed(Exception): pass


a = argparse.ArgumentParser()
a.add_argument("walk", nargs="?", default="pads", choices=["pads", "bare", "both"])
a.add_argument("stage", nargs="?", default="go", choices=["hold", "go"])
a.add_argument("--floor", choices=["pads", "bare"], help="what its hands are like (default: what it learned with)")
a = a.parse_args()
grip = dict(pads=PADS, bare=BARE, both=PADS)[a.floor or a.walk]
f = pathlib.Path(__file__).parent / "walks" / f"{a.walk}.json"
if not f.exists(): sys.exit(f"No learned walk yet. First run: python learn.py {a.walk}")
params = np.array(json.loads(f.read_text())[a.stage])
for seed in range(900, 1000):                        # a new target spot each time
    goal = spot(seed) if a.stage == "go" else None
    view = None; due = 0

    def show(m, d):
        global view, due
        if view is None:
            view = mujoco.viewer.launch_passive(m, d, show_left_ui=False, show_right_ui=False)
            view.cam.distance, view.cam.elevation, view.cam.azimuth = 0.9, -15, 120
            if goal is not None:
                mujoco.mjv_initGeom(view.user_scn.geoms[0], mujoco.mjtGeom.mjGEOM_CYLINDER, [0.1, 0.002, 0], [*goal, 0.002], np.eye(3).flatten(), [1, .75, .1, .8])
                view.user_scn.ngeom = 1
            due = time.time()
        if not view.is_running(): raise Closed
        view.cam.lookat[:] = [d.qpos[0], d.qpos[1], 0.1]
        view.sync(); due += DT; time.sleep(max(0, due - time.time()))

    try:
        r = rollout(params, grip, 20, seed, show, goal=goal)
    except Closed:
        break
    print("fell over" if r["fell"] else "got there" if r["arrived"] else "ran out of time", f"after {r['time']:.1f}s")
    view.close()
