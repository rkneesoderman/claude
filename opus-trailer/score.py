"""Score and foley, synthesised from scratch with numpy. 100 bpm, 32 bars, cut to the picture.

  python score.py out.wav
"""
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000
BEAT = .6
BAR = 2.4
END = 76.8
N = int((END + 1) * SR)
rng = np.random.default_rng(56)
bus = {k: np.zeros((N, 2)) for k in ("dry", "music", "foley")}


def T(d):
    return np.arange(int(d * SR)) / SR


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output="sos"), x)


def put(b, x, t, g=1., pan=0.):
    i = int(t * SR)
    if i >= N or i < 0:
        return
    x = x[:N - i]
    a = (pan + 1) * np.pi / 4
    bus[b][i:i + len(x), 0] += x * g * np.cos(a) * 1.414
    bus[b][i:i + len(x), 1] += x * g * np.sin(a) * 1.414


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


# ------------------------------------------------------------- instruments
def marimba(m, d=1.1):
    t, f = T(d), hz(m)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * (3.2 + f / 260))
    x += .32 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t * 17)
    x += .10 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t * 40)
    k = filt(rng.normal(size=len(t)), "bandpass", (700, 3000)) * np.exp(-t * 160)
    x += .25 * k
    x[:60] *= np.linspace(0, 1, 60)
    return x


def pluck(m, d=1.6, bright=.5):
    """Karplus-Strong nylon string."""
    n, p = int(d * SR), SR / hz(m)
    L = int(p)
    b = filt(rng.uniform(-1, 1, L + 200), "lowpass", 1500 + 5000 * bright)[200:]
    y = np.zeros(n)
    y[:L] = b
    for i in range(L, n, L):
        j = min(L, n - i)
        prev = y[i - L:i - L + j]
        s = np.concatenate([[y[i - L - 1] if i > L else 0], prev[:-1]])
        y[i:i + j] = .996 * (.5 * prev + .5 * s)
    return y * np.exp(-T(d)[:n] * 1.2)


def bass(m, d):
    t, f = T(d + .08), hz(m)
    x = np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) * np.exp(-t * 6) + .1 * np.sin(6 * np.pi * f * t) * np.exp(-t * 10)
    return np.tanh(1.3 * x) * np.minimum(1, t / .008) * np.clip((d + .08 - t) / .08, 0, 1) * np.exp(-t * .9)


def pad(ms, d):
    t = T(d)
    o = np.zeros((len(t), 2))
    for m in ms:
        for c in (0, 1):
            for det in (-.05, .06):
                f = hz(m + det * (1 if c else -1))
                ph = rng.uniform(0, 6.28)
                o[:, c] += sum(np.sin(2 * np.pi * f * h * t + ph * h) / h ** 2.1 for h in (1, 2, 3, 4, 5))
    env = np.minimum(1, t / (d * .3)) * np.minimum(1, (d - t) / (d * .3))
    return o * env[:, None] / len(ms) / 3


def whistle(m, d, vib=1.):
    t = T(d)
    f = hz(m) * (1 + .006 * vib * np.sin(2 * np.pi * 5.6 * t) * np.minimum(1, t / .2))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR)
    br = filt(rng.normal(size=len(t)), "bandpass", (hz(m) * .8, hz(m) * 1.25)) * .5
    return (x + br) * np.minimum(1, t / .04) * np.clip((d - t) / .06, 0, 1)


def kick():
    t = T(.35)
    return np.tanh(1.6 * np.sin(2 * np.pi * (48 * t + 95 * (1 - np.exp(-t * 32)) / 32)) * np.exp(-t * 10))


def clap():
    t = T(.22)
    e = sum(np.where(t >= o, np.exp(-(t - o) * 90), 0) for o in (0, .011, .021)) + .5 * np.where(t > .026, np.exp(-(t - .026) * 26), 0)
    return filt(rng.normal(size=len(t)), "bandpass", (800, 3600)) * e


