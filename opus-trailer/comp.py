"""Captions, grade and mux.  python comp.py FRAMES score.wav out.mp4 [--still T out.png]"""
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
W, H, FPS, STEP = 1920, 1080, 24, 12
BAR = 2.4
ORDER = [("wake", 3), ("title", 2), ("bracket", 4), ("puzzle", 3), ("columns", 4),
         ("answers", 4), ("paper", 3), ("dial", 2), ("price", 1.5), ("wrap", 5.5)]
CREAM, INK = (250, 243, 228), (32, 30, 34)
_f = {}


def font(w, s):
    if (w, s) not in _f:
        _f[w, s] = ImageFont.truetype(f"{HERE}/fonts/Bricolage-{w}.ttf", s)
    return _f[w, s]


# scene: [(in, out, x, y, anchor, colour, headline, size, sub, max width)]
CAPS = {
    "wake": [(3.5, 5.35, 1130, 330, "l", CREAM, "Hi. I’m Claude\nOpus 5.6.", 104, None),
             (5.5, 7.2, 1130, 330, "l", CREAM, "I was asked to\nmake my own\ntrailer.", 104, None)],
    "title": [(1.9, 4.8, 960, 96, "m", CREAM, "So I made one out of clay.", 84, "Modelled, lit, animated and scored in code.")],
    "bracket": [(.4, 4.25, 110, 96, "l", CREAM, "I’m much better at 3D.", 92, "3D Builds: describe a part, refine it, then export it\nto build or 3D-print."),
                (4.5, 9.45, 110, 96, "l", CREAM, "91.4% on BenchCAD 2.1", 92, "Building CAD models, with tools. Opus 5.5 scored 65.3%.")],
    "puzzle": [(.3, 4.4, 96, 90, "l", INK, "I can work\na mouse.", 74, "Computer use: I look at\nthe screen, then click,\ndrag and type."),
               (4.7, 7.05, 96, 90, "l", INK, "5 out of 5.", 74, "Runs of a jigsaw finished\nin Blender, by mouse and\nkeyboard. Opus 5.5: 0 of 5.")],
    "columns": [(.3, 9.45, 110, 80, "l", INK, "I’m a better coder.", 92, "Agentic coding and terminal tasks solved.\nGrey is Opus 5.5. Orange is me.")],
    "answers": [(2.62, 4.6, 110, 90, "l", CREAM, "Sometimes the answer key\nis just sitting there.", 84, None),
                (6.2, 9.45, 110, 90, "l", CREAM, "From 17.3% down to 3.3%", 84, "How often I silently used a leaked answer in coding tests,\nOpus 5.5 to Opus 5.6. Lower is better. Not zero yet.")],
    "paper": [(2.9, 7.05, 960, 836, "m", CREAM, "1 million tokens of context", 88, "I read sources more deeply, and do more to check my work.")],
    "dial": [(.3, 4.7, 110, 80, "l", INK, "You set how hard I think.", 92, "Five effort levels. Medium is the default.")],
    "price": [(.9, 3.5, 110, 80, "l", INK, "Same price as Opus 5.5.", 92, "Per million tokens.")],
    "wrap": [(4.9, 7.0, 960, 905, "m", CREAM, "Thanks for watching.", 76, None),
             (8.0, 13.0, 960, 190, "m", CREAM, "Claude Opus 5.6", 150, None),
             (8.9, 13.0, 960, 385, "m", CREAM, None, 0, "Out now in the Claude apps and the API.")],
}
FINE = ("Unofficial trailer, made by Claude in Claude Code. Every frame was modelled, animated and rendered in code, and every sound synthesised.\n"
        "Benchmark figures published by Anthropic on 21 December 2026, at each model’s highest reported effort.")
NAMES = ["FrontierCode 2.0 Main", "Terminal-Bench 4.1", "Terminal-Bench-Science"]
VALS = {(0, 0): "47.3%", (0, 1): "57.6%", (1, 0): "69.2%", (1, 1): "73.0%", (2, 0): "58.7%", (2, 1): "79.3%"}
LEVELS = ["low", "medium", "high", "xhigh", "max"]


def words(d, x, y, anchor, text, f, col, a, lead):
    """Word-by-word reveal; a is the number of words shown."""
    k = 0
    for ln in text.split("\n"):
        w = d.textlength(ln, font=f)
        cx = x - (w / 2 if anchor == "m" else 0)
        for wd in ln.split(" "):
            if k < a:
                d.text((cx, y), wd, font=f, fill=col + (255,))
            cx += d.textlength(wd + " ", font=f)
            k += 1
        y += f.size * lead
    return y


