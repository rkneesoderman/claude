"""Foley and a few marimba notes for the logo demo, using the trailer's synthesised instruments."""
import os
import sys

src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "opus-trailer", "score.py")).read()
exec(src.split("# ------------------------------------------------------------- arrangement")[0])
END = 10.8


def note(t, *ms, g=.3):
    for i, m in enumerate(ms):
        put("music", marimba(m, 1.6), t + i * .07, g, -.2 + .12 * i)


# rolling in: each ray slaps the table, slowing down
t, k = .35, 0
while t < 2.3:
    F(thud(.35), t, .5 * (1 - .35 * t), -1 + min(.6, t * .45))
    if t < 1.5:
        F(squish(.09), t, .25, -.5)
    t += .075 + .085 * t * t
F(squish(.42, False), 2.42, 1.0, -.4)                 # crouch
F(boing(230, 760, .5), 2.93, .22, -.3)                # jump, flip, splat
F(whoosh(.7), 3.05, .35)
F(thud(1.8), 3.85, 1.1, .4)
F(squish(.35), 3.87, 1.3, .4)
note(3.88, 62, 69, 74)
for t, m, p in ((4.85, 66, .4), (5.36, 69, .1), (5.87, 73, -.1)):  # three hops
    F(boing(330, 640, .28), t, .15, p)
    F(thud(.7), t + .35, .7, p - .25)
    F(squish(.14), t + .35, .7, p - .25)
    note(t + .35, m, g=.34)
d = T(1.05)                                           # wheelspin
f = 40 + 330 * (d / 1.05) ** 2
F(filt(rng.normal(size=len(d)), "bandpass", (250, 1600)) * (.35 + .65 * (np.sin(2 * np.pi * np.cumsum(f / 6) / SR) > 0)) * (d / 1.05) ** .7, 6.35, .55, -.4)
F(whoosh(.75), 6.95, 1.0, .5)
d = T(.62)                                            # falling, falling
F(np.sin(2 * np.pi * np.cumsum(1500 - 1250 * d) / SR) * (d / .62) ** 1.2, 7.80, .10)
F(thud(2.6), 8.42, 1.6)
F(squish(.3, False), 8.42, 1.8)
F(squish(.35), 8.70, 1.1)                             # unsticks
F(boing(200, 520, .45), 8.74, .16)
F(boing(340, 700, .28), 9.62, .15)
F(thud(.7), 9.98, .7)
F(squish(.14), 9.98, .6)
note(10.0, 62, 66, 69, 74, g=.34)
m = bus["dry"] + bus["music"] + bus["foley"] * .7
ir = filt(rng.normal(size=(len(T(.5)), 2)).T, "lowpass", 4500).T * np.exp(-T(.5) * 13)[:, None]
m += np.stack([fftconvolve(m[:, c], ir[:, c] / np.sqrt((ir ** 2).sum()))[:len(m)] for c in (0, 1)], 1) * .16
m = np.tanh(m[:int(END * SR)] * 1.3)
m[-int(.25 * SR):] *= np.linspace(1, 0, int(.25 * SR))[:, None]
wavfile.write(sys.argv[1], SR, (m * .85 / np.abs(m).max() * 32767).astype("<i2"))
