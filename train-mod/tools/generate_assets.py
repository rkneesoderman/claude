#!/usr/bin/env python3
"""Generates every texture, model, blockstate, loot table, recipe, tag and lang entry for All Aboard!.

Run from the train-mod folder:  python3 tools/generate_assets.py
Needs Pillow. Output is deterministic, so re-running only changes what you changed here.
Keep LIVERIES in sync with src/main/java/com/allaboard/Livery.java.
"""
import gzip
import json
import math
import struct
import random
import shutil
from pathlib import Path

from PIL import Image, ImageDraw

MOD = "allaboard"
ROOT = Path(__file__).resolve().parent.parent / "src" / "main" / "resources"
ASSETS = ROOT / "assets" / MOD
DATA = ROOT / "data" / MOD

# ---------------------------------------------------------------- liveries
# stripes: list of (first_row, last_row, colour) on the 16px-tall body texture (row 0 = top)
LIVERIES = {
    "shinkansen": dict(
        name="Shinkansen", base=(243, 244, 246), finish="smooth", roof=(222, 226, 231),
        stripes=[(9, 10, (0, 62, 152)), (12, 12, (0, 62, 152))],
        seat="fabric", seat_color=(38, 78, 168), dyes=["white", "blue"]),
    "streetcar": dict(
        name="Streetcar", base=(236, 222, 182), finish="smooth", roof=(72, 72, 74),
        stripes=[(7, 7, (204, 164, 62)), (8, 15, (166, 30, 34))],
        seat="wood", seat_color=(150, 98, 52), dyes=["red", "yellow"]),
    "metra": dict(
        name="Metra", base=(186, 191, 197), finish="fluted", roof=(150, 154, 160),
        stripes=[(3, 3, (196, 40, 46)), (4, 5, (28, 62, 142))],
        seat="vinyl", seat_color=(70, 96, 146), dyes=["blue", "light_gray"]),
    "amtrak": dict(
        name="Amtrak", base=(196, 200, 205), finish="fluted", roof=(150, 154, 160),
        stripes=[(6, 6, (192, 32, 42)), (7, 7, (245, 245, 245)), (8, 9, (22, 52, 122))],
        seat="fabric", seat_color=(32, 48, 96), dyes=["red", "blue"]),
    "subway": dict(
        name="Subway", base=(181, 185, 191), finish="fluted", roof=(120, 124, 130),
        stripes=[(5, 6, (232, 122, 30))],
        seat="plastic", seat_color=(226, 128, 40), dyes=["orange", "light_gray"]),
    "light_rail": dict(
        name="Light Rail", base=(238, 240, 236), finish="smooth", roof=(200, 204, 200),
        stripes=[(10, 12, (32, 142, 72))],
        seat="fabric", seat_color=(40, 130, 80), dyes=["white", "green"]),
    "heritage": dict(
        name="Heritage Coach", base=(106, 24, 30), finish="smooth", roof=(42, 40, 38),
        stripes=[(3, 3, (206, 172, 72)), (13, 13, (206, 172, 72))],
        seat="velvet", seat_color=(150, 26, 38), dyes=["red", "black"]),
    "freight": dict(
        name="Freight Car", base=(126, 60, 34), finish="riveted", roof=(98, 62, 44),
        stripes=[],
        seat="leather", seat_color=(96, 58, 34), dyes=["brown", "black"]),
    "diesel": dict(
        name="Diesel Locomotive", base=(236, 190, 32), finish="smooth", roof=(60, 60, 62),
        stripes=[(11, 11, (30, 30, 30)), (14, 15, (180, 32, 30))], hazard=(12, 13),
        seat="leather", seat_color=(40, 40, 42), dyes=["yellow", "black"]),
    "monorail": dict(
        name="Monorail", base=(244, 246, 248), finish="smooth", roof=(214, 220, 224),
        stripes=[(4, 5, (0, 152, 164)), (11, 11, (0, 152, 164))],
        seat="plastic", seat_color=(0, 150, 160), dyes=["white", "cyan"]),
    "tgv": dict(
        name="TGV", base=(204, 208, 215), finish="smooth", roof=(176, 180, 188),
        stripes=[(9, 11, (30, 44, 112)), (12, 12, (150, 158, 172))],
        seat="fabric", seat_color=(70, 84, 130), dyes=["gray", "blue"]),
    "maglev": dict(
        name="Maglev", base=(246, 247, 250), finish="smooth", roof=(226, 230, 236),
        stripes=[(3, 4, (112, 52, 164)), (11, 11, (150, 156, 166))],
        seat="fabric", seat_color=(96, 70, 150), dyes=["white", "purple"]),
    "ice": dict(
        name="ICE", base=(242, 243, 245), finish="smooth", roof=(214, 218, 222),
        stripes=[(12, 13, (214, 20, 30))],
        seat="fabric", seat_color=(60, 62, 70), dyes=["white", "red"]),
    "eurostar": dict(
        name="Eurostar", base=(36, 46, 72), finish="smooth", roof=(60, 66, 80),
        stripes=[(11, 11, (242, 196, 36)), (13, 13, (242, 196, 36))],
        seat="fabric", seat_color=(46, 60, 96), dyes=["yellow", "blue"]),
}

# Seat styles that get the classic (wood / velvet / leather) seat model instead of the modern reclining one.
CLASSIC_SEATS = {"wood", "velvet", "leather"}

GLASS = (52, 76, 98)

POLE_COLORS = {"grab_pole": (232, 196, 36), "steel_handrail": (196, 200, 206), "red_grab_pole": (200, 40, 40),
               "blue_grab_pole": (40, 90, 200), "green_grab_pole": (40, 160, 80), "orange_grab_pole": (236, 128, 30)}


# ---------------------------------------------------------------- helpers
def clamp(v):
    return max(0, min(255, int(v)))


def shade(c, f):
    return tuple(clamp(x * f) for x in c[:3])


def jitter(rng, c, amount=6):
    d = rng.randint(-amount, amount)
    return tuple(clamp(x + d) for x in c[:3])


def write_json(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, indent=2) + "\n")


def save_png(img, name):
    path = ASSETS / "textures" / "block" / f"{name}.png"
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)


def save_item_png(img, name):
    path = ASSETS / "textures" / "item" / f"{name}.png"
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)


def new_img(mode="RGBA"):
    return Image.new(mode, (16, 16), (0, 0, 0, 0))


def fill_noise(img, rng, color, amount=5, box=(0, 0, 16, 16)):
    px = img.load()
    for y in range(box[1], box[3]):
        for x in range(box[0], box[2]):
            px[x, y] = jitter(rng, color, amount) + (255,)


