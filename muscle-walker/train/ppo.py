"""Teaches the brain by trial and error (PPO). Usage: ppo.py OUT MINUTES [START.npz]"""
import sys, time, os
import numpy as np, jax, jax.numpy as jnp
from env import *

OUT, MIN = sys.argv[1], float(sys.argv[2])
N, H, GAM, LAM, HID = 1024, 24, .98, .95, 256
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(1)


def init(sizes, last):
    p = []
    for i, (a, b) in enumerate(zip(sizes, sizes[1:])):
        w = np.linalg.qr(rng.normal(size=(max(a, b), max(a, b))))[0][:a, :b] * (last if i == len(sizes) - 2 else 1.4)
        p.append([jnp.array(w, jnp.float32), jnp.zeros(b)])
    return p


def mlp(p, x):
    for w, b in p[:-1]:
        x = jax.nn.elu(x @ w + b)
    return x @ p[-1][0] + p[-1][1]


P = dict(pi=init([NOBS, HID, HID, NJ], .01), v=init([NOBS, HID, HID, 1], 1.), std=jnp.full(NJ, -.7))
mean, var, cnt, t0, vmax, hard = np.zeros(NOBS), np.ones(NOBS), 1e-2, 0., 1.4, 0.
it = 0
if len(sys.argv) > 3:
    z = np.load(sys.argv[3])
    P = dict(pi=[[jnp.array(z[f"pi{i}w"]), jnp.array(z[f"pi{i}b"])] for i in range(3)], v=[[jnp.array(z[f"v{i}w"]), jnp.array(z[f"v{i}b"])] for i in range(3)], std=jnp.array(z["std"]))
    mean, var, cnt, vmax, hard, it, t0 = z["mean"], z["var"], float(z["cnt"]), float(z["vmax"]), float(z["hard"]), int(z["it"]), float(z["mins"])


def save(name, mins):
    d = dict(mean=mean, var=var, cnt=cnt, std=np.array(P["std"]), vmax=env.vmax, help=env.help, tight=env.tight, hard=env.hard, it=it, mins=mins)
    for k in ("pi", "v"):
        for i, (w, b) in enumerate(P[k]):
            d[f"{k}{i}w"], d[f"{k}{i}b"] = np.array(w), np.array(b)
    np.savez(f"{OUT}/{name}.npz", **d)


def both(P, x):
    """Left-right symmetric by design: think about the scene and its mirror image, then average."""
    n = len(x)
    y = jnp.concatenate([x, x[:, OBS_MIRROR] * OBS_SIGN])
    a, v = mlp(P["pi"], y), mlp(P["v"], y)[:, 0]
    return .5 * (a[:n] + a[n:][:, MIRROR] * MSIGN), .5 * (v[:n] + v[n:])


MSIGN = MIRROR_SIGN.astype(np.float32)
forward = jax.jit(both)


def loss(P, x, a, lp, adv, ret, mu0, std0):
    mu, v = both(P, x)
    s = P["std"]
    new = (-.5 * ((a - mu) / jnp.exp(s)) ** 2 - s).sum(1)
    ra = jnp.exp(jnp.clip(new - lp, -5, 5))
    pi = -jnp.minimum(ra * adv, jnp.clip(ra, .8, 1.2) * adv).mean()
    kl = (s - std0 + (jnp.exp(2 * std0) + (mu - mu0) ** 2) / (2 * jnp.exp(2 * s)) - .5).sum(1).mean()
    return pi + 1. * ((v - ret) ** 2).mean() - .002 * s.sum(), kl


@jax.jit
def update(P, m, u, k, lr, *b):
    (l, kl), g = jax.value_and_grad(loss, has_aux=True)(P, *b)
    gn = jnp.sqrt(sum((x ** 2).sum() for x in jax.tree.leaves(g)))
    g = jax.tree.map(lambda x: x * jnp.minimum(1, 1. / (gn + 1e-8)), g)
    m = jax.tree.map(lambda a, b: .9 * a + .1 * b, m, g)
    u = jax.tree.map(lambda a, b: .999 * a + .001 * b * b, u, g)
    P = jax.tree.map(lambda p, a, b: p - lr * (a / (1 - .9 ** k)) / (jnp.sqrt(b / (1 - .999 ** k)) + 1e-8), P, m, u)
    P["std"] = jnp.clip(.5 * (P["std"] + P["std"][MIRROR]), -2.3, 0)
    return P, m, u, kl


