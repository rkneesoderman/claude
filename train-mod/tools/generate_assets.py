#!/usr/bin/env python3
"""Generates every texture, model, blockstate, loot table, recipe, tag and lang entry for All Aboard!.

Run from the train-mod folder:  python3 tools/generate_assets.py
Needs Pillow. Output is deterministic, so re-running only changes what you changed here.
Keep LIVERIES in sync with src/main/java/com/allaboard/Livery.java.
"""
import gzip
import json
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
}

GLASS = (52, 76, 98)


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


def element(frm, to, face_dict, rotation=None):
    e = {"from": frm, "to": to, "faces": face_dict}
    if rotation:
        e["rotation"] = rotation
    return e


def slope_model(name, side_tex, top_tex):
    elements = []
    for i in range(4):
        lo, hi = 4 * i, 4 * i + 4
        fd = {
            "east": {"texture": "#side", "cullface": "east"},
            "west": {"texture": "#side", "cullface": "west"},
            "south": {"texture": "#side", "cullface": "south"},
            "north": {"texture": "#top"},
            "up": {"texture": "#top"},
        }
        if i == 3:
            fd["up"]["cullface"] = "up"
        if i == 0:
            fd["down"] = {"texture": "#top", "cullface": "down"}
            fd["north"]["cullface"] = "north"
        elements.append(element([0, lo, lo], [16, hi, 16], fd))
    block_model(name, {
        "parent": "minecraft:block/block",
        "textures": {"particle": side_tex, "side": side_tex, "top": top_tex},
        "elements": elements})