def shaker(a=1.):
    t = T(.09)
    return filt(rng.normal(size=len(t)), "highpass", 5500) * np.exp(-((t - .02) / .018) ** 2) * a


# ------------------------------------------------------------- clay foley
def thud(w=1.):
    """A lump of clay hitting a table: low knock plus a wet slap."""
    t = T(.4)
    x = np.sin(2 * np.pi * (62 / w ** .4) * t * (1 + .5 * np.exp(-t * 30))) * np.exp(-t * 15 / w ** .3)
    s = filt(rng.normal(size=len(t)), "bandpass", (180, 1300)) * np.exp(-t * 48)
    return .9 * x + 1.1 * s


def squish(d=.28, up=True):
    """Filtered noise wobbling through a moving resonance."""
    t = T(d)
    n = rng.normal(size=len(t))
    o = np.zeros(len(t))
    k = 14
    for i in range(k):
        c = i / (k - 1)
        f = 260 + 900 * (c if up else 1 - c) + 120 * np.sin(i * 2.4)
        w = np.exp(-((t / d - c) / .09) ** 2)
        o += filt(n, "bandpass", (f * .8, f * 1.25)) * w
    grain = .55 + .45 * np.sign(np.sin(2 * np.pi * (34 + 30 * t / d) * t))
    return o * grain * np.sin(np.pi * np.clip(t / d, 0, 1)) ** .5


def pop(m=72):
    t = T(.12)
    return np.sin(2 * np.pi * hz(m) * (t + .9 * t * t * 6)) * np.exp(-t * 34) * np.minimum(1, t / .002)


def boing(a=300, b=620, d=.3):
    t = T(d)
    f = a + (b - a) * (t / d) ** .7
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** .7


def tick():
    t = T(.03)
    return filt(rng.normal(size=len(t)), "bandpass", (1800, 5200)) * np.exp(-t * 220)


def whoosh(d=.7):
    t = T(d)
    n = rng.normal(size=len(t))
    e = np.sin(np.pi * t / d) ** 2
    return (filt(n, "bandpass", (250, 900)) * e + filt(n, "bandpass", (900, 3000)) * e ** 3 * .6)


def paper(d=.2):
    t = T(d)
    return filt(rng.normal(size=len(t)), "highpass", 2200) * np.abs(filt(rng.normal(size=len(t)), "lowpass", 60)) * 8 * np.sin(np.pi * t / d)


def F(x, t, g=1., pan=0.):
    put("foley", x, t, g, pan)


# ------------------------------------------------------------- arrangement
# chord roots/voicings, D major-ish: warm and a bit cheeky
CH = {"D": (38, [62, 66, 69, 73]), "Bm": (35, [59, 62, 66, 69]), "G": (43, [59, 62, 67, 71]), "A": (45, [61, 64, 69, 71]),
      "Em": (40, [59, 62, 64, 67]), "F#m": (42, [61, 64, 66, 69]), "Gm": (43, [58, 62, 67, 69])}
# scene starts in bars: wake0 title3 bracket5 puzzle9 columns12 answers16 paper20 dial23 price25 wrap26.5
prog = ["D", "D", "D",  "G", "A",  "D", "Bm", "G", "A",  "D", "F#m", "G",  "Bm", "G", "D", "A",
        "Em", "Em", "Gm", "D",  "Bm", "G", "D",  "G", "A",  "D", "G", "D", "G", "D"]
RIFF = [0, None, 2, None, 3, 2, None, 1, None, 2, None, 3, 1, None, 2, None]
RIFF2 = [0, 2, None, 3, None, 2, 1, None, 0, None, 3, 2, None, 1, 2, 3]
S16 = BEAT / 4


