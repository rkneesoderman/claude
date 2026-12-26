"""Render clay frames (12 poses a second).

  python render.py OUT --scene bracket --at 1.0 4.0 --pct 40     a few stills
  python render.py OUT --worker 0 2                              worker 0 of 2, whole film, resumable
"""
import argparse
import json
import os
import time

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

import kit
import scenes

FPS = 12

ap = argparse.ArgumentParser()
ap.add_argument("out")
ap.add_argument("--scene", nargs="*")
ap.add_argument("--at", type=float, nargs="*")
ap.add_argument("--pct", type=int, default=80)
ap.add_argument("--spp", type=int, default=8)
ap.add_argument("--worker", type=int, nargs=2, default=(0, 1))
ap.add_argument("--force", action="store_true")
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)

for name, start, dur in scenes.timeline()[0]:
    if a.scene and name not in a.scene:
        continue
    n = round(dur * FPS)
    steps = [round(t * FPS) for t in a.at] if a.at else list(range(n))[a.worker[0]::a.worker[1]]
    todo = [i for i in steps if a.force or not os.path.exists(f"{a.out}/{name}_{i:04d}.png")]
    if not todo:
        continue
    t0 = time.time()
    s = kit.reset(a.spp, pct=a.pct)
    c = s.cycles
    c.max_bounces = c.diffuse_bounces = c.glossy_bounces = 2
    c.use_light_tree = False
    c.denoising_prefilter = "FAST"
    c.denoising_quality = "BALANCED"
    if a.worker[1] > 1:
        s.render.threads_mode = "FIXED"
        s.render.threads = max(1, os.cpu_count() // a.worker[1])
    update = scenes.BUILD[name]()
    print("BUILT", name, round(time.time() - t0, 1), flush=True)
    for i in todo:
        t0 = time.time()
        c.seed = i
        labels = update(i / FPS, i)
        bpy.context.view_layer.update()
        path = f"{a.out}/{name}_{i:04d}"
        pts = {}
        for k, p in labels.items():
            v = world_to_camera_view(s, s.camera, Vector(p))
            pts[k] = (v.x, 1 - v.y)
        json.dump(pts, open(path + ".json", "w"))
        s.render.filepath = path + ".tmp.png"
        bpy.ops.render.render(write_still=True)
        os.replace(path + ".tmp.png", path + ".png")
        print("FRAME", name, i, round(time.time() - t0, 1), flush=True)