# ---------------------------------------------------------------- textures
def body_texture(key, lv, striped):
    rng = random.Random(f"{key}-body-{striped}")
    img = new_img()
    px = img.load()
    base = lv["base"]
    for y in range(16):
        for x in range(16):
            c = base
            if lv["finish"] == "fluted":
                c = shade(base, 1.08 if x % 2 == 0 else 0.93)
            px[x, y] = jitter(rng, c, 3) + (255,)
    if striped:
        for first, last, col in lv["stripes"]:
            for y in range(first, last + 1):
                for x in range(16):
                    px[x, y] = jitter(rng, col, 3) + (255,)
        if "hazard" in lv:
            a, b = lv["hazard"]
            for y in range(a, b + 1):
                for x in range(16):
                    black = ((x + y) // 2) % 2 == 0
                    px[x, y] = ((28, 28, 28) if black else base) + (255,)
    if lv["finish"] == "riveted":
        for x in range(16):
            px[x, 0] = shade(base, 0.75) + (255,)
        for x in (2, 13):
            for y in (3, 8, 13):
                px[x, y] = shade(base, 1.25) + (255,)
                px[x, y + 1] = shade(base, 0.7) + (255,)
        for y in range(16):
            px[15, y] = shade(base, 0.8) + (255,)
    return img


def roof_texture(key, lv):
    rng = random.Random(f"{key}-roof")
    img = new_img()
    px = img.load()
    for y in range(16):
        for x in range(16):
            c = lv["roof"]
            if y % 4 == 0:
                c = shade(c, 1.12)
            elif y % 4 == 1:
                c = shade(c, 0.88)
            px[x, y] = jitter(rng, c, 4) + (255,)
    return img


def window_texture(key, lv):
    rng = random.Random(f"{key}-window")
    img = new_img()
    px = img.load()
    frame = shade(lv["base"], 0.9)
    for y in range(16):
        for x in range(16):
            if y < 2 or y > 13 or x == 0 or x == 15:
                px[x, y] = jitter(rng, frame, 3) + (255,)
            else:
                px[x, y] = GLASS + (110,)
    # rubber seal
    for x in range(1, 15):
        px[x, 2] = (40, 40, 42, 255)
        px[x, 13] = (40, 40, 42, 255)
    for y in range(2, 14):
        px[1, y] = (40, 40, 42, 255)
        px[14, y] = (40, 40, 42, 255)
    # reflection
    for i in range(5):
        x, y = 4 + i, 11 - i * 2
        for dy in (0, 1):
            if 3 <= y + dy <= 12:
                px[x, y + dy] = (210, 230, 245, 150)
    return img


def ribbon_window_texture(key, lv):
    """A window with frame only at top and bottom, so a row of them reads as one long window band."""
    img = window_texture(key, lv)
    px = img.load()
    for y in range(3, 13):
        for x in (0, 1, 14, 15):
            px[x, y] = GLASS + (110,)
    return img


def sliding_door_textures(key, lv):
    rng = random.Random(f"{key}-sliding")
    base = lv["base"]
    bottom, top = new_img(), new_img()
    for img, is_top in ((bottom, False), (top, True)):
        px = img.load()
        for y in range(16):
            for x in range(16):
                c = base
                if lv["finish"] == "fluted":
                    c = shade(base, 1.06 if x % 2 == 0 else 0.95)
                px[x, y] = jitter(rng, c, 3) + (255,)
        # rubber seal along the leading edge, yellow warning edge
        for y in range(16):
            px[15, y] = (30, 30, 32, 255)
            px[14, y] = (230, 196, 40, 255)
            px[0, y] = shade(base, 0.72) + (255,)
        if is_top:
            for x in range(16):
                px[x, 0] = shade(base, 0.72) + (255,)
            for y in range(1, 15):
                for x in range(3, 12):
                    edge = y in (1, 14) or x in (3, 11)
                    px[x, y] = (34, 34, 36, 255) if edge else shade(GLASS, 1.2) + (255,)
            for i in range(4):
                px[5 + i, 11 - i * 2] = (200, 222, 240, 255)
                px[5 + i, 12 - i * 2] = (200, 222, 240, 255)
        else:
            for y in range(0, 6):
                for x in range(3, 12):
                    edge = y in (0, 5) or x in (3, 11)
                    px[x, y] = (34, 34, 36, 255) if edge else shade(GLASS, 1.2) + (255,)
            for x in range(16):
                px[x, 15] = (40, 40, 42, 255)
    item = new_img()
    item.paste(top.resize((8, 8), Image.NEAREST), (4, 0))
    item.paste(bottom.resize((8, 8), Image.NEAREST), (4, 8))
    return bottom, top, item


def door_textures(key, lv):
    rng = random.Random(f"{key}-door")
    base = lv["base"]
    edge = shade(base, 0.7)
    bottom, top = new_img(), new_img()
    for img, is_top in ((bottom, False), (top, True)):
        px = img.load()
        for y in range(16):
            for x in range(16):
                c = base
                if lv["finish"] == "fluted":
                    c = shade(base, 1.06 if x % 2 == 0 else 0.95)
                px[x, y] = jitter(rng, c, 3) + (255,)
        for i in range(16):
            px[0, i] = edge + (255,)
            px[15, i] = edge + (255,)
        if is_top:
            for x in range(16):
                px[x, 0] = edge + (255,)
            for y in range(2, 13):
                for x in range(3, 13):
                    px[x, y] = shade(GLASS, 1.2) + (255,)
            for i in range(4):
                px[5 + i, 10 - i * 2] = (200, 222, 240, 255)
                px[5 + i, 11 - i * 2] = (200, 222, 240, 255)
        else:
            for x in range(16):
                px[x, 15] = edge + (255,)
            # yellow step edge and grab handle
            for x in range(1, 15):
                px[x, 14] = (230, 196, 40, 255)
            for y in range(1, 6):
                px[12, y] = (60, 60, 62, 255)
    item = new_img()
    small_b = bottom.resize((8, 8), Image.NEAREST)
    small_t = top.resize((8, 8), Image.NEAREST)
    item.paste(small_t, (4, 0))
    item.paste(small_b, (4, 8))
    return bottom, top, item


def seat_textures(key, lv):
    rng = random.Random(f"{key}-seat")
    col = lv["seat_color"]
    fabric = new_img()
    px = fabric.load()
    style = lv["seat"]
    for y in range(16):
        for x in range(16):
            c = col
            if style == "fabric":
                c = shade(col, 1.12 if (x // 2 + y // 2) % 2 == 0 else 0.92)
            elif style == "velvet":
                c = shade(col, 1.0 + 0.15 * ((x * 3 + y) % 5 == 0))
            elif style == "wood":
                c = shade(col, 0.8 if y % 4 == 3 else 1.0 + 0.04 * ((x + y * 7) % 3))
            elif style == "plastic":
                c = shade(col, 1.15 if y in (1, 2) else 1.0)
            elif style == "vinyl":
                c = shade(col, 0.85 if y % 5 == 4 else 1.0)
            elif style == "leather":
                c = shade(col, 1.15 if (x * 5 + y * 3) % 11 == 0 else 1.0)
            px[x, y] = jitter(rng, c, 4) + (255,)
    return fabric


def shared_textures():
    rng = random.Random("shared")
    tex = {}

    def solid(name, color, amount=5):
        img = new_img()
        fill_noise(img, rng, color, amount)
        tex[name] = img
        return img

    # seat frame
    img = solid("seat_frame", (120, 124, 130), 4)
    px = img.load()
    for x in range(16):
        px[x, 0] = (160, 164, 170, 255)

    # bogie frame and wheel
    img = solid("bogie_frame", (52, 52, 56), 5)
    px = img.load()
    for x in range(1, 15, 4):
        px[x, 3] = (90, 90, 96, 255)
        px[x, 12] = (90, 90, 96, 255)
    wheel = new_img()
    d = ImageDraw.Draw(wheel)
    d.ellipse((0, 0, 15, 15), fill=(70, 70, 74, 255), outline=(150, 150, 156, 255))
    d.ellipse((5, 5, 10, 10), fill=(110, 110, 116, 255))
    d.point((7, 7), fill=(40, 40, 40, 255))
    tex["wheel"] = wheel

    solid("pantograph_metal", (58, 60, 64), 4)
    solid("pantograph_insulator", (190, 120, 60), 6)
    solid("light_housing", (40, 40, 44), 4)

    lens = new_img()
    d = ImageDraw.Draw(lens)
    d.rectangle((0, 0, 15, 15), fill=(40, 40, 44, 255))
    d.ellipse((1, 1, 14, 14), fill=(255, 250, 210, 255), outline=(200, 200, 190, 255))
    d.ellipse((4, 4, 8, 8), fill=(255, 255, 255, 255))
    tex["headlight_lens"] = lens

    red = new_img()
    d = ImageDraw.Draw(red)
    d.rectangle((0, 0, 15, 15), fill=(40, 40, 44, 255))
    d.ellipse((2, 2, 13, 13), fill=(220, 30, 30, 255), outline=(140, 10, 10, 255))
    d.ellipse((5, 5, 8, 8), fill=(255, 120, 110, 255))
    tex["taillight_lens"] = red

    sign = new_img()
    px = sign.load()
    for y in range(16):
        for x in range(16):
            px[x, y] = (18, 18, 20, 255)
    # dot-matrix "text" on rows 5-10
    pattern = ["1011101110111010", "1010101000100010", "1011101110111011", "1010001000101010"]
    for r, row in enumerate(pattern):
        for x, ch in enumerate(row):
            if ch == "1" and 1 <= x <= 14:
                px[x, 6 + r] = (255, 150, 20, 255)
    for x in range(16):
        px[x, 4] = (60, 60, 64, 255)
        px[x, 11] = (60, 60, 64, 255)
    tex["destination_sign"] = sign

    rack = new_img()
    px = rack.load()
    for y in range(16):
        for x in range(16):
            if x % 3 == 0 or y % 5 == 0:
                px[x, y] = jitter(rng, (170, 174, 180), 4) + (255,)
    tex["luggage_rack"] = rack

    solid("coupler", (44, 44, 46), 6)

    light = new_img()
    px = light.load()
    for y in range(16):
        for x in range(16):
            edge = x in (0, 15) or y in (0, 15)
            px[x, y] = ((150, 152, 156, 255) if edge else (255, 255, 244, 255))
    tex["ceiling_light"] = light

    solid("grab_pole", (232, 196, 36), 6)
    img = solid("steel_handrail", (196, 200, 206), 6)
    solid("catenary_wire", (54, 40, 30), 4)
    img = solid("catenary_mast", (140, 146, 150), 5)
    px = img.load()
    for y in range(0, 16, 4):
        for x in range(16):
            px[x, y] = (116, 120, 124, 255)

    floor = new_img()
    px = floor.load()
    for y in range(16):
        for x in range(16):
            c = (86, 88, 92)
            if (x % 4 == 1 and y % 4 == 1):
                c = (110, 112, 116)
            px[x, y] = jitter(rng, c, 3) + (255,)
    tex["train_floor"] = floor

    panel = new_img()
    px = panel.load()
    for y in range(16):
        for x in range(16):
            c = (226, 218, 196)
            if y == 15:
                c = (180, 174, 158)
            px[x, y] = jitter(rng, c, 3) + (255,)
    tex["interior_panel"] = panel

    img = solid("seat_shell", (58, 60, 66), 3)
    px = img.load()
    for x in range(16):
        px[x, 0] = (84, 86, 92, 255)
    cover = new_img()
    px = cover.load()
    for y in range(16):
        for x in range(16):
            c = (246, 246, 242) if (x + y) % 3 else (226, 226, 222)
            px[x, y] = c + (255,)
    tex["headrest_cover"] = cover
    img = solid("seat_wood_rail", (112, 66, 34), 4)
    px = img.load()
    for y in range(16):
        for x in range(16):
            if (x * 3 + y) % 7 == 0:
                px[x, y] = (92, 52, 26, 255)
    img = solid("brass", (196, 160, 70), 6)

    spring = new_img()
    px = spring.load()
    for y in range(16):
        for x in range(16):
            px[x, y] = ((70, 74, 80, 255) if y % 3 == 0 else (150, 120, 40, 255))
    tex["bogie_spring"] = spring
    img = solid("axle_box", (72, 72, 76), 4)
    px = img.load()
    for i in range(16):
        px[i, 0] = (110, 110, 116, 255)
        px[0, i] = (110, 110, 116, 255)
    img = solid("traction_motor", (90, 96, 104), 5)
    px = img.load()
    for y in range(0, 16, 3):
        for x in range(16):
            px[x, y] = (64, 68, 74, 255)

    solid("strap", (34, 34, 36), 3)
    solid("strap_handle", (240, 240, 236), 3)

    img = solid("guideway_concrete", (168, 166, 160), 7)
    px = img.load()
    for x in range(16):
        px[x, 15] = (140, 138, 132, 255)
    img = solid("guideway_steel", (96, 104, 112), 4)
    px = img.load()
    for x in range(0, 16, 2):
        for y in range(16):
            if y % 4 == 0:
                px[x, y] = (140, 150, 160, 255)

    for name, color in POLE_COLORS.items():
        if name not in ("grab_pole", "steel_handrail"):
            solid(name, color, 6)

    gang = new_img()
    px = gang.load()
    for y in range(16):
        for x in range(16):
            c = (30, 30, 32) if x % 3 else (62, 62, 66)
            px[x, y] = jitter(rng, c, 3) + (255,)
    tex["gangway"] = gang
    return tex


# ---------------------------------------------------------------- models
def tx(name):
    return f"{MOD}:block/{name}"


def block_model(name, model):
    write_json(ASSETS / "models" / "block" / f"{name}.json", model)


def item_model_block(name, model_name=None):
    write_json(ASSETS / "models" / "item" / f"{name}.json",
               {"parent": f"{MOD}:block/{model_name or name}"})


def item_model_generated(name, texture):
    write_json(ASSETS / "models" / "item" / f"{name}.json",
               {"parent": "minecraft:item/generated", "textures": {"layer0": texture}})


def blockstate(name, obj):
    write_json(ASSETS / "blockstates" / f"{name}.json", obj)


Y_ROT = {"north": 0, "east": 90, "south": 180, "west": 270}


def facing_blockstate(name, model=None):
    model = model or name
    variants = {}
    for facing, y in Y_ROT.items():
        v = {"model": f"{MOD}:block/{model}"}
        if y:
            v["y"] = y
        variants[f"facing={facing}"] = v
    blockstate(name, {"variants": variants})


def simple_blockstate(name):
    blockstate(name, {"variants": {"": {"model": f"{MOD}:block/{name}"}}})


def slab_blockstate(name, double_model):
    blockstate(name, {"variants": {
        "type=bottom": {"model": f"{MOD}:block/{name}"},
        "type=top": {"model": f"{MOD}:block/{name}_top"},
        "type=double": {"model": f"{MOD}:block/{double_model}"},
    }})


def slab_models(name, texture):
    t = {"bottom": texture, "top": texture, "side": texture}
    block_model(name, {"parent": "minecraft:block/slab", "textures": t})
    block_model(name + "_top", {"parent": "minecraft:block/slab_top", "textures": t})


def door_assets(name, bottom_tex, top_tex):
    for part in ("bottom_left", "bottom_left_open", "bottom_right", "bottom_right_open",
                 "top_left", "top_left_open", "top_right", "top_right_open"):
        block_model(f"{name}_{part}", {
            "parent": f"minecraft:block/door_{part}",
            "render_type": "minecraft:cutout",
            "textures": {"bottom": bottom_tex, "top": top_tex}})
    variants = {}
    for facing, base in (("east", 0), ("south", 90), ("west", 180), ("north", 270)):
        for half, hname in (("lower", "bottom"), ("upper", "top")):
            for hinge in ("left", "right"):
                for is_open in (False, True):
                    model = f"{MOD}:block/{name}_{hname}_{hinge}" + ("_open" if is_open else "")
                    y = base
                    if is_open:
                        y = (base + (90 if hinge == "left" else 270)) % 360
                    v = {"model": model}
                    if y:
                        v["y"] = y
                    key = f"facing={facing},half={half},hinge={hinge},open={str(is_open).lower()}"
                    variants[key] = v
    blockstate(name, {"variants": variants})


def faces(texture, cull=None, only=None, uv_map=None):
    """All six faces with one texture; cull maps face->cullface; only restricts which faces exist."""
    out = {}
    for f in ("north", "east", "south", "west", "up", "down"):
        if only and f not in only:
            continue
        face = {"texture": texture}
        if cull and f in cull:
            face["cullface"] = cull[f]
        if uv_map and f in uv_map:
            face["uv"] = uv_map[f]
        out[f] = face
    return out


def auto_uv(face, frm, to):
    """The UV Minecraft would pick for a face, shifted to stay inside the 16x16 texture.
    Without this, parts that stick out of the block (tall seat backs) sample neighbouring textures."""
    uv = auto_uv_raw(face, frm, to)
    for a, b in ((0, 2), (1, 3)):
        lo, hi = min(uv[a], uv[b]), max(uv[a], uv[b])
        shift = -lo if lo < 0 else (16 - hi if hi > 16 else 0)
        uv[a] += shift
        uv[b] += shift
    return uv


def auto_uv_raw(face, frm, to):
    x1, y1, z1 = frm
    x2, y2, z2 = to
    return {"down": [x1, 16 - z2, x2, 16 - z1], "up": [x1, z1, x2, z2],
            "north": [16 - x2, 16 - y2, 16 - x1, 16 - y1], "south": [x1, 16 - y2, x2, 16 - y1],
            "west": [z1, 16 - y2, z2, 16 - y1], "east": [16 - z2, 16 - y2, 16 - z1, 16 - y1]}[face]


def element(frm, to, face_dict, rotation=None):
    for name, face in face_dict.items():
        if "uv" not in face:
            uv = auto_uv(name, frm, to)
            if uv != auto_uv_raw(name, frm, to):
                face["uv"] = uv
    e = {"from": frm, "to": to, "faces": face_dict}
    if rotation:
        e["rotation"] = rotation
    return e


SLOPE = [2, 4, 6, 8, 10, 12, 14, 16]          # keep in sync with SlopeBlock.SLOPE
ROUNDED = [5.5, 9.5, 11.5, 13, 14.5, 15, 15.5, 16]  # keep in sync with SlopeBlock.ROUNDED


def slope_model(name, side_tex, top_tex, heights=SLOPE):
    """Columns two pixels deep, rising from the front (z=0) to the back of the block."""
    elements = []
    for i, h in enumerate(heights):
        fd = {
            "east": {"texture": "#side", "cullface": "east"},
            "west": {"texture": "#side", "cullface": "west"},
            "north": {"texture": "#top"},
            "up": {"texture": "#top"},
            "down": {"texture": "#top", "cullface": "down"},
        }
        if h == 16:
            fd["up"]["cullface"] = "up"
        if i == 0:
            fd["north"]["cullface"] = "north"
        if i == len(heights) - 1:
            fd["south"] = {"texture": "#side", "cullface": "south"}
        elements.append(element([0, 0, 2 * i], [16, h, 2 * i + 2], fd))
    block_model(name, {
        "parent": "minecraft:block/block",
        "textures": {"particle": side_tex, "side": side_tex, "top": top_tex},
        "elements": elements})


RECLINE = {"origin": [8, 7, 13], "axis": "x", "angle": 22.5}


def seat_model(name, fabric_tex, classic):
    """A detailed seat facing north (the side you sit on faces z=0)."""
    textures = {"particle": fabric_tex, "fabric": fabric_tex, "frame": tx("seat_frame"),
                "shell": tx("seat_shell"), "cover": tx("headrest_cover"), "wood": tx("seat_wood_rail"),
                "brass": tx("brass")}
    if classic:
        elements = [
            # four legs and a wooden seat frame
            element([2, 0, 2], [3, 5, 3], faces("#brass", cull={"down": "down"})),
            element([13, 0, 2], [14, 5, 3], faces("#brass", cull={"down": "down"})),
            element([2, 0, 12], [3, 5, 13], faces("#brass", cull={"down": "down"})),
            element([13, 0, 12], [14, 5, 13], faces("#brass", cull={"down": "down"})),
            element([1, 5, 1], [15, 6, 14], faces("#wood")),
            # cushion and its rolled front edge
            element([1.5, 6, 1.5], [14.5, 8.5, 13.5], faces("#fabric")),
            element([1.5, 5.5, 1], [14.5, 8, 2], faces("#fabric")),
            # upright back with buttoned cushion and a wooden top rail
            element([1, 6, 13.5], [15, 18, 15.5], faces("#wood")),
            element([1.5, 8.5, 12.5], [14.5, 17, 13.5], faces("#fabric")),
            element([0.5, 18, 13], [15.5, 19.5, 16], faces("#wood")),
            # wooden armrests on turned posts
            element([0, 10, 2], [1.5, 11, 14], faces("#wood")),
            element([14.5, 10, 2], [16, 11, 14], faces("#wood")),
            element([0.25, 6, 3], [1.25, 10, 4], faces("#brass")),
            element([14.75, 6, 3], [15.75, 10, 4], faces("#brass")),
        ]
    else:
        elements = [
            # pedestal
            element([4, 0, 4], [12, 1, 12], faces("#frame", cull={"down": "down"})),
            element([6.5, 1, 6.5], [9.5, 4, 9.5], faces("#frame")),
            element([1, 4, 1], [15, 5, 13], faces("#shell")),
            # cushion with a soft front roll
            element([1.5, 5, 1.5], [14.5, 8, 13], faces("#fabric")),
            element([1.5, 4.5, 0.75], [14.5, 7.5, 1.5], faces("#fabric")),
            # reclined back: cushion, plastic shell, head-rest cover, fold-down tray
            element([1.5, 7, 12], [14.5, 20, 14.5], faces("#fabric"), RECLINE),
            element([1, 6.5, 14.5], [15, 20.5, 15.5], faces("#shell"), RECLINE),
            element([3, 16.5, 11.5], [13, 20, 12], faces("#cover"), RECLINE),
            element([3, 11, 15.5], [13, 15, 16], faces("#frame"), RECLINE),
            # armrests
            element([0, 8, 2], [1.5, 9.5, 12], faces("#shell")),
            element([14.5, 8, 2], [16, 9.5, 12], faces("#shell")),
            element([0.25, 4, 9], [1.25, 8, 11], faces("#frame")),
            element([14.75, 4, 9], [15.75, 8, 11], faces("#frame")),
        ]
    block_model(name, {"parent": "minecraft:block/block", "textures": textures, "elements": elements})


def bench_model(name, fabric_tex):
    """A long bench that lines up seamlessly with its neighbours (no ends drawn on the sides)."""
    edge = {"east": "east", "west": "west"}
    block_model(name, {
        "parent": "minecraft:block/block",
        "textures": {"particle": fabric_tex, "fabric": fabric_tex, "shell": tx("seat_shell"),
                     "frame": tx("seat_frame")},
        "elements": [
            element([0, 0, 3], [16, 5, 14], faces("#shell", cull=dict(edge, down="down"))),
            element([0, 5, 1], [16, 8, 14], faces("#fabric", cull=edge)),
            element([0, 4.5, 0.5], [16, 7.5, 1], faces("#fabric", cull=edge)),
            element([0, 8, 13], [16, 17, 15], faces("#fabric", cull=edge)),
            element([0, 0, 15], [16, 18, 16], faces("#shell", cull=dict(edge, south="south", down="down"))),
            element([0, 1, 13.5], [16, 2, 15], faces("#frame", cull=edge)),
        ]})


def pole_model(name, thickness, texture):
    lo, hi = 8 - thickness / 2, 8 + thickness / 2
    block_model(name, {
        "parent": "minecraft:block/block",
        "textures": {"particle": texture, "pole": texture},
        "elements": [element([lo, 0, lo], [hi, 16, hi],
                             faces("#pole", cull={"up": "up", "down": "down"}))]})
    blockstate(name, {"variants": {
        "axis=y": {"model": f"{MOD}:block/{name}"},
        "axis=z": {"model": f"{MOD}:block/{name}", "x": 90},
        "axis=x": {"model": f"{MOD}:block/{name}", "x": 90, "y": 90},
    }})


def cube_all(name, texture, render_type=None):
    m = {"parent": "minecraft:block/cube_all", "textures": {"all": texture}}
    if render_type:
        m["render_type"] = render_type
    block_model(name, m)


def shared_models():
    bogie_models()
    guideway_and_strap_models()

    block_model("pantograph", {
        "parent": "minecraft:block/block",
        "textures": {"particle": tx("pantograph_metal"), "metal": tx("pantograph_metal"),
                     "ins": tx("pantograph_insulator")},
        "elements": [
            element([3, 0, 3], [5, 2, 5], faces("#ins", cull={"down": "down"})),
            element([11, 0, 3], [13, 2, 5], faces("#ins", cull={"down": "down"})),
            element([3, 0, 11], [5, 2, 13], faces("#ins", cull={"down": "down"})),
            element([11, 0, 11], [13, 2, 13], faces("#ins", cull={"down": "down"})),
            element([3, 2, 3], [13, 3, 13], faces("#metal")),
            element([7.5, 3, 4], [8.5, 11, 5], faces("#metal"),
                    {"origin": [8, 3, 4.5], "axis": "x", "angle": 22.5}),
            element([7.5, 3, 11], [8.5, 11, 12], faces("#metal"),
                    {"origin": [8, 3, 11.5], "axis": "x", "angle": -22.5}),
            element([1, 10, 7.5], [15, 11, 8.5], faces("#metal")),
            element([0, 11, 7], [16, 12, 9], faces("#metal")),
        ]})
    facing_blockstate("pantograph")

    for name, box, lens in (("headlight", ([3, 3, 0], [13, 13, 4]), "headlight_lens"),
                            ("taillight", ([4, 4, 0], [12, 12, 3]), "taillight_lens")):
        fd = faces("#housing")
        fd["south"] = {"texture": "#lens"}
        fd["north"]["cullface"] = "north"
        block_model(name, {"parent": "minecraft:block/block",
                           "textures": {"particle": tx("light_housing"), "housing": tx("light_housing"),
                                        "lens": tx(lens)},
                           "elements": [element(box[0], box[1], fd)]})
        facing_blockstate(name)

    fd = faces("#back")
    fd["south"] = {"texture": "#sign", "uv": [0, 4, 16, 12]}
    fd["north"]["cullface"] = "north"
    block_model("destination_sign", {"parent": "minecraft:block/block",
                                     "textures": {"particle": tx("destination_sign"),
                                                  "sign": tx("destination_sign"),
                                                  "back": tx("light_housing")},
                                     "elements": [element([0, 4, 0], [16, 12, 2], fd)]})
    facing_blockstate("destination_sign")

    block_model("luggage_rack", {"parent": "minecraft:block/block",
                                 "render_type": "minecraft:cutout",
                                 "textures": {"particle": tx("luggage_rack"), "rack": tx("luggage_rack"),
                                              "frame": tx("seat_frame")},
                                 "elements": [
                                     element([0, 12, 0], [16, 13, 9], faces("#rack")),
                                     element([0, 13, 8], [16, 14, 9], faces("#frame")),
                                     element([1, 13, 0], [2, 16, 1], faces("#frame")),
                                     element([14, 13, 0], [15, 16, 1], faces("#frame")),
                                 ]})
    facing_blockstate("luggage_rack")

    block_model("coupler", {"parent": "minecraft:block/block",
                            "textures": {"particle": tx("coupler"), "c": tx("coupler")},
                            "elements": [
                                element([6, 5, 0], [10, 9, 12], faces("#c", cull={"north": "north"})),
                                element([4, 3, 12], [12, 11, 16], faces("#c", cull={"south": "south"})),
                            ]})
    facing_blockstate("coupler")

    fd = faces("#frame")
    fd["down"] = {"texture": "#light"}
    fd["up"]["cullface"] = "up"
    block_model("ceiling_light", {"parent": "minecraft:block/block",
                                  "textures": {"particle": tx("ceiling_light"), "light": tx("ceiling_light"),
                                               "frame": tx("seat_frame")},
                                  "elements": [element([2, 14, 2], [14, 16, 14], fd)]})
    simple_blockstate("ceiling_light")

    for name in POLE_COLORS:
        connecting_pole_models(name)
    pole_model("catenary_wire", 1, tx("catenary_wire"))
    pole_model("catenary_mast", 6, tx("catenary_mast"))

    for name in ("train_floor", "interior_panel", "gangway"):
        cube_all(name, tx(name))
        simple_blockstate(name)
    slab_models("train_floor_slab", tx("train_floor"))
    slab_blockstate("train_floor_slab", "train_floor")

    for name in SHARED_BLOCKS:
        if name in POLE_COLORS:
            item_model_block(name, name + "_inventory")
        else:
            item_model_block(name)


def bogie_models():
    """Bogies drawn facing north: the car runs north-south, wheels show on the east and west sides."""
    def wheel():
        return {"east": {"texture": "#wheel"}, "west": {"texture": "#wheel"},
                "north": {"texture": "#frame"}, "south": {"texture": "#frame"},
                "up": {"texture": "#frame"}, "down": {"texture": "#frame", "cullface": "down"}}

    elements = []
    for fx1, fx2 in ((0, 2), (14, 16)):
        elements += [
            element([fx1, 6, 0.5], [fx2, 8, 15.5], faces("#frame")),           # top beam of the side frame
            element([fx1, 3, 6], [fx2, 6, 10], faces("#frame")),               # spring plank
            element([fx1, 1.5, 2], [fx2, 4.5, 5], faces("#box")),              # axle boxes
            element([fx1, 1.5, 11], [fx2, 4.5, 14], faces("#box")),
            element([fx1 + 0.25, 4.5, 2.5], [fx2 - 0.25, 6, 4.5], faces("#spring")),
            element([fx1 + 0.25, 4.5, 11.5], [fx2 - 0.25, 6, 13.5], faces("#spring")),
        ]
    for wx1, wx2 in ((2, 3.5), (12.5, 14)):
        elements += [element([wx1, 0, 0.5], [wx2, 6, 6.5], wheel()),
                     element([wx1, 0, 9.5], [wx2, 6, 15.5], wheel())]
    elements += [
        element([3.5, 2.5, 3], [12.5, 3.5, 4], faces("#frame")),                # axles
        element([3.5, 2.5, 12], [12.5, 3.5, 13], faces("#frame")),
        element([2, 6, 5], [14, 8, 11], faces("#frame")),                       # bolster
        element([6, 8, 6], [10, 9, 10], faces("#box")),                         # centre pivot
    ]
    textures = {"particle": tx("bogie_frame"), "frame": tx("bogie_frame"), "wheel": tx("wheel"),
                "box": tx("axle_box"), "spring": tx("bogie_spring"), "motor": tx("traction_motor")}
    block_model("bogie", {"parent": "minecraft:block/block", "textures": textures, "elements": elements})
    facing_blockstate("bogie")
    powered = elements + [
        element([4, 0.5, 5], [12, 5.5, 11], faces("#motor")),                   # traction motor
        element([3.5, 1, 4], [5, 4.5, 5], faces("#box")),                       # gearboxes
        element([11, 1, 11], [12.5, 4.5, 12], faces("#box")),
    ]
    block_model("powered_bogie", {"parent": "minecraft:block/block", "textures": textures, "elements": powered})
    facing_blockstate("powered_bogie")


def guideway_and_strap_models():
    ends = {"north": "north", "south": "south"}
    block_model("maglev_guideway", {
        "parent": "minecraft:block/block",
        "textures": {"particle": tx("guideway_concrete"), "c": tx("guideway_concrete"),
                     "s": tx("guideway_steel")},
        "elements": [
            element([3, 0, 0], [13, 10, 16], faces("#c", cull=dict(ends, down="down"))),
            element([0, 10, 0], [16, 13, 16], faces("#c", cull=ends)),
            element([0, 8, 0], [1.5, 10, 16], faces("#s", cull=ends)),
            element([14.5, 8, 0], [16, 10, 16], faces("#s", cull=ends)),
            element([0, 13, 0], [2, 15, 16], faces("#s", cull=ends)),
            element([14, 13, 0], [16, 15, 16], faces("#s", cull=ends)),
            element([6, 13, 0], [10, 13.5, 16], faces("#s", cull=ends)),
        ]})
    facing_blockstate("maglev_guideway")

    elements = [element([0, 15, 7], [16, 16, 9], faces("#rail", cull={"up": "up", "east": "east", "west": "west"}))]
    for cx in (4, 12):
        elements += [
            element([cx - 0.5, 7.5, 7.75], [cx + 0.5, 15, 8.25], faces("#strap")),
            element([cx - 1.5, 7, 7.5], [cx + 1.5, 7.5, 8.5], faces("#handle")),
            element([cx - 1.5, 4, 7.5], [cx - 1, 7, 8.5], faces("#handle")),
            element([cx + 1, 4, 7.5], [cx + 1.5, 7, 8.5], faces("#handle")),
            element([cx - 1.5, 3.5, 7.5], [cx + 1.5, 4, 8.5], faces("#handle")),
        ]
    block_model("hanging_straps", {
        "parent": "minecraft:block/block",
        "textures": {"particle": tx("strap"), "strap": tx("strap"), "handle": tx("strap_handle"),
                     "rail": tx("steel_handrail")},
        "elements": elements})
    facing_blockstate("hanging_straps")


def connecting_pole_models(name):
    t = {"particle": tx(name), "pole": tx(name)}
    parts = {
        "center": ([7, 7, 7], [9, 9, 9]),
        "arm": ([7, 7, 0], [9, 9, 7]),
        "up": ([7, 9, 7], [9, 16, 9]),
        "down": ([7, 0, 7], [9, 7, 9]),
    }
    for part, (frm, to) in parts.items():
        block_model(f"{name}_{part}", {"parent": "minecraft:block/block", "textures": t,
                                       "elements": [element(frm, to, faces("#pole"))]})
    block_model(f"{name}_inventory", {"parent": "minecraft:block/block", "textures": t,
                                      "elements": [element([7, 0, 7], [9, 16, 9], faces("#pole"))]})
    ref = lambda part: f"{MOD}:block/{name}_{part}"
    multipart = [{"apply": {"model": ref("center")}},
                 {"when": {"up": "true"}, "apply": {"model": ref("up")}},
                 {"when": {"down": "true"}, "apply": {"model": ref("down")}}]
    for facing, y in Y_ROT.items():
        apply = {"model": ref("arm")}
        if y:
            apply["y"] = y
        multipart.append({"when": {facing: "true"}, "apply": apply})
    blockstate(name, {"multipart": multipart})


SHARED_BLOCKS = ["bogie", "powered_bogie", "maglev_guideway", "pantograph", "headlight", "taillight",
                 "destination_sign", "luggage_rack", "coupler", "ceiling_light", "grab_pole", "steel_handrail",
                 "red_grab_pole", "blue_grab_pole", "green_grab_pole", "orange_grab_pole", "hanging_straps",
                 "catenary_wire", "catenary_mast", "train_floor", "train_floor_slab", "interior_panel", "gangway"]

SHARED_NAMES = {
    "bogie": "Bogie (Wheel Truck)", "powered_bogie": "Powered Bogie (with Motor)",
    "maglev_guideway": "Maglev Guideway", "red_grab_pole": "Red Grab Pole", "blue_grab_pole": "Blue Grab Pole",
    "green_grab_pole": "Green Grab Pole", "orange_grab_pole": "Orange Grab Pole",
    "hanging_straps": "Hanging Grab Straps", "pantograph": "Pantograph", "headlight": "Headlight",
    "taillight": "Tail Light", "destination_sign": "Destination Sign", "luggage_rack": "Luggage Rack",
    "coupler": "Coupler", "ceiling_light": "Ceiling Light", "grab_pole": "Grab Pole",
    "steel_handrail": "Steel Handrail", "catenary_wire": "Overhead Catenary Wire",
    "catenary_mast": "Catenary Mast", "train_floor": "Train Floor", "train_floor_slab": "Train Floor Slab",
    "interior_panel": "Interior Wall Panel", "gangway": "Gangway Bellows",
}

LIVERY_PARTS = [("body", "Body Panel"), ("body_plain", "Plain Body Panel"), ("body_slab", "Body Slab"),
                ("roof", "Roof"), ("roof_slab", "Roof Slab"),
                ("roof_edge", "Rounded Roof Edge"), ("window", "Window"),
                ("ribbon_window", "Ribbon Window"), ("window_pane", "Window Pane"), ("door", "Door"),
                ("sliding_door", "Sliding Door"), ("nose", "Nose Slope"), ("seat", "Seat"), ("bench", "Bench")]

DOOR_PARTS = {"door", "sliding_door"}


def livery_assets(key, lv):
    save_png(body_texture(key, lv, True), f"{key}_body")
    save_png(body_texture(key, lv, False), f"{key}_body_plain")
    save_png(roof_texture(key, lv), f"{key}_roof")
    save_png(window_texture(key, lv), f"{key}_window")
    bottom, top, item = door_textures(key, lv)
    save_png(bottom, f"{key}_door_bottom")
    save_png(top, f"{key}_door_top")
    save_item_png(item, f"{key}_door")
    save_png(seat_textures(key, lv), f"{key}_seat")
    save_png(ribbon_window_texture(key, lv), f"{key}_ribbon_window")
    bottom, top, item = sliding_door_textures(key, lv)
    save_png(bottom, f"{key}_sliding_door_bottom")
    save_png(top, f"{key}_sliding_door_top")
    save_item_png(item, f"{key}_sliding_door")
    edge = new_img()
    fill_noise(edge, random.Random(f"{key}-edge"), shade(lv["base"], 0.9), 3)
    save_png(edge, f"{key}_window_edge")

    for part in ("body", "body_plain", "roof"):
        cube_all(f"{key}_{part}", tx(f"{key}_{part}"))
        simple_blockstate(f"{key}_{part}")
    slab_models(f"{key}_body_slab", tx(f"{key}_body_plain"))
    slab_blockstate(f"{key}_body_slab", f"{key}_body_plain")
    slab_models(f"{key}_roof_slab", tx(f"{key}_roof"))
    slab_blockstate(f"{key}_roof_slab", f"{key}_roof")
    cube_all(f"{key}_window", tx(f"{key}_window"), "minecraft:translucent")
    simple_blockstate(f"{key}_window")
    door_assets(f"{key}_door", tx(f"{key}_door_bottom"), tx(f"{key}_door_top"))
    slope_model(f"{key}_nose", tx(f"{key}_body"), tx(f"{key}_body_plain"))
    slope_model(f"{key}_roof_edge", tx(f"{key}_roof"), tx(f"{key}_roof"), ROUNDED)
    facing_blockstate(f"{key}_roof_edge")
    facing_blockstate(f"{key}_nose")
    seat_model(f"{key}_seat", tx(f"{key}_seat"), lv["seat"] in CLASSIC_SEATS)
    facing_blockstate(f"{key}_seat")
    bench_model(f"{key}_bench", tx(f"{key}_seat"))
    facing_blockstate(f"{key}_bench")
    cube_all(f"{key}_ribbon_window", tx(f"{key}_ribbon_window"), "minecraft:translucent")
    simple_blockstate(f"{key}_ribbon_window")
    pane_assets(f"{key}_window_pane", tx(f"{key}_window"), tx(f"{key}_window_edge"))
    sliding_door_assets(key, lv)

    for part, _ in LIVERY_PARTS:
        name = f"{key}_{part}"
        if part in DOOR_PARTS:
            item_model_generated(name, f"{MOD}:item/{name}")
        elif part == "window_pane":
            item_model_generated(name, tx(f"{key}_window"))
        else:
            item_model_block(name)


def pane_assets(name, pane_tex, edge_tex):
    """Thin connecting window panes, built on vanilla's glass pane templates."""
    for part in ("post", "side", "side_alt", "noside", "noside_alt"):
        block_model(f"{name}_{part}", {"parent": f"minecraft:block/template_glass_pane_{part}",
                                       "render_type": "minecraft:translucent",
                                       "textures": {"pane": pane_tex, "edge": edge_tex}})
    ref = lambda part: f"{MOD}:block/{name}_{part}"
    blockstate(name, {"multipart": [
        {"apply": {"model": ref("post")}},
        {"when": {"north": "true"}, "apply": {"model": ref("side")}},
        {"when": {"east": "true"}, "apply": {"model": ref("side"), "y": 90}},
        {"when": {"south": "true"}, "apply": {"model": ref("side_alt")}},
        {"when": {"west": "true"}, "apply": {"model": ref("side_alt"), "y": 90}},
        {"when": {"north": "false"}, "apply": {"model": ref("noside")}},
        {"when": {"east": "false"}, "apply": {"model": ref("noside_alt")}},
        {"when": {"south": "false"}, "apply": {"model": ref("noside_alt"), "y": 90}},
        {"when": {"west": "false"}, "apply": {"model": ref("noside"), "y": 270}},
    ]})


def sliding_door_assets(key, lv):
    """Sliding doors. Models are drawn for facing=east like vanilla doors: the closed panel lies along x=0-2,
    and when open it slides into the wall on its hinge side (z=0 for a left hinge, z=16 for a right one)."""
    name = f"{key}_sliding_door"
    edge_tex = tx(f"{key}_body_plain")
    for half in ("bottom", "top"):
        tex = tx(f"{key}_sliding_door_{half}")
        for hinge in ("left", "right"):
            flip = hinge == "right"
            panel_uv = [16, 0, 0, 16] if flip else [0, 0, 16, 16]
            panel_uv_east = [0, 0, 16, 16] if flip else [16, 0, 0, 16]
            closed = {"west": {"texture": "#door", "uv": panel_uv},
                      "east": {"texture": "#door", "uv": panel_uv_east},
                      "north": {"texture": "#edge", "cullface": "north"},
                      "south": {"texture": "#edge", "cullface": "south"},
                      "up": {"texture": "#edge"}, "down": {"texture": "#edge"}}
            textures = {"particle": tex, "door": tex, "edge": edge_tex}
            block_model(f"{name}_{half}_{hinge}", {
                "parent": "minecraft:block/block", "ambientocclusion": False, "textures": textures,
                "elements": [element([0, 0, 0], [2, 16, 16], closed)]})
            z1, z2 = (14, 16) if flip else (0, 2)
            stub = {"west": {"texture": "#door", "uv": [14, 0, 16, 16]},
                    "east": {"texture": "#door", "uv": [16, 0, 14, 16]},
                    "north": {"texture": "#edge"}, "south": {"texture": "#edge"},
                    "up": {"texture": "#edge"}, "down": {"texture": "#edge"}}
            block_model(f"{name}_{half}_{hinge}_open", {
                "parent": "minecraft:block/block", "ambientocclusion": False, "textures": textures,
                "elements": [element([0, 0, z1], [2, 16, z2], stub)]})
    variants = {}
    for facing, y in (("east", 0), ("south", 90), ("west", 180), ("north", 270)):
        for half, hname in (("lower", "bottom"), ("upper", "top")):
            for hinge in ("left", "right"):
                for is_open in (False, True):
                    v = {"model": f"{MOD}:block/{name}_{hname}_{hinge}" + ("_open" if is_open else "")}
                    if y:
                        v["y"] = y
                    variants[f"facing={facing},half={half},hinge={hinge},open={str(is_open).lower()}"] = v
    blockstate(name, {"variants": variants})


# ---------------------------------------------------------------- data
def loot_self(name):
    write_json(DATA / "loot_tables" / "blocks" / f"{name}.json", {
        "type": "minecraft:block",
        "pools": [{"rolls": 1, "bonus_rolls": 0,
                   "entries": [{"type": "minecraft:item", "name": f"{MOD}:{name}"}],
                   "conditions": [{"condition": "minecraft:survives_explosion"}]}]})


def loot_slab(name):
    write_json(DATA / "loot_tables" / "blocks" / f"{name}.json", {
        "type": "minecraft:block",
        "pools": [{"rolls": 1, "bonus_rolls": 0, "entries": [{
            "type": "minecraft:item", "name": f"{MOD}:{name}",
            "functions": [
                {"function": "minecraft:set_count", "count": 2, "add": False,
                 "conditions": [{"condition": "minecraft:block_state_property", "block": f"{MOD}:{name}",
                                 "properties": {"type": "double"}}]},
                {"function": "minecraft:explosion_decay"}]}]}]})


def loot_door(name):
    write_json(DATA / "loot_tables" / "blocks" / f"{name}.json", {
        "type": "minecraft:block",
        "pools": [{"rolls": 1, "bonus_rolls": 0,
                   "entries": [{"type": "minecraft:item", "name": f"{MOD}:{name}",
                                "conditions": [{"condition": "minecraft:block_state_property",
                                                "block": f"{MOD}:{name}",
                                                "properties": {"half": "lower"}}]}],
                   "conditions": [{"condition": "minecraft:survives_explosion"}]}]})


def ing(item):
    return {"tag": item[1:]} if item.startswith("#") else {"item": item}


def shapeless(name, ingredients, result, count=1):
    write_json(DATA / "recipes" / f"{name}.json", {
        "type": "minecraft:crafting_shapeless", "category": "building",
        "ingredients": [ing(i) for i in ingredients],
        "result": {"item": result, "count": count}})


def shaped(name, pattern, key, result, count=1):
    write_json(DATA / "recipes" / f"{name}.json", {
        "type": "minecraft:crafting_shaped", "category": "building",
        "pattern": pattern, "key": {k: ing(v) for k, v in key.items()},
        "result": {"item": result, "count": count}})


def stonecut(name, source, result, count=1):
    write_json(DATA / "recipes" / f"{name}.json", {
        "type": "minecraft:stonecutting", "ingredient": {"item": source},
        "result": result, "count": count})


def m(name):
    return f"{MOD}:{name}"


def livery_data(key, lv):
    for part, _ in LIVERY_PARTS:
        name = f"{key}_{part}"
        if part.endswith("slab"):
            loot_slab(name)
        elif part in DOOR_PARTS:
            loot_door(name)
        else:
            loot_self(name)
    dyes = [f"minecraft:{d}_dye" for d in lv["dyes"]]
    shapeless(f"{key}_body", ["minecraft:iron_ingot", "minecraft:iron_ingot"] + dyes, m(f"{key}_body"), 8)
    stonecut(f"{key}_body_plain_from_body", m(f"{key}_body"), m(f"{key}_body_plain"))
    stonecut(f"{key}_body_from_body_plain", m(f"{key}_body_plain"), m(f"{key}_body"))
    stonecut(f"{key}_body_slab_from_body", m(f"{key}_body"), m(f"{key}_body_slab"), 2)
    stonecut(f"{key}_roof_from_body", m(f"{key}_body"), m(f"{key}_roof"))
    stonecut(f"{key}_roof_slab_from_body", m(f"{key}_body"), m(f"{key}_roof_slab"), 2)
    stonecut(f"{key}_nose_from_body", m(f"{key}_body"), m(f"{key}_nose"))
    stonecut(f"{key}_roof_edge_from_body", m(f"{key}_body"), m(f"{key}_roof_edge"))
    shaped(f"{key}_body_slab", ["PPP"], {"P": m(f"{key}_body_plain")}, m(f"{key}_body_slab"), 6)
    shaped(f"{key}_roof_slab", ["RRR"], {"R": m(f"{key}_roof")}, m(f"{key}_roof_slab"), 6)
    shapeless(f"{key}_window", [m(f"{key}_body"), "minecraft:glass"], m(f"{key}_window"), 2)
    shaped(f"{key}_door", ["BB", "BB", "BB"], {"B": m(f"{key}_body")}, m(f"{key}_door"), 3)
    shapeless(f"{key}_seat", [m(f"{key}_body"), "#minecraft:wool", "#minecraft:wool"], m(f"{key}_seat"), 2)
    shapeless(f"{key}_bench", [m(f"{key}_body"), "#minecraft:wool", "#minecraft:wool", "#minecraft:wool"],
              m(f"{key}_bench"), 3)
    shapeless(f"{key}_sliding_door", [m(f"{key}_door")], m(f"{key}_sliding_door"))
    shapeless(f"{key}_door_from_sliding_door", [m(f"{key}_sliding_door")], m(f"{key}_door"))
    stonecut(f"{key}_ribbon_window_from_window", m(f"{key}_window"), m(f"{key}_ribbon_window"))
    stonecut(f"{key}_window_from_ribbon_window", m(f"{key}_ribbon_window"), m(f"{key}_window"))
    shaped(f"{key}_window_pane", ["WWW", "WWW"], {"W": m(f"{key}_window")}, m(f"{key}_window_pane"), 16)


def shared_data():
    for name in SHARED_BLOCKS:
        (loot_slab if name.endswith("slab") else loot_self)(name)
    shaped("bogie", ["III", "NIN"], {"I": "minecraft:iron_ingot", "N": "minecraft:iron_nugget"}, m("bogie"), 2)
    shaped("pantograph", ["CCC", " I ", "I I"], {"C": "minecraft:copper_ingot", "I": "minecraft:iron_ingot"},
           m("pantograph"))
    shapeless("headlight", ["minecraft:iron_ingot", "minecraft:glowstone"], m("headlight"), 2)
    shapeless("taillight", ["minecraft:iron_ingot", "minecraft:redstone_torch"], m("taillight"), 2)
    shapeless("destination_sign", ["minecraft:iron_ingot", "minecraft:glowstone_dust", "minecraft:orange_dye"],
              m("destination_sign"), 2)
    shaped("luggage_rack", ["NNN", "I I"], {"I": "minecraft:iron_ingot", "N": "minecraft:iron_nugget"},
           m("luggage_rack"), 4)
    shapeless("coupler", ["minecraft:iron_ingot", "minecraft:iron_ingot", "minecraft:chain"], m("coupler"), 2)
    shapeless("ceiling_light", ["minecraft:iron_ingot", "minecraft:glowstone_dust", "minecraft:glass_pane"],
              m("ceiling_light"), 4)
    shapeless("grab_pole", ["minecraft:iron_ingot", "minecraft:iron_ingot", "minecraft:yellow_dye"],
              m("grab_pole"), 8)
    shapeless("steel_handrail", ["minecraft:iron_ingot", "minecraft:iron_ingot", "minecraft:iron_nugget"],
              m("steel_handrail"), 8)
    for color in ("red", "blue", "green", "orange"):
        shapeless(f"{color}_grab_pole", ["minecraft:iron_ingot", "minecraft:iron_ingot", f"minecraft:{color}_dye"],
                  m(f"{color}_grab_pole"), 8)
    shapeless("hanging_straps", ["minecraft:iron_nugget", "minecraft:leather", "minecraft:white_dye"],
              m("hanging_straps"), 4)
    shapeless("powered_bogie", [m("bogie"), "minecraft:redstone", "minecraft:copper_ingot"], m("powered_bogie"))
    shaped("maglev_guideway", ["I I", "CCC"], {"I": "minecraft:iron_ingot", "C": "minecraft:smooth_stone"},
           m("maglev_guideway"), 4)
    shapeless("catenary_wire", ["minecraft:copper_ingot", "minecraft:black_dye"], m("catenary_wire"), 16)
    shaped("catenary_mast", ["I", "I", "I"], {"I": "minecraft:iron_ingot"}, m("catenary_mast"), 6)
    shapeless("train_floor", ["minecraft:smooth_stone", "minecraft:gray_dye"], m("train_floor"), 4)
    shaped("train_floor_slab", ["FFF"], {"F": m("train_floor")}, m("train_floor_slab"), 6)
    stonecut("train_floor_slab_from_train_floor", m("train_floor"), m("train_floor_slab"), 2)
    shapeless("interior_panel", ["minecraft:iron_ingot", "minecraft:white_dye", "minecraft:brown_dye"],
              m("interior_panel"), 8)
    shapeless("gangway", ["minecraft:black_wool", "minecraft:black_wool", "minecraft:iron_ingot"],
              m("gangway"), 4)


# ---------------------------------------------------------------- tracks
# Keep in sync with src/main/java/com/allaboard/TrackStyle.java.
TRACKS = {
    "track": dict(name="Standard Track", bed=("gravel_ballast", 0.5), ties=("wood_tie", 2.0, 1.5),
                  rail_y=1.5, recipe="minecraft:gravel"),
    "concrete_track": dict(name="Concrete Sleeper Track", bed=("gravel_ballast", 0.5),
                           ties=("concrete_tie", 1.5, 1.75), rail_y=1.75, recipe="minecraft:smooth_stone"),
    "slab_track": dict(name="High-Speed Slab Track", bed=("slab_concrete", 1.5), pads=True, rail_y=2.0,
                       recipe="minecraft:polished_andesite"),
    "street_track": dict(name="Street Track", bed=("street_paving", 2.5), rail_y=1.0, grooved=True,
                         recipe="minecraft:stone_bricks"),
    "subway_track": dict(name="Subway Track", bed=("subway_bed", 0.5), ties=("dark_wood_tie", 2.0, 1.5),
                         rail_y=1.5, third_rail=True, recipe="minecraft:copper_ingot"),
}
RAIL_H = 1.5        # rail height in pixels
RAIL_W = 1.5        # rail width in pixels
RAIL_X = (3.75, 12.25)   # centres of the two rails on a straight track (gauge 8.5px)


def track_textures():
    rng = random.Random("tracks")
    tex = {}

    def noise(name, color, amount, fn=None):
        img = new_img()
        px = img.load()
        for y in range(16):
            for x in range(16):
                c = jitter(rng, color, amount)
                if fn:
                    c = fn(x, y, c)
                px[x, y] = c + (255,)
        tex[name] = img

    noise("gravel_ballast", (118, 110, 100), 22)
    noise("wood_tie", (96, 64, 40), 6, lambda x, y, c: shade(c, 0.8) if (x * 5 + y) % 9 == 0 else c)
    noise("dark_wood_tie", (58, 44, 34), 5, lambda x, y, c: shade(c, 0.8) if (x * 5 + y) % 9 == 0 else c)
    noise("concrete_tie", (176, 174, 168), 6)
    noise("slab_concrete", (164, 164, 160), 5, lambda x, y, c: shade(c, 0.85) if y == 15 else c)
    noise("street_paving", (70, 70, 74), 8)
    noise("subway_bed", (52, 52, 56), 6)
    noise("rail_steel", (110, 96, 86), 6, lambda x, y, c: (196, 200, 206) if y < 3 else c)
    noise("rail_pad", (40, 40, 42), 3)
    noise("third_rail_cover", (226, 190, 40), 5)
    noise("insulator", (200, 120, 60), 5)
    noise("track_power_off", (70, 40, 30), 4, lambda x, y, c: (110, 30, 30) if x % 4 == 1 else c)
    noise("track_power_on", (255, 200, 60), 4, lambda x, y, c: (255, 250, 200) if x % 4 == 1 else c)
    return tex


def track_icon(key, t):
    """Top-down inventory icon."""
    img = new_img()
    d = ImageDraw.Draw(img)
    colors = {"gravel_ballast": (118, 110, 100), "slab_concrete": (164, 164, 160),
              "street_paving": (70, 70, 74), "subway_bed": (52, 52, 56)}
    d.rectangle((1, 0, 14, 15), fill=colors[t["bed"][0]] + (255,))
    if "ties" in t:
        tie = {"wood_tie": (96, 64, 40), "dark_wood_tie": (58, 44, 34), "concrete_tie": (176, 174, 168)}[t["ties"][0]]
        for z in (1, 5, 9, 13):
            d.rectangle((0, z, 15, z + 1), fill=tie + (255,))
    for x in (3, 11):
        if t.get("grooved"):
            d.rectangle((x, 0, x + 1, 15), fill=(40, 40, 42, 255))
        d.rectangle((x + (1 if t.get("grooved") else 0), 0, x + 1, 15), fill=(196, 200, 206, 255))
    if t.get("third_rail"):
        d.rectangle((14, 0, 15, 15), fill=(226, 190, 40, 255))
    return img


def straight_track_elements(t, powered=None):
    """Track running north-south."""
    bed_tex, bed_h = t["bed"]
    els = [element([0, 0, 0], [16, bed_h, 16], faces("#bed", cull={"down": "down"}))]
    top = bed_h
    if "ties" in t:
        _, width, th = t["ties"]
        for z in (2, 6, 10, 14):
            els.append(element([0.5, bed_h, z - width / 2], [15.5, bed_h + th - bed_h, z + width / 2],
                               faces("#tie")))
    if t.get("pads"):
        for z in (2, 6, 10, 14):
            for cx in RAIL_X:
                els.append(element([cx - 1.5, bed_h, z - 1], [cx + 1.5, bed_h + 0.5, z + 1], faces("#pad")))
    y = t["rail_y"]
    for cx in RAIL_X:
        els.append(element([cx - RAIL_W / 2, y, 0], [cx + RAIL_W / 2, y + RAIL_H, 16],
                           faces("#rail", cull={"north": "north", "south": "south"})))
        if t.get("grooved"):
            groove_x = cx + RAIL_W / 2
            els.append(element([groove_x, y + 0.5, 0], [groove_x + 0.75, bed_h + 0.01, 16], faces("#tie")))
    if t.get("third_rail"):
        for z in (3, 11):
            els.append(element([14.5, 0.5, z - 0.75], [15.5, 2, z + 0.75], faces("#insulator")))
        els.append(element([14.5, 2, 0], [15.5, 3, 16], faces("#rail")))
        els.append(element([14, 3.25, 0], [16, 3.6, 16], faces("#cover")))
    if powered is not None:
        led_y = max(e["to"][1] for e in els if e["to"][0] - e["from"][0] > 10)
        els.append(element([7.25, led_y, 0.5], [8.75, led_y + 0.25, 15.5], faces("#power")))
    return els


def curve_track_elements(t):
    """Track curving from the south edge to the east edge (vanilla's south_east rail shape)."""
    bed_tex, bed_h = t["bed"]
    els = [element([0, 0, 0], [16, bed_h, 16], faces("#bed", cull={"down": "down"}))]

    def point(r, phi):
        a = math.radians(phi)
        return 16 - r * math.cos(a), 16 - r * math.sin(a)

    def xbox(cx, cz, length, width, y1, y2, angle, tex):
        """A box long along x, turned by angle degrees about its centre."""
        rot = {"origin": [cx, y1, cz], "axis": "y", "angle": angle} if angle else None
        return element([cx - length / 2, y1, cz - width / 2], [cx + length / 2, y2, cz + width / 2],
                       faces(tex), rot)

    def zbox(cx, cz, length, width, y1, y2, angle, tex):
        rot = {"origin": [cx, y1, cz], "axis": "y", "angle": angle} if angle else None
        return element([cx - width / 2, y1, cz - length / 2], [cx + width / 2, y2, cz + length / 2],
                       faces(tex), rot)

    if "ties" in t or t.get("pads"):
        width = t["ties"][1] if "ties" in t else 2
        top = t["ties"][2] if "ties" in t else bed_h + 0.5
        for k, phi in enumerate((4, 22.5, 45, 67.5, 86)):
            cx, cz = point(8, phi)
            y2 = top + 0.01 * k   # stagger tops so overlapping ties never flicker
            if t.get("pads"):
                for r in (16 - RAIL_X[0], 16 - RAIL_X[1]):
                    px_, pz_ = point(r, phi)
                    els.append(zbox(px_, pz_, 3, 2, bed_h, bed_h + 0.5 + 0.01 * k, 0, "#pad"))
                continue
            snapped = round(phi / 22.5) * 22.5
            if snapped <= 45:
                els.append(xbox(cx, cz, 14.5, width, bed_h, y2, YSIGN * -snapped, "#tie"))
            else:
                els.append(zbox(cx, cz, 14.5, width, bed_h, y2, YSIGN * (90 - snapped), "#tie"))
    y = t["rail_y"]
    segments = [(0, 11.25, 0), (11.25, 33.75, 22.5), (33.75, 56.25, 45), (56.25, 78.75, 67.5), (78.75, 90, 90)]
    for cx_straight in RAIL_X:
        r = 16 - cx_straight
        for a, b, direction in segments:
            (x1, z1), (x2, z2) = point(r, a), point(r, b)
            cx, cz = (x1 + x2) / 2, (z1 + z2) / 2
            length = math.hypot(x2 - x1, z2 - z1) + 0.35
            if direction <= 45:
                els.append(zbox(cx, cz, length, RAIL_W, y, y + RAIL_H, YSIGN * -direction, "#rail"))
            else:
                els.append(xbox(cx, cz, length, RAIL_W, y, y + RAIL_H, YSIGN * (90 - direction), "#rail"))
    return els


YSIGN = 1


def raised(els):
    """Tilt a straight north-south track 45 degrees so it climbs toward the north, like vanilla's raised rails."""
    out = []
    for e in els:
        e = json.loads(json.dumps(e))
        e["from"][1] += 8.5
        e["to"][1] += 8.5
        for face in e["faces"].values():
            face.pop("cullface", None)
        e["rotation"] = {"origin": [8, 8.5, 8], "axis": "x", "angle": 45, "rescale": True}
        out.append(e)
    return out


def track_assets(key, t):
    textures = {"particle": tx(t["bed"][0]), "bed": tx(t["bed"][0]), "rail": tx("rail_steel"),
                "pad": tx("rail_pad"), "insulator": tx("insulator"), "cover": tx("third_rail_cover")}
    if "ties" in t:
        textures["tie"] = tx(t["ties"][0])
    else:
        textures["tie"] = tx("rail_pad")

    def model(name, els, extra=None):
        block_model(name, {"parent": "minecraft:block/block", "textures": dict(textures, **(extra or {})),
                           "elements": els})

    model(key, straight_track_elements(t))
    model(f"{key}_raised", raised(straight_track_elements(t)))
    model(f"{key}_curve", curve_track_elements(t))
    shapes = {
        "north_south": (key, 0), "east_west": (key, 90),
        "ascending_north": (f"{key}_raised", 0), "ascending_east": (f"{key}_raised", 90),
        "ascending_south": (f"{key}_raised", 180), "ascending_west": (f"{key}_raised", 270),
        "south_east": (f"{key}_curve", 0), "south_west": (f"{key}_curve", 90),
        "north_west": (f"{key}_curve", 180), "north_east": (f"{key}_curve", 270),
    }

    def variant(model_name, y):
        v = {"model": f"{MOD}:block/{model_name}"}
        if y:
            v["y"] = y
        return v

    blockstate(key, {"variants": {f"shape={sh}": variant(mn, y) for sh, (mn, y) in shapes.items()}})

    powered = f"powered_{key}"
    variants = {}
    for on in (False, True):
        power = {"power": tx("track_power_on" if on else "track_power_off")}
        suffix = "_on" if on else ""
        model(f"{powered}{suffix}", straight_track_elements(t, powered=on), power)
        model(f"{powered}_raised{suffix}", raised(straight_track_elements(t, powered=on)), power)
        for sh, (mn, y) in shapes.items():
            if "_" in sh and not sh.startswith("ascending") and sh not in ("north_south", "east_west"):
                continue  # powered track has no curves
            name = f"{powered}_raised{suffix}" if sh.startswith("ascending") else f"{powered}{suffix}"
            variants[f"powered={str(on).lower()},shape={sh}"] = variant(name, y)
    blockstate(powered, {"variants": variants})

    save_item_png(track_icon(key, t), key)
    item_model_generated(key, f"{MOD}:item/{key}")
    icon = track_icon(key, t)
    ImageDraw.Draw(icon).rectangle((7, 0, 8, 15), fill=(255, 200, 60, 255))
    save_item_png(icon, powered)
    item_model_generated(powered, f"{MOD}:item/{powered}")


def track_data(key, t):
    loot_self(key)
    loot_self(f"powered_{key}")
    shaped(key, ["I I", "ISI", "BBB"], {"I": "minecraft:iron_ingot", "S": "minecraft:stick", "B": t["recipe"]},
           m(key), 16)
    shapeless(f"powered_{key}", [m(key), m(key), m(key), m(key), "minecraft:gold_ingot", "minecraft:redstone"],
              m(f"powered_{key}"), 4)


def tags():
    pickaxe, axe, doors, slabs = [], [], [], []
    for key in LIVERIES:
        for part, _ in LIVERY_PARTS:
            name = m(f"{key}_{part}")
            (axe if part in ("seat", "bench") else pickaxe).append(name)
            if part in DOOR_PARTS:
                doors.append(name)
            if part.endswith("slab"):
                slabs.append(name)
    for name in SHARED_BLOCKS:
        pickaxe.append(m(name))
        if name.endswith("slab"):
            slabs.append(m(name))
    rails = []
    for key in TRACKS:
        rails += [m(key), m(f"powered_{key}")]
    pickaxe += rails
    mc = ROOT / "data" / "minecraft" / "tags"
    write_json(mc / "blocks" / "mineable" / "pickaxe.json", {"replace": False, "values": pickaxe})
    write_json(mc / "blocks" / "mineable" / "axe.json", {"replace": False, "values": axe})
    write_json(mc / "blocks" / "doors.json", {"replace": False, "values": doors})
    write_json(mc / "items" / "doors.json", {"replace": False, "values": doors})
    write_json(mc / "blocks" / "slabs.json", {"replace": False, "values": slabs})
    write_json(mc / "blocks" / "rails.json", {"replace": False, "values": rails})
    write_json(mc / "items" / "rails.json", {"replace": False, "values": rails})
    write_json(mc / "items" / "slabs.json", {"replace": False, "values": slabs})


def lang():
    out = {f"itemGroup.{MOD}.trains": "All Aboard! Trains", f"entity.{MOD}.seat": "Seat"}
    for key, lv in LIVERIES.items():
        for part, label in LIVERY_PARTS:
            out[f"block.{MOD}.{key}_{part}"] = f"{lv['name']} {label}"
    for name in SHARED_BLOCKS:
        out[f"block.{MOD}.{name}"] = SHARED_NAMES[name]
    for key, t in TRACKS.items():
        out[f"block.{MOD}.{key}"] = t["name"]
        out[f"block.{MOD}.powered_{key}"] = "Powered " + t["name"]
    write_json(ASSETS / "lang" / "en_us.json", out)


def test_structure():
    """An empty 5x5x5 structure template used by the game tests (gzipped NBT)."""
    def text(x):
        b = x.encode()
        return struct.pack(">H", len(b)) + b

    def tag(t, name, payload):
        return bytes([t]) + text(name) + payload

    def int_list(name, values):
        return tag(9, name, bytes([3]) + struct.pack(">i", len(values)) + b"".join(struct.pack(">i", v) for v in values))

    def empty_list(name):
        return tag(9, name, bytes([10]) + struct.pack(">i", 0))

    root = (tag(3, "DataVersion", struct.pack(">i", 3465)) + int_list("size", [5, 5, 5])
            + empty_list("palette") + empty_list("blocks") + empty_list("entities") + b"\x00")
    path = DATA / "structures" / "empty.nbt"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(gzip.compress(bytes([10]) + text("") + root, mtime=0))


def main():
    for sub in (ASSETS, DATA, ROOT / "data" / "minecraft"):
        if sub.exists():
            shutil.rmtree(sub)
    for name, img in shared_textures().items():
        save_png(img, name)
    for name, img in track_textures().items():
        save_png(img, name)
    for key, t in TRACKS.items():
        track_assets(key, t)
        track_data(key, t)
    shared_models()
    shared_data()
    for key, lv in LIVERIES.items():
        livery_assets(key, lv)
        livery_data(key, lv)
    tags()
    lang()
    test_structure()
    count = sum(1 for _ in ROOT.rglob("*") if _.is_file())
    print(f"Generated {count} resource files in {ROOT}")


if __name__ == "__main__":
    main()
