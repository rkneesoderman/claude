"""Chase music and foley, using the trailer's synthesised instruments. An original tune in D minor, 150 bpm.

  python sound.py out.wav
"""
import os
import sys

src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "opus-trailer", "score.py")).read()
exec(src.split("# ------------------------------------------------------------- arrangement")[0])
END, GAL, WALK = 16.0, 2.3, .82


def stomp(w=1.):
    t = T(.9)
    x = np.sin(2 * np.pi * (38 * t + 60 * (1 - np.exp(-t * 26)) / 26)) * np.exp(-t * 6)
    c = sum(np.sin(2 * np.pi * f * t + f) * np.exp(-t * d) for f, d in ((211, 14), (347, 17), (523, 22), (811, 30))) * .16
    return np.tanh(1.6 * (x + c + .5 * filt(rng.normal(size=len(t)), "lowpass", 500) * np.exp(-t * 20))) * w


def clang():
    t = T(2.4)
    return sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, a, d in ((97, 1, 2), (163, .8, 2.4), (271, .7, 3), (433, .5, 4), (689, .4, 6), (1130, .3, 9), (1723, .2, 14)))


def roar(d, a=70, b=48):
    t = T(d)
    f = a + (b - a) * t / d + 5 * np.sin(2 * np.pi * 7 * t)
    p = 2 * np.pi * np.cumsum(f) / SR
    x = np.tanh(3 * (np.sin(p) + .7 * np.sin(1.5 * p + 2 * np.sin(p * .5)) + .4 * rng.normal(size=len(t))))
    return filt(x, "bandpass", (90, 1100)) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** .5


# --- picture-locked foley
F(whoosh(.5), .45, .8)
F(stomp(1.5), .92, 1.5)
F(roar(.75), 1.15, .30)
F(boing(420, 900, .22), 1.08, .16)
for k in range(1, 4):
    F(stomp(), 1.5 + k * .5 / WALK, .6, -.3)
phases = (.0, .37, .62, .85)
for i, p in enumerate(phases):                          # hands on the ground
    n = 0
    while (n - p) / GAL < 12.2:
        t = (n - p) / GAL
        if t > 1.8 and not 10.4 < t < 11.6:
            F(thud(.3), t, .20, (-.4, .4, -.15, .2)[i])
        n += 1
for n in range(60):                                     # the robot's feet
    t = n / (2 * WALK * 1.1)
    if 2.9 < t < 9.0:
        F(stomp(), t, .62 + .3 * (t - 6.3) / 2.7 * (t > 6.3), -.35 if t < 6.3 else 0)
for t in np.arange(2.0, 9.6, 1 / 6.4):                  # the logo's little steps
    F(squish(.07), t, .20, .05)
F(boing(300, 620, .4), 5.0, .16)
F(squish(.2), 5.55, .7)
F(whoosh(.4), 5.7, .9)
F(whoosh(.5), 7.7, .9)
F(roar(.9, 80, 52), 7.5, .26)
F(boing(500, 260, .3), 9.75, .15)
F(stomp(1.4), 10.15, 1.6)
F(squish(.45, False), 10.15, 1.9)
F(boing(160, 760, .55), 10.80, .28)
F(whoosh(.8), 11.0, .7, .3)
F(stomp(), 10.76, .7)
F(stomp(), 11.37, .7)
F(squish(.2), 11.72, 1.1, .3)
for t in (12.7, 13.0, 13.4, 13.7):
    F(whoosh(.3), t, .45)
F(squish(.3), 13.75, 1.2)
F(stomp(1.5), 14.2, 1.5)
F(clang(), 14.2, .50)
F(roar(.7, 74, 44), 14.4, .22)
d = T(.9)
F(np.sin(2 * np.pi * np.cumsum(420 * np.exp(-d * 2.2)) / SR) * (1 - d / .9), 14.95, .13)  # powering down
F(boing(330, 760, .3), 15.25, .18)

# --- music: a held breath, then the chase, a gap for the stomp, and a button at the end
S16 = .1
for i in range(8):
    put("music", pluck(38, .5, .2), i * .22, .22 * (i < 4))
bass_line = [38, 38, 50, 38, 41, 38, 48, 45] * 2 + [34, 34, 46, 34, 36, 36, 48, 43] * 2
tune = [62, 65, 69, 68, 69, 74, 72, 69, 65, 67, 68, 67, 65, 64, 62, 61]
k = 0
t = 1.8
while t < 14.15:
    quiet = 10.1 < t < 11.7
    if not quiet:
        if k % 2 == 0:
            put("music", bass(bass_line[(k // 2) % 32] , .17), t, .42)
        if k % 4 == 0:
            put("dry", kick(), t, .60)
        if k % 8 == 4:
            put("dry", clap(), t, .42)
        put("dry", shaker(), t, .30 if k % 2 else .16, .3)
        if t > 2.9 and k % 4 in (0, 2, 3):
            m = tune[(k * 3 // 4) % 16] + (12 if t > 6.3 else 0)
            put("music", marimba(m, .5), t, .26, -.25)
            put("music", pluck(m - 12, .4, .7), t, .22, .25)
    k += 1
    t += S16
for i, m in enumerate((62, 66, 69, 74)):                # D major: they made it
    put("music", marimba(m, 1.4), 15.05 + i * .1, .36, -.3 + .2 * i)
put("music", bass(38, .5), 15.45, .4)
m = bus["dry"] * .8 + bus["music"] * .8 + bus["foley"] * .7
ir = filt(rng.normal(size=(len(T(1.3)), 2)).T, "lowpass", 3500).T * np.exp(-T(1.3) * 5)[:, None]
m += np.stack([fftconvolve(m[:, c], ir[:, c] / np.sqrt((ir ** 2).sum()))[:len(m)] for c in (0, 1)], 1) * .16
m = np.tanh(m[:int(END * SR)] * 1.2)
m[-int(.3 * SR):] *= np.linspace(1, 0, int(.3 * SR))[:, None]
wavfile.write(sys.argv[1], SR, (m * .85 / np.abs(m).max() * 32767).astype("<i2"))
