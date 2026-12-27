"""Writes the bodies and the saved brains into ../data. Usage: export.py saved1.npz saved2.npz ..."""
import base64, json, sys
import numpy as np
from env import *

D = "../data/"


def course(n=(401, 101), half=(20., 5.), seed=5):
    """A strip that starts flat and gets rougher all the way along."""
    r = np.random.default_rng(seed)
    x, y = np.meshgrid(np.linspace(-half[0], half[0], n[0]), np.linspace(-half[1], half[1], n[1]))
    lvl = np.clip((x + 17) / 30, 0, 1.15)
    h = np.zeros_like(x)
    for wave, amp in ((5., .16), (2.2, .07), (1.0, .03), (.5, .012)):
        for _ in range(5):
            a, p = r.uniform(0, 2 * np.pi, 2)
            h += amp / 2 * lvl * np.sin(2 * np.pi / wave * (x * np.cos(a) + y * np.sin(a)) + p)
    for _ in range(130):
        cx, cy = r.uniform(-half[0], half[0]), r.uniform(-half[1], half[1])
        w, d = r.uniform(.3, .9, 2)
        k = (abs(x - cx) < w) & (abs(y - cy) < d)
        h[k] += r.uniform(.02, .07) * np.clip((cx + 17) / 30, 0, 1.15)
    return h


if __name__ == "__main__":
    open(D + "flat.xml", "w").write(xml())
    open(D + "treadmill.xml", "w").write(xml("treadmill"))
    h = np.round(course(), 3)
    low = h.min()
    x = xml("rough", (h - low, 20.)).replace('size="20.0 20.0', 'size="20 5').replace('type="hfield" hfield="hf"', f'type="hfield" hfield="hf" pos="0 0 {low:.4f}"')
    open(D + "rough.xml", "w").write(x)
    json.dump(dict(rows=h.shape[0], cols=h.shape[1], hx=20, hy=5, mm=(h * 1000).astype(int).ravel().tolist()), open(D + "rough.json", "w"), separators=(",", ":"))
    picks = sys.argv[1:]
    blobs, meta = [], []
    for p in picks:
        z = np.load(p)
        v = [z["mean"], np.sqrt(z["var"] + 1e-4)] + [z[f"pi{i}{c}"] for i in range(3) for c in "wb"]
        blobs.append(np.concatenate([a.ravel() for a in v]).astype("<f4"))
        meta.append(dict(minutes=round(float(z["mins"])), steps=int(z["it"]) * 24576, help=round(float(z["help"]), 3) if "help" in z else 0))
    json.dump(base64.b64encode(np.concatenate(blobs).tobytes()).decode(), open(D + "brains.json", "w"))
    json.dump(dict(brains=meta, sizes=[NOBS, 256, 256, NJ], dt=DT, sub=SUB, jumpT=JUMP_T, scan=SCAN, stand=STAND.tolist(), scale=SCALE.tolist(),
                   arms=np.round(ARMS, 4).tolist(), mirror=MIRROR.tolist(), mirrorSign=MIRROR_SIGN.tolist(), obsMirror=OBS_MIRROR.tolist(), obsSign=OBS_SIGN.tolist(),
                   joints=JOINTS, muscles=[dict(name=m[0], max=m[2]) for m in MUSCLES]), open(D + "body.json", "w"))
