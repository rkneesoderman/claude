"""Watch the monkey in a 3D window.  python watch.py [go|hold|getup] [--hands bare|pads] [--shove 0.2]
Drag to look around, scroll to zoom, close the window to stop."""
import argparse, json, pathlib, time
import mujoco.viewer
import numpy as np
from monkey import BARE, PADS
from getup import SAVED, get_up
from walk import DT, rollout, spot


class Closed(Exception): pass


a = argparse.ArgumentParser()
a.add_argument("stage", nargs="?", default="go", choices=["hold", "go", "getup"])
a.add_argument("--hands", default="bare", choices=["pads", "bare"])
a.add_argument("--shove", type=float, default=0, help="shove him this hard once a second (metres per second)")
a = a.parse_args()
grip = dict(pads=PADS, bare=BARE)[a.hands]
params = np.array(list(json.loads((pathlib.Path(__file__).parent / "walk.json").read_text())["walk"].values()))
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
        if a.stage == "getup":
            side, tries, t = get_up(seed, json.loads(SAVED.read_text()), show); print((f"fell on his {side}, " if side else "landed sitting, ") + (f"up after {t:.1f}s" if tries else "did not get up")); view.close(); continue
        r = rollout(params, grip, 15, seed, show, goal=goal, shove=a.shove)
    except Closed:
        break
    print("fell over" if r["fell"] else "got there" if r["arrived"] else "still up", f"after {r['time']:.1f}s")
    view.close()
