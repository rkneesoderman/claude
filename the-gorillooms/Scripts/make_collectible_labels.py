"""Draws the label art for the collectibles (made-up brands): the 'Minute Made' lemonade can wrap and the
'Mejor' tortilla scoopers bag front. Run with plain Python (Pillow); writes PNGs to Art/Collectibles."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math, os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "Art", "Collectibles")
F = lambda n, s: ImageFont.truetype("C:/Windows/Fonts/" + n, s)

def lemon(d, cx, cy, r, ang=0.0):
    pts = []
    for k in range(64):
        t = 2 * math.pi * k / 64; x = math.cos(t) * r * 1.25; y = math.sin(t) * r
        if abs(math.cos(t)) > 0.93: x *= 1.08                                      # the pointed ends
        a = math.radians(ang); pts.append((cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a)))
    d.polygon(pts, fill=(255, 214, 20), outline=(196, 150, 0), width=6)
    d.ellipse((cx - r * 0.45, cy - r * 0.55, cx - r * 0.05, cy - r * 0.25), fill=(255, 240, 140))

def slice_(d, cx, cy, r):
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(250, 200, 10))
    d.ellipse((cx - r * 0.88, cy - r * 0.88, cx + r * 0.88, cy + r * 0.88), fill=(255, 246, 180))
    for k in range(8):
        a0 = k * 45 + 4; a1 = k * 45 + 41
        d.pieslice((cx - r * 0.8, cy - r * 0.8, cx + r * 0.8, cy + r * 0.8), a0, a1, fill=(255, 225, 60))

# ---- the can wrap: 2048 x 1024 goes once round the can (u) and bottom to top of the label band (v)
W, H = 2048, 1024
im = Image.new("RGB", (W, H), (255, 236, 110)); d = ImageDraw.Draw(im)
for y in range(H):                                   # sunny gradient, paler at the top
    c = int(255 - 30 * y / H); d.line([(0, y), (W, y)], fill=(255, max(196, c), int(90 + 60 * (1 - y / H))))
d.rectangle((0, 0, W, 70), fill=(30, 120, 40)); d.rectangle((0, H - 70, W, H), fill=(30, 120, 40))   # green bands
for half in (0, W // 2):                               # the front design twice round the can
    x0 = half + W // 4
    d.text((x0, 250), "Minute", font=F("ariblk.ttf", 150), fill=(20, 95, 35), anchor="mm")
    d.text((x0, 400), "MADE", font=F("ariblk.ttf", 170), fill=(20, 95, 35), anchor="mm")
    d.text((x0, 545), "LEMONADE", font=F("arialbd.ttf", 96), fill=(230, 60, 30), anchor="mm")
    lemon(d, x0 - 150, 760, 105, -20); slice_(d, x0 + 130, 770, 120)
    for k in range(6):                                  # leaves
        a = math.radians(-60 + k * 25); lx, ly = x0 - 40 + math.cos(a) * 40, 690 + math.sin(a) * 20
        d.ellipse((lx - 28, ly - 12, lx + 28, ly + 12), fill=(60, 160, 60))
    d.text((x0, 930), "12 FL OZ (355 mL)", font=F("arialbd.ttf", 44), fill=(60, 60, 40), anchor="mm")
im = im.filter(ImageFilter.SMOOTH)
im.save(os.path.join(OUT, "T_LemonadeCan.png"))

# ---- the bag front: 1024 x 1024, mapped onto the front of the puffy bag. Purple, with a big clear window
# in the middle that shows the scoop chips inside (painted, so it costs nothing to draw on the Quest)
S = 1024
im = Image.new("RGB", (S, S), (90, 30, 140)); d = ImageDraw.Draw(im)
for y in range(S):
    t = y / S; d.line([(0, y), (S, y)], fill=(int(120 - 50 * t), int(40 - 20 * t), int(175 - 55 * t)))
WX0, WY0, WX1, WY1 = 150, 420, 874, 900                     # the clear window
d.rounded_rectangle((WX0, WY0, WX1, WY1), 70, fill=(222, 214, 200))
chips = [(260, 520, -15), (430, 500, 20), (610, 530, -5), (770, 520, 25), (330, 650, 10), (520, 640, -20),
         (700, 660, 5), (250, 790, 30), (440, 790, -10), (630, 800, 15), (800, 780, -25)]
for (cx, cy, a) in chips:
    pts = []
    for k in range(40):
        t = 2 * math.pi * k / 40; r = 88 * (1 + 0.08 * math.sin(5 * t)); x, y = math.cos(t) * r, math.sin(t) * r * 0.8
        aa = math.radians(a); pts.append((cx + x * math.cos(aa) - y * math.sin(aa), cy + x * math.sin(aa) + y * math.cos(aa)))
    d.polygon(pts, fill=(226, 172, 72), outline=(170, 110, 30), width=5)
    d.ellipse((cx - 50, cy - 34, cx + 50, cy + 34), fill=(198, 142, 52))
    for k in range(8):
        px, py = cx + 62 * math.cos(k * 2.1), cy + 44 * math.sin(k * 1.7); d.ellipse((px - 4, py - 4, px + 4, py + 4), fill=(150, 95, 30))
mask = Image.new("L", (S, S), 0); ImageDraw.Draw(mask).rounded_rectangle((WX0, WY0, WX1, WY1), 70, fill=255)
clip = Image.new("RGB", (S, S), (90, 30, 140)); clip.paste(im, (0, 0), mask)
im = Image.composite(im, Image.new("RGB", (S, S)), mask)
base = Image.new("RGB", (S, S)); bd = ImageDraw.Draw(base)
for y in range(S):
    t = y / S; bd.line([(0, y), (S, y)], fill=(int(120 - 50 * t), int(40 - 20 * t), int(175 - 55 * t)))
base.paste(im, (0, 0), mask); im = base; d = ImageDraw.Draw(im)
gl = Image.new("L", (S, S), 0); gd = ImageDraw.Draw(gl)                                      # shine on the clear plastic
gd.polygon([(WX0 + 40, WY0 + 20), (WX0 + 190, WY0 + 20), (WX0 + 60, WY1 - 30), (WX0 - 10, WY1 - 30)], fill=110)
gd.polygon([(WX0 + 230, WY0 + 20), (WX0 + 280, WY0 + 20), (WX0 + 150, WY1 - 30), (WX0 + 100, WY1 - 30)], fill=70)
gl = Image.composite(gl, Image.new("L", (S, S), 0), mask).filter(ImageFilter.GaussianBlur(6))
im.paste(Image.new("RGB", (S, S), (255, 255, 255)), (0, 0), gl)
d.rounded_rectangle((WX0, WY0, WX1, WY1), 70, outline=(235, 225, 255), width=8)
d.text((S / 2, 140), "Mejor", font=F("ariblk.ttf", 170), fill=(255, 255, 255), anchor="mm", stroke_width=6, stroke_fill=(50, 10, 80))
d.text((S / 2, 285), "TORTILLA SCOOPERS", font=F("ariblk.ttf", 70), fill=(255, 215, 40), anchor="mm", stroke_width=4, stroke_fill=(50, 10, 80))
d.text((S / 2, 370), "bite-size scoops", font=F("arialbi.ttf", 44), fill=(230, 210, 255), anchor="mm")
d.text((S / 2, 965), "NET WT 11 OZ", font=F("arialbd.ttf", 40), fill=(230, 210, 255), anchor="mm")
im.save(os.path.join(OUT, "T_ScoopersBag.png"))
print("labels done")