env = Env(N)
env.vmax, env.hard = vmax, hard
env.help = float(z["help"]) if len(sys.argv) > 3 and "help" in z else 1.
env.tight = float(z["tight"]) if len(sys.argv) > 3 and "tight" in z else 0.
z0 = lambda: jax.tree.map(jnp.zeros_like, P)
m, u, k, lr = z0(), z0(), 0, 5e-4
obs = env.observe()
norm = lambda o: np.clip((o - mean) / np.sqrt(var + 1e-4), -6, 6).astype(np.float32)
save("p0", t0)
T0 = time.time()
marks = [1, 2, 4, 7, 11, 16, 23, 32, 45, 60, 80, 100, 120, 150, 180, 210, 240]
marks = [q for q in marks if q > t0]
ep = []
while True:
    O, A, LP, R, V, D, MU = [], [], [], [], [], [], []
    std = np.array(P["std"])
    raw, stats = [], []
    falls = 0
    for t in range(H):
        x = norm(obs)
        mu, v = map(np.asarray, forward(P, x))
        e = rng.normal(size=mu.shape).astype(np.float32)
        a = mu + np.exp(std) * e
        raw.append(obs)
        obs, r, fell, out, parts = env.step(a)
        if out.any():
            r = r + GAM * np.where(out, np.asarray(forward(P, norm(env.last))[1]), 0)
        for L, X in zip((O, A, LP, R, V, D, MU), (x, a, (-.5 * e ** 2 - std).sum(1), r, v, fell | out, mu)):
            L.append(X)
        stats.append([r.mean()] + [np.mean(p) if len(p) else np.nan for p in parts.values()])
        falls += fell.sum()
    last = np.asarray(forward(P, norm(obs))[1])
    adv, g = np.zeros((H, N), np.float32), 0
    for t in reversed(range(H)):
        nt = 1 - D[t]
        nv = last if t == H - 1 else V[t + 1]
        g = R[t] + GAM * nv * nt - V[t] + GAM * LAM * nt * g
        adv[t] = g
    ret = (adv + np.array(V)).ravel()
    O, A, LP, MU = [np.concatenate(z) for z in (O, A, LP, MU)]
    adv = adv.ravel()
    adv = (adv - adv.mean()) / (adv.std() + 1e-6)
    raw = np.concatenate(raw)
    n = len(O)
    B = [O, A, LP, adv, ret, MU, np.repeat(std[None], n, 0)]
    kls = []
    for _ in range(4):
        pm = rng.permutation(n)
        for i in range(0, n, 4096):
            j = pm[i:i + 4096]
            k += 1
            P, m, u, kl = update(P, m, u, k, lr, *[b[j] for b in B])
            kls.append(kl)
    kl = float(np.mean(kls))
    lr = float(np.clip(lr * (1 / 1.3 if kl > .024 else 1.3 if kl < .010 else 1), 5e-5, 1e-3))
    if it < 1500:                        # running average of the senses, frozen later on
        bm, bv, bn = raw.mean(0), raw.var(0), 1.
        bm, bv = .5 * (bm + bm[OBS_MIRROR] * OBS_SIGN), .5 * (bv + bv[OBS_MIRROR])
        c = min(cnt, 300)
        dlt = bm - mean
        mean, var = mean + dlt * bn / (c + bn), (var * c + bv * bn + dlt ** 2 * c * bn / (c + bn)) / (c + bn)
        cnt += bn
    it += 1
    mins = t0 + (time.time() - T0) / 60
    life = N * H * CDT / max(falls, 1)
    if it % 5 == 0 and life > 5 and env.help > 0:
        env.help = max(0, env.help - .025)
    elif life > 5 and it % 5 == 0:       # doing well: ask for more
        env.tight = min(1, env.tight + .02)
        env.vmax, env.hard = min(env.vmax + .03, 3.4), min(env.hard + .02, 1)
    if it % 10 == 0:
        s = np.nanmean(stats, 0)
        print(f"{it} {mins:.1f}m {it*N*H/1e6:.1f}M rew {s[0]:.3f} pose {s[1]:.2f} vel {s[2]:.2f} feet {s[3]:.2f} gaze {s[4]:.2f} jump {s[5]:.2f} cost {s[6]:.2f} life {life:.1f}s help {env.help:.2f} tight {env.tight:.2f} vmax {env.vmax:.2f} hard {env.hard:.2f} std {np.exp(std).mean():.2f} kl {kl:.3f} lr {lr:.0e}", flush=True)
    while marks and mins >= marks[0]:
        save(f"p{marks.pop(0)}", mins)
    if it % 50 == 0:
        save("last", mins)
    if mins - t0 > MIN:
        save("last", mins)
        break
os._exit(0)