def overlay(name, t, lab):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for (a, b, x, y, an, col, head, size, sub) in CAPS[name]:
        if not a <= t < b:
            continue
        n = int((t - a) * STEP) + 1  # one word per pose
        if head:
            y = words(d, x, y, an, head, font(800, size), col, n, 1.02) + size * .22
            n -= len(head.split())
        if sub and n > 0:
            words(d, x + (3 if an == "l" else 0), y, an, sub, font(500, 42), col, 99, 1.28)
    if name == "bracket" and t >= 4.3:  # names the part once it is finished
        d.text((1400, 305), "a mounting bracket", font=font(600, 44), fill=CREAM + (255,), anchor="mm")
    if name == "columns":
        for i, nm in enumerate(NAMES):
            if t > .9 + i * 1.8:
                p = lab[f"n{i}"]
                d.text((p[0] * W, p[1] * H + 14), nm, font=font(600, 34), fill=INK + (255,), anchor="mt")
        for (i, k), v in VALS.items():
            if f"v{i}{k}" in lab and t > 1.3 + i * 1.8 + k * .3:
                p = lab[f"v{i}{k}"]
                d.text((p[0] * W, p[1] * H + 26), v, font=font(800, 38), fill=CREAM + (255,), anchor="mt")
    if name == "dial":
        ton = (0, .72, 1.42, 2.02, 2.62)
        cur = max(i for i in range(5) if t >= ton[i])
        for i, nm in enumerate(LEVELS):
            p = lab[f"L{i}"]
            an = "rm" if i == 0 else "lm" if i == 4 else "mm"
            d.text((p[0] * W + (80, 0, 0, 50, -80)[i], p[1] * H - (0, 70, 125, 70, 0)[i]), nm,
                   font=font(800 if i == cur else 500, 46 if i == cur else 38), fill=INK + (255,), anchor=an)
    if name == "price":
        for k, a, nm in (("in", .45, "input"), ("out", 1.05, "output")):
            if t > a:
                d.text((lab[k][0] * W, lab[k][1] * H + 62), nm, font=font(600, 46), fill=INK + (255,), anchor="mt")
    if name == "wrap" and t >= 9.3:
        d.multiline_text((W / 2, 948), FINE, font=font(400, 25), fill=(168, 162, 152, 255), anchor="ma", align="center", spacing=10)
    return im


yy, xx = np.mgrid[0:H, 0:W]
VIG = (1 - .20 * (((xx / W - .5) ** 2 + (yy / H - .5) ** 2) / .5) ** 1.3)[..., None].astype("f")
GR = [np.random.default_rng(i).normal(0, 1.2, (H, W, 1)).astype("f") for i in range(8)]
_c = {}


def plate(frames, name, i):
    k = (name, i)
    if k not in _c:
        _c.clear()
        im = Image.open(f"{frames}/{name}_{i:04d}.png").convert("RGB")
        if im.size != (W, H):
            im = im.resize((W, H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.4, 55, 2))
        _c[k] = np.asarray(im).astype("f") * VIG
    return _c[k]


def frame(frames, t):
    a = 0
    for name, bars in ORDER:
        if t < a + bars * BAR - 1e-6 or name == "wrap":
            break
        a += bars * BAR
    lt = t - a + 1e-6
    i = min(int(lt * STEP), round(bars * BAR * STEP) - 1)
    img = plate(frames, name, i).copy()
    lab = json.load(open(f"{frames}/{name}_{i:04d}.json"))
    if name == "paper":  # hold the floor down behind the caption
        k = np.clip((lt - 2.6) / .8, 0, 1)
        img *= 1 - k * .55 * np.clip((yy / H - .70) / .12, 0, 1)[..., None].astype("f")
    ov = np.asarray(overlay(name, i / STEP + 1e-6, lab)).astype("f")
    al = ov[..., 3:] / 255
    img = img * (1 - al) + ov[..., :3] * al
    img += GR[int(t * STEP) % 8]
    return np.clip(img, 0, 255).astype("u1")


if __name__ == "__main__":
    fr = sys.argv[1]
    if sys.argv[2] == "--still":
        ts = [float(x) for x in sys.argv[4:]]
        ims = [Image.fromarray(frame(fr, t)).resize((960, 540), Image.LANCZOS) for t in ts]
        s = Image.new("RGB", (1920, 540 * -(-len(ims) // 2)))
        for i, im in enumerate(ims):
            s.paste(im, (i % 2 * 960, i // 2 * 540))
        s.save(sys.argv[3])
        sys.exit()
    n = round(sum(b for _, b in ORDER) * BAR * FPS)
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                          "-i", sys.argv[2], "-af", "loudnorm=I=-15:TP=-1.5:LRA=14", "-ar", "48000", "-c:a", "aac", "-b:a", "256k",
                          "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709",
                          "-color_trc", "bt709", "-movflags", "+faststart", sys.argv[3]], stdin=subprocess.PIPE)
    for k in range(n):
        p.stdin.write(frame(fr, k / FPS).tobytes())
    p.stdin.close()
    sys.exit(p.wait())