def groove(b0, b1, drums=1., riff=RIFF, mar=1., bs=1., gtr=0.):
    for b in range(b0, b1):
        r, v = CH[prog[b]]
        t0 = b * BAR
        for i, k in enumerate(riff):
            sw = .018 if i % 2 else 0
            if k is not None and mar:
                put("music", marimba(v[k] + (12 if i in (4, 11) else 0)), t0 + i * S16 + sw + rng.normal(0, .003), .20 * mar * (1.15 if i % 4 == 0 else .85), -.25 + .12 * k)
        if bs:
            for i, d, o in ((0, .5, 0), (6, .25, 12), (8, .4, 0), (11, .2, 7), (14, .25, 12)):
                put("dry", bass(r + o if r + o < 52 else r + o - 12, d), t0 + i * S16, .20 * bs)
        if gtr:
            for i in (2, 6, 10, 14):
                for j, m in enumerate(v):
                    put("music", pluck(m, .5, .4), t0 + i * S16 + j * .008, .11 * gtr, .35)
        if drums:
            for i in (0, 8, 10):
                put("dry", kick(), t0 + i * S16, .42 * drums * (1 if i != 10 else .6))
            for i in (4, 12):
                put("music", clap(), t0 + i * S16, .30 * drums, .08)
            for i in range(16):
                put("dry", shaker(), t0 + i * S16 + (.018 if i % 2 else 0), .10 * drums * (1 if i % 4 == 2 else .55), .3)


def chord(b, beats, g=.10):
    x = pad([CH[prog[int(b)]][0] + 12] + CH[prog[int(b)]][1], beats * BEAT)
    i = int(b * BAR * SR)
    n = min(len(x), N - i)
    bus["music"][i:i + n] += x[:n] * g


def mel(b, notes, g=.075):
    for at, m, d in notes:
        put("music", whistle(m, d * BEAT), b * BAR + at * BEAT, g, .12)


# 1 wake: room tone, single plucks, then a pickup into the title
for i, (at, m) in enumerate(((2.4, 62), (3.0, 69), (3.6, 66), (4.2, 74), (4.8, 69), (5.1, 73), (5.4, 74), (6.0, 66), (6.3, 69), (6.6, 73), (6.9, 76))):
    put("music", pluck(m, 1.8, .5), at, .30, -.2 + .05 * i)
chord(1, 8, .06)
# 2 title
groove(3, 5, 1, RIFF2, 1, 1, 1)
chord(3, 4)
chord(4, 4)
mel(3, [(1.5, 81, .5), (2, 78, .5), (2.5, 81, .5), (3, 83, 1), (4, 85, 1.5), (5.5, 81, .5), (6, 76, 1.8)])
# 3 bracket: builds in layers as the part does
groove(5, 7, .7, RIFF, 1, 1, 0)
groove(7, 9, 1, RIFF, 1, 1, 1)
mel(7, [(0, 79, 1), (1, 83, .5), (1.5, 81, .5), (2, 78, 1.8), (4, 81, 1), (5, 85, .5), (5.5, 83, .5), (6, 81, 1.8)])
# 4 puzzle
groove(9, 12, .85, RIFF2, 1, 1, 1)
# 5 columns: rising
groove(12, 16, 1.05, RIFF, 1, 1, 1)
for b in range(12, 16):
    chord(b, 4, .09)
mel(14, [(0, 78, 1), (1, 81, .5), (1.5, 83, .5), (2, 86, 1.8), (4, 85, 1), (5, 83, .5), (5.5, 81, .5), (6, 85, 1.8)])
# 6 answers: everything stops. ticking, a low drone, one uneasy string
A0 = 16 * BAR
for i in range(16):
    F(tick(), A0 + i * BEAT, .5 if i % 2 else .8, .2)
chord(16, 8, .07)
chord(18, 4, .08)
for at, m in ((.6, 64), (1.5, 70), (2.7, 67), (3.6, 63), (4.8, 62), (6.6, 66), (7.2, 69), (7.8, 74), (8.4, 78), (9.0, 81)):
    put("music", pluck(m, 2., .3), A0 + at, .26, -.1)
