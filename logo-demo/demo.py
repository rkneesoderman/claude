"""A clay Claude logo that rolls, squishes and jumps. Every pose is worked out from the clock by the maths
below: no physics simulation, no keyframe data.

  python demo.py OUT [--worker I N] [--at T ...] [--pct 75] [--spp 5]
"""
import argparse
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "opus-trailer"))
from fontTools.pens.recordingPen import RecordingPen
from fontTools.svgLib.path import parse_path

from kit import *

LOGO = "m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z"
FPS, END = 24, 10.8
R = .80            # rolling radius
TAU = 2 * math.pi


# ---------------------------------------------------------------- the performance
def wob(t, t0, amp, freq=2.6, damp=4.2):
    """Decaying wobble that starts at t0."""
    x = t - t0
    return amp * math.exp(-damp * x) * math.cos(TAU * freq * x) if x >= 0 else 0.


def arc(t, a, b, h):
    x = (t - a) / (b - a)
    return 4 * h * x * (1 - x) if 0 < x < 1 else 0.


# jumps: take-off, landing, from x, to x, height, turns, anticipation, crouch depth, landing splat
JUMPS = [(2.95, 3.85, -1.25, 1.25, 1.35, 1, .55, .42, .52), (4.85, 5.20, 1.25, .45, .55, 0, .22, .22, .24),
         (5.36, 5.71, .45, -.40, .55, 0, .14, .22, .24), (5.87, 6.22, -.40, -1.25, .55, 0, .14, .22, .30),
         (9.62, 9.98, 0, 0, .42, 0, .22, .20, .20)]
FALL = (8.05, 8.42)


def pose(t):
    """x, height above the floor, roll angle, vertical stretch, sideways lean, yaw."""
    x, z, a, s, lean, yaw = -1.25, 0., 0., 1., 0., 0.
    if t < 2.35:  # roll in, run past the mark, rock back and settle
        u = seg(t, .15, 1.55)
        x = -1.25 - 4.7 * (1 - u) ** 1.75 if u < 1 else -1.25
        x += .30 * math.sin(TAU * .95 * (t - 1.35)) * math.exp(-2.6 * (t - 1.35)) if t > 1.35 else 0
        a = (x + 1.25) / R
        z = .10 * abs(math.sin(a * 2.5)) * (1 - u)
        lean = -.10 * (1 - u)
    elif t < 6.35:
        for (t0, t1, x0, x1, h, turns, ant, crouch, splat) in JUMPS[:4]:
            if t >= t0 - ant:
                x = x0
                if t < t0:
                    k = seg(t, t0 - ant, t0)
                    s = 1 - crouch * (ease(k / .8) if k < .8 else 1 - 1.6 * ease((k - .8) / .2))
                    lean = -.16 * np.sign(x1 - x0) * ease(k)
                elif t < t1:
                    k = (t - t0) / (t1 - t0)
                    x = mix(x0, x1, k)
                    z = arc(t, t0, t1, h)
                    s = 1 + (.30 if turns else .20) * abs(1 - 2 * k) ** 1.5
                    a = turns * TAU * ease(k) if turns else .16 * math.sin(TAU * k) * np.sign(x1 - x0)
                    lean = .20 * np.sign(x1 - x0) * (1 - 2 * k)
                else:
                    x = x1
                    s = 1 - wob(t, t1, splat, 2.2 if turns else 3.2)
                    lean = wob(t, t1, .12 * np.sign(x1 - x0), 2.2)
    elif t < 7.7:  # spin on the spot, then tear off to the right
        w = seg(t, 6.35, 7.0)
        a = 13 * w ** 2.2 + 20 * max(0, t - 7.0)
        g = max(0, t - 6.98)
        x = -1.25 - .22 * ease(w) + 22 * g ** 1.9
        s = 1 - .20 * ease(w) + .05 * math.sin(t * 70) * w
        lean = -.30 * ease(w) + .55 * ease(seg(t, 6.98, 7.12))
        z = .03 * abs(math.sin(t * 38)) * w
    elif t < FALL[1]:  # nothing... then a shadow
        x = 0
        k = seg(t, *FALL)
        z = 6.2 * (1 - k * k) if t > FALL[0] - .3 else 40
        s = 1.38
        a = -.25 * (1 - k)
    else:
        x = 0
        # flattened, stuck for a beat, then springs up too far
        d = t - FALL[1]
        s = .30 + .03 * math.sin(d * 60) * math.exp(-9 * d) if d < .30 else 1 - .70 * math.exp(-4.4 * (d - .30)) * math.cos(TAU * 2.2 * (d - .30))
        yaw = .30 * math.exp(-3 * max(0, d - .3)) * math.sin(TAU * 1.4 * max(0, d - .3))
        t0, t1, *_, h, _, ant, crouch, splat = JUMPS[4]
        if t > t0 - ant:
            if t < t0:
                s = 1 - crouch * math.sin(math.pi / 2 * seg(t, t0 - ant, t0 - .03)) * (1 - seg(t, t0 - .04, t0))
            elif t < t1:
                z = arc(t, t0, t1, h)
                s = 1 + .16 * abs(1 - 2 * seg(t, t0, t1))
                a = .14 * math.sin(TAU * seg(t, t0, t1))
            else:
                s = 1 - wob(t, t1, splat, 3.0, 5.5)
    return x, z, a, max(.2, s), lean, yaw


def drag(t):
    """How far the ray tips trail behind the body: a damped spring chasing the recent spin."""
    q = v = 0.
    h = 1 / 240
    a0 = pose(max(0, t - .7))[2]
    w0 = 0.
    for i in range(1, 169):
        a = pose(max(0, t - .7 + i * h))[2]
        w = (a - a0) / h
        if abs(w) > 60:  # a cut in the action, not a spin
            w = w0
        acc = -170 * q - 15 * v - 5.0 * (w - w0) / h * .22
        v += acc * h
        q += v * h
        a0, w0 = a, w
    return clamp(q, -.55, .55)