def seat_model(name, fabric_tex):
    block_model(name, {
        "parent": "minecraft:block/block",
        "textures": {"particle": fabric_tex, "fabric": fabric_tex, "frame": tx("seat_frame")},
        "elements": [
            element([3, 0, 4], [13, 4, 12], faces("#frame", cull={"down": "down"})),
            element([1, 4, 1], [15, 8, 13], faces("#fabric")),
            element([1, 8, 12], [15, 20, 15], faces("#fabric")),
            element([0, 8, 2], [1, 11, 13], faces("#frame")),
            element([15, 8, 2], [16, 11, 13], faces("#frame")),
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
    # bogie: frame and four wheels on the sides
    wheel_faces = lambda: {"east": {"texture": "#wheel"}, "west": {"texture": "#wheel"},
                           "north": {"texture": "#frame"}, "south": {"texture": "#frame"},
                           "up": {"texture": "#frame"}, "down": {"texture": "#frame", "cullface": "down"}}
    elements = [element([1, 4, 2], [15, 9, 14], faces("#frame")),
                element([2, 9, 6], [14, 10, 10], faces("#frame"))]
    for x1, x2 in ((0, 2), (14, 16)):
        for z1, z2 in ((1, 7), (9, 15)):
            elements.append(element([x1, 0, z1], [x2, 6, z2], wheel_faces()))
    block_model("bogie", {"parent": "minecraft:block/block",
                          "textures": {"particle": tx("bogie_frame"), "frame": tx("bogie_frame"),
                                       "wheel": tx("wheel")},
                          "elements": elements})
    facing_blockstate("bogie")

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

    pole_model("grab_pole", 2, tx("grab_pole"))
    pole_model("steel_handrail", 2, tx("steel_handrail"))
    pole_model("catenary_wire", 1, tx("catenary_wire"))
    pole_model("catenary_mast", 6, tx("catenary_mast"))

    for name in ("train_floor", "interior_panel", "gangway"):
        cube_all(name, tx(name))
        simple_blockstate(name)
    slab_models("train_floor_slab", tx("train_floor"))
    slab_blockstate("train_floor_slab", "train_floor")

    for name in SHARED_BLOCKS:
        item_model_block(name)


SHARED_BLOCKS = ["bogie", "pantograph", "headlight", "taillight", "destination_sign", "luggage_rack",
                 "coupler", "ceiling_light", "grab_pole", "steel_handrail", "catenary_wire", "catenary_mast",
                 "train_floor", "train_floor_slab", "interior_panel", "gangway"]

SHARED_NAMES = {
    "bogie": "Bogie (Wheel Truck)", "pantograph": "Pantograph", "headlight": "Headlight",
    "taillight": "Tail Light", "destination_sign": "Destination Sign", "luggage_rack": "Luggage Rack",
    "coupler": "Coupler", "ceiling_light": "Ceiling Light", "grab_pole": "Grab Pole",
    "steel_handrail": "Steel Handrail", "catenary_wire": "Overhead Catenary Wire",
    "catenary_mast": "Catenary Mast", "train_floor": "Train Floor", "train_floor_slab": "Train Floor Slab",
    "interior_panel": "Interior Wall Panel", "gangway": "Gangway Bellows",
}

LIVERY_PARTS = [("body", "Body Panel"), ("body_plain", "Plain Body Panel"), ("body_slab", "Body Slab"),
                ("roof", "Roof"), ("roof_slab", "Roof Slab"), ("window", "Window"), ("door", "Door"),
                ("nose", "Nose Slope"), ("seat", "Seat")]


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
    facing_blockstate(f"{key}_nose")
    seat_model(f"{key}_seat", tx(f"{key}_seat"))
    facing_blockstate(f"{key}_seat")

    for part, _ in LIVERY_PARTS:
        name = f"{key}_{part}"
        if part == "door":
            item_model_generated(name, f"{MOD}:item/{name}")
        else:
            item_model_block(name)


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
        elif part == "door":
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
    shaped(f"{key}_body_slab", ["PPP"], {"P": m(f"{key}_body_plain")}, m(f"{key}_body_slab"), 6)
    shaped(f"{key}_roof_slab", ["RRR"], {"R": m(f"{key}_roof")}, m(f"{key}_roof_slab"), 6)
    shapeless(f"{key}_window", [m(f"{key}_body"), "minecraft:glass"], m(f"{key}_window"), 2)
    shaped(f"{key}_door", ["BB", "BB", "BB"], {"B": m(f"{key}_body")}, m(f"{key}_door"), 3)
    shapeless(f"{key}_seat", [m(f"{key}_body"), "#minecraft:wool", "#minecraft:wool"], m(f"{key}_seat"), 2)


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
    shapeless("catenary_wire", ["minecraft:copper_ingot", "minecraft:black_dye"], m("catenary_wire"), 16)
    shaped("catenary_mast", ["I", "I", "I"], {"I": "minecraft:iron_ingot"}, m("catenary_mast"), 6)
    shapeless("train_floor", ["minecraft:smooth_stone", "minecraft:gray_dye"], m("train_floor"), 4)
    shaped("train_floor_slab", ["FFF"], {"F": m("train_floor")}, m("train_floor_slab"), 6)
    stonecut("train_floor_slab_from_train_floor", m("train_floor"), m("train_floor_slab"), 2)
    shapeless("interior_panel", ["minecraft:iron_ingot", "minecraft:white_dye", "minecraft:brown_dye"],
              m("interior_panel"), 8)
    shapeless("gangway", ["minecraft:black_wool", "minecraft:black_wool", "minecraft:iron_ingot"],
              m("gangway"), 4)


def tags():
    pickaxe, axe, doors, slabs = [], [], [], []
    for key in LIVERIES:
        for part, _ in LIVERY_PARTS:
            name = m(f"{key}_{part}")
            (axe if part == "seat" else pickaxe).append(name)
            if part == "door":
                doors.append(name)
            if part.endswith("slab"):
                slabs.append(name)
    for name in SHARED_BLOCKS:
        pickaxe.append(m(name))
        if name.endswith("slab"):
            slabs.append(m(name))
    mc = ROOT / "data" / "minecraft" / "tags"
    write_json(mc / "blocks" / "mineable" / "pickaxe.json", {"replace": False, "values": pickaxe})
    write_json(mc / "blocks" / "mineable" / "axe.json", {"replace": False, "values": axe})
    write_json(mc / "blocks" / "doors.json", {"replace": False, "values": doors})
    write_json(mc / "items" / "doors.json", {"replace": False, "values": doors})
    write_json(mc / "blocks" / "slabs.json", {"replace": False, "values": slabs})
    write_json(mc / "items" / "slabs.json", {"replace": False, "values": slabs})


def lang():
    out = {f"itemGroup.{MOD}.trains": "All Aboard! Trains", f"entity.{MOD}.seat": "Seat"}
    for key, lv in LIVERIES.items():
        for part, label in LIVERY_PARTS:
            out[f"block.{MOD}.{key}_{part}"] = f"{lv['name']} {label}"
    for name in SHARED_BLOCKS:
        out[f"block.{MOD}.{name}"] = SHARED_NAMES[name]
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