chord(19, 4, .10)
# 7 paper: wide open, half-time
P0 = 20 * BAR
for b in range(20, 23):
    chord(b, 4.4, .20)
    r, v = CH[prog[b]]
    put("dry", bass(r, 2.0), b * BAR, .19)
    for i in range(16):
        put("music", marimba(v[i % 4] + 12 * (i // 4 % 2), 1.6), b * BAR + i * S16, .07 + .012 * (b - 20) * 4 / 3, -.6 + 1.2 * (i % 5) / 4)
    if b > 20:
        put("dry", kick(), b * BAR, .5)
        put("music", clap(), b * BAR + 2 * BEAT, .3)
mel(20, [(4, 74, 1.5), (5.5, 76, .5), (6, 78, 2), (8, 81, 3.2)], .07)
# 8, 9 dial and price
groove(23, 25, .9, RIFF2, 1, 1, 1)
groove(25, 26, 1, RIFF, 1, 1, 1)
W0 = 26.5 * BAR
# 10 wrap: last chorus, then the lamp goes out and only a music box is left
for i, k in enumerate(RIFF[8:]):
    if k is not None:
        put("music", marimba(CH["G"][1][k]), 26 * BAR + (8 + i) * S16, .2)
put("dry", bass(43, .9), 26 * BAR, .20)
chord(26, 4, .1)
groove(27, 29, .8, RIFF, .9, 1, 1)
chord(27, 4)
chord(28, 4)
chord(29, 2.4, .10)
for i, m in enumerate((62, 69, 74)):
    put("music", pluck(m, 2.2, .4), 29 * BAR + i * .05, .3)
mel(27, [(0, 78, 1), (1, 81, .5), (1.5, 78, .5), (2, 74, 1.8), (4, 79, .5), (4.5, 81, .5), (5, 83, 1), (6, 81, 1.4)])
OFF = W0 + 7.3
for i, m in enumerate((86, 81, 78, 74)):
    put("music", marimba(m, 2.2), OFF + .45 + i * .42, .16, -.2 + .1 * i)

# ------------------------------------------------------------- foley, on picture
F(tick(), .60, 2.4)
F(tick(), .75, 1.4)
F(tick(), .92, 2.4)
hum = np.sin(2 * np.pi * 100 * T(6)) * np.minimum(1, T(6) / .1) * np.exp(-T(6) * .5)
F(hum, .92, .025)
F(squish(.5), 1.35, .9)
F(squish(.6), 1.8, 1.3)
F(pop(76), 2.72, .5, -.15)
F(pop(79), 2.80, .5, .15)
for at in (3.0, 4.3, 5.5):
    F(pop(88), at, .12)
F(squish(.2), 4.45, .5, .3)
F(squish(.25, False), 6.8, .8)
B = 3 * BAR
F(boing(), B + .22, .16)
F(thud(1.3), B + .85, .8)
for i in range(7):
    F(pop(67 + [0, 2, 4, 7, 9, 12, 14][i]), B + .9 + i * .1, .38, -.6 + .2 * i)
    F(squish(.14), B + .88 + i * .1, .35, -.6 + .2 * i)
B = 5 * BAR
for h, w in ((.75, 1.5), (1.35, 1.2), (1.95, .8), (2.25, .8), (4.05, .6)):
    F(thud(w), B + h, .75, .25)
for h in (2.6, 3.2):
    F(squish(.16, False), B + h - .04, 1.1, .25)
    F(pop(64), B + h, .5, .25)
    for i in range(5):
        F(tick(), B + h + .3 + .07 * i, .5, .1 * i)
F(squish(2.4), B + 5.0, .18, .3)
B = 9 * BAR
for a in (1.0, 2.3, 3.6):
    F(tick(), B + a, 1.6, -.4)
    F(tick(), B + a + .82, 1.2, -.4)
    F(thud(.5), B + a + .85, .5, .3)
    F(pop(74), B + a + .86, .3, .3)
for i in range(6):
    F(pop(69 + 2 * i), B + 4.6 + i * .06, .25, .3)
F(boing(), B + 5.0, .13, -.4)
F(thud(1.), B + 5.4, .6, -.4)
B = 12 * BAR
for a in (.6, 2.45, 4.25):
    F(boing(320, 700, .4), B + a, .12)
    F(thud(.7), B + a + .5, .5)
for i in range(3):
    for k in range(2):
        F(squish(.5), B + .9 + i * 1.8 + k * .3, .55, -.5 + i * .5)
        F(thud(.8), B + 1.35 + i * 1.8 + k * .3, .4, -.5 + i * .5)
B = A0
F(thud(.6), B + 1.0, .6, -.5)
for a in (2.0, 3.0, 3.25, 5.0, 7.6, 8.55):
    F(pop(86), B + a, .10)
sl = T(1.2)
F(filt(rng.normal(size=len(sl)), "bandpass", (300, 1500)) * (.4 + .6 * np.abs(np.sin(sl * 11))) * np.sin(np.pi * sl / 1.2), B + 4.75, .35, .4)
F(whoosh(.5), B + 5.6, .3, .7)
for i in range(4):
    F(thud(.3), B + 6.15 + i * .14, .25, .3 - .15 * i)
for a in (6.9, 7.8):
    F(thud(.6), B + a + .5, .65, -.5)
for i in range(5):
    F(paper(.16), P0 + .1 + i * .21, .5, -.2 + .1 * i)
F(whoosh(2.6), P0 + 1.6, .35)
B = 23 * BAR
for i, a in enumerate((.72, 1.42, 2.02, 2.62)):
    F(squish(.22), B + a - .12, .4, -.4 + .25 * i)
    F(tick(), B + a + .12, 2.2, -.4 + .25 * i)
    F(pop(66 + 3 * i), B + a + .12, .3, -.4 + .25 * i)
B = 25 * BAR
for a, p in ((.15, -.4), (.75, .4)):
    F(thud(2.), B + a, 1.1, p)
F(whoosh(3.6), W0 + .8, .25)
F(squish(.4, False), W0 + 4.9, .6)
F(squish(.35), W0 + 5.9, .5)
F(tick(), OFF, 3.)
F(thud(.4), OFF, .3)
for a in (8.4, 8.75, 12.2):
    F(pop(88), W0 + a, .13)


# ------------------------------------------------------------- mix
def room(x, d, f, seed):
    r = np.random.default_rng(seed)
    t = T(d)
    o = np.zeros_like(x)
    for c in (0, 1):
        ir = filt(r.normal(size=len(t)), "lowpass", f) * np.exp(-t * 6.9 / d)
        ir[:int(.012 * SR)] = 0
        ir /= np.sqrt((ir ** 2).sum())
        o[:, c] = fftconvolve(x[:, c], ir)[:len(x)]
    return o


m = bus["dry"] + bus["music"] + .22 * room(bus["music"], 1.7, 5200, 1) + bus["foley"] * .62 + .10 * room(bus["foley"], .6, 4000, 2)
# the beat stops dead when the answers card appears and when the lamp goes out
m = np.stack([filt(m[:, c], "highpass", 28) for c in (0, 1)], 1)
m += .7 * np.stack([filt(m[:, c], "highpass", 2200, 1) for c in (0, 1)], 1)  # a little air
env = np.sqrt(filt((m ** 2).mean(1), "lowpass", 4, 1).clip(1e-9))
m *= (np.minimum(1, (.16 / env)) ** .35)[:, None]
m = np.tanh(m * 1.5) / 1.5
m = m[:int(END * SR)]
m[-int(.5 * SR):] *= np.linspace(1, 0, int(.5 * SR))[:, None]
m *= .89 / np.abs(m).max()
wavfile.write(sys.argv[1], SR, (m * 32767).astype("<i2"))