# ---------------------------------------------------------------- the clay
def outline(n=9):
    pen = RecordingPen()
    parse_path(LOGO, pen)
    pts = []
    for op, p in pen.value:
        if op in ("moveTo", "lineTo"):
            pts.append(p[0])
        elif op == "curveTo":
            a, (b, c, d) = pts[-1], p
            for i in range(1, n + 1):
                u = i / n
                pts.append(tuple((1 - u) ** 3 * a[k] + 3 * (1 - u) ** 2 * u * b[k] + 3 * (1 - u) * u * u * c[k] + u ** 3 * d[k] for k in (0, 1)))
    p = np.array(pts)
    p = p[np.r_[True, np.abs(np.diff(p, axis=0)).sum(1) > 1e-4]]
    p = (p - 12) / 12 * .92
    p[:, 1] *= -1
    return p


def build():
    cu = bpy.data.curves.new("logo", "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    p = outline()
    sp = cu.splines.new("POLY")
    sp.points.add(len(p) - 1)
    for q, (x, y) in zip(sp.points, p):
        q.co = (x, y, 0, 1)
    sp.use_cyclic_u = True
    cu.extrude = .15
    cu.bevel_depth = .035
    cu.bevel_resolution = 3
    cu.materials.append(clay("C9522C", scale=1.5))
    return soften(link("logo", cu), .0165, .012, 3, 4., 3)


ap = argparse.ArgumentParser()
ap.add_argument("out")
ap.add_argument("--worker", type=int, nargs=2, default=(0, 1))
ap.add_argument("--at", type=float, nargs="*")
ap.add_argument("--pct", type=int, default=75)
ap.add_argument("--spp", type=int, default=5)
A = ap.parse_args()
os.makedirs(A.out, exist_ok=True)

scn = reset(A.spp, pct=A.pct)
cy = scn.cycles
cy.max_bounces = cy.diffuse_bounces = cy.glossy_bounces = 2
cy.use_light_tree = False
cy.denoising_prefilter, cy.denoising_quality = "FAST", "BALANCED"
if A.worker[1] > 1:
    scn.render.threads_mode, scn.render.threads = "FIXED", 1
world("F4EFE6", .30)
cyc("E6BE94", back_y=6)
area((-4.5, -6, 7.5), (0, 0, .5), 2.4, 1050, "FFE0BC")
area((5.5, 2.5, 5), (0, 0, .6), 1.8, 420, "BFD8FF")
cam = Cam(50, 2.0)
O = build()
V = np.empty(len(O.data.vertices) * 3, "f")
O.data.vertices.foreach_get("co", V)
V = V.reshape(-1, 3).astype("d")
V = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)  # stand it up, facing the camera


def shape(t):
    x, z, a, s, lean, yaw = pose(t)
    r = np.hypot(V[:, 0], V[:, 2])
    th = a + drag(t) * (r / .9) ** 1.6                    # rays bend back as it spins
    c, n = np.cos(th), np.sin(th)
    X, Y, Z = V[:, 0] * c + V[:, 2] * n, V[:, 1].copy(), -V[:, 0] * n + V[:, 2] * c
    w = 1 / math.sqrt(s)
    X, Y, Z = X * w ** 1.25, Y * w ** .75, Z * s
    Z = Z + R * s                                         # hub height above the floor
    X = X + lean * Z
    # soft floor: anything pushed below it is pressed flat and spreads out
    b = .17
    if z < .5:
        low = Z + z < b
        d = np.where(low, b - (Z + z), 0)
        Z = np.where(low, b * np.exp(-d / b), Z + z)
        X = X + np.sign(X) * .30 * d * np.minimum(1, np.abs(X) * 4)
        Y = Y * (1 + 1.3 * d)
    else:
        Z = Z + z
    c, n = math.cos(yaw), math.sin(yaw)
    return np.stack([X * c - Y * n + x, X * n + Y * c, Z], 1)


for f in [round(t * FPS) for t in A.at] if A.at else range(round(END * FPS))[A.worker[0]::A.worker[1]]:
    path = f"{A.out}/{f:04d}.png"
    if os.path.exists(path) and not A.at:
        continue
    t0, t = time.time(), f / FPS
    O.data.vertices.foreach_set("co", shape(t).astype("f").ravel())
    O.data.update()
    # the camera follows a little, and jolts on the heavy landings
    def ease_x(u):
        return clamp(pose(u)[0], -1.6, 1.6)
    fx = sum(ease_x(max(0, t - .5 + i * .05)) for i in range(11)) / 11 if not 6.9 < t < 8.5 else mix(-1.25, 0, ease(seg(t, 6.9, 8.0)))
    j = sum(k * math.exp(-9 * (t - q)) * math.sin(55 * (t - q)) for q, k in ((3.85, .05), (FALL[1], .12)) if t >= q)
    push = ease(seg(t, 8.6, 10.4))
    up = .42 * arc(t, 2.95, 3.85, 1.35)
    cam.set((fx * .30, -7.7 + 1.1 * push, 1.7 - .2 * push + j + up * .5), (fx * .30, 0, 1.18 - .24 * push + j * .6 + up), focus=(fx, -.2, .8))
    cy.seed = f
    scn.render.filepath = path + ".tmp.png"
    bpy.ops.render.render(write_still=True)
    os.replace(path + ".tmp.png", path)
    print("FRAME", f, round(time.time() - t0, 1), flush=True)
