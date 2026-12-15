#!/usr/bin/env python3
"""Checks that every blockstate -> model -> texture reference resolves, and every block has a lang entry,
item model and loot table. Run from the train-mod folder: python3 tools/check_assets.py"""
import json, re, sys
from pathlib import Path

RES = Path(__file__).resolve().parent.parent / "src" / "main" / "resources"
A = RES / "assets" / "allaboard"
errors = []

def model_path(ref):
    ns, path = ref.split(":") if ":" in ref else ("minecraft", ref)
    return ns, path

def check_model(ref, seen=set()):
    ns, path = model_path(ref)
    if ns != "allaboard" or ref in seen:
        return
    seen.add(ref)
    f = A / "models" / f"{path}.json"
    if not f.exists():
        errors.append(f"missing model {ref}"); return
    m = json.loads(f.read_text())
    if "parent" in m:
        check_model(m["parent"])
    for k, t in m.get("textures", {}).items():
        if t.startswith("#"):
            continue
        tns, tpath = model_path(t)
        if tns == "allaboard" and not (A / "textures" / f"{tpath}.png").exists():
            errors.append(f"{ref}: missing texture {t}")
    defined = set(m.get("textures", {}))
    for e in m.get("elements", []):
        for face in e["faces"].values():
            if face["texture"].startswith("#") and face["texture"][1:] not in defined:
                errors.append(f"{ref}: undefined texture var {face['texture']}")

blocks = sorted(p.stem for p in (A / "blockstates").glob("*.json"))
for b in blocks:
    bs = json.loads((A / "blockstates" / f"{b}.json").read_text())
    applied = list(bs["variants"].values()) if "variants" in bs else [p["apply"] for p in bs["multipart"]]
    for v in applied:
        check_model(v["model"])
    item = A / "models" / "item" / f"{b}.json"
    if not item.exists():
        errors.append(f"{b}: no item model")
    else:
        im = json.loads(item.read_text())
        if im["parent"].startswith("allaboard:"):
            check_model(im["parent"])
        for t in im.get("textures", {}).values():
            if not (A / "textures" / f"{t.split(':')[1]}.png").exists():
                errors.append(f"{b}: missing item texture {t}")
    if not (RES / "data" / "allaboard" / "loot_tables" / "blocks" / f"{b}.json").exists():
        errors.append(f"{b}: no loot table")

lang = json.loads((A / "lang" / "en_us.json").read_text())
for b in blocks:
    if f"block.allaboard.{b}" not in lang:
        errors.append(f"{b}: no lang entry")

java = "\n".join(p.read_text() for p in (RES.parent / "java").rglob("*.java"))
registered = set(re.findall(r'block\("([a-z_]+)"', java))
livery_ids = re.findall(r'[A-Z_]+\("([a-z_]+)", MapColor', java)
parts = re.findall(r'block\(id \+ "(_[a-z_]+)"', java)
registered |= {l + p for l in livery_ids for p in parts}
registered.discard("powered_")
for track in re.findall(r'[A-Z]+\("([a-z_]+)", [0-9.]+f\)', java):
    registered |= {track, "powered_" + track}
if registered != set(blocks):
    errors.append(f"java/asset mismatch: only java {registered - set(blocks)}, only assets {set(blocks) - registered}")

print(f"{len(blocks)} blocks checked")
for e in errors:
    print("ERROR", e)
sys.exit(1 if errors else 0)
