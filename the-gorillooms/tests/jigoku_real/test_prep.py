import json
import os
from jigoku_real import prep

KEYS = {"attribution", "box", "origin", "river", "buildings", "paths", "canal", "points", "trees", "rocks", "monkeys",
        "snacks", "signs"}


def test_prep_writes_the_three_files(tmp_path):
    prep.main(out_dir=str(tmp_path), preview_dir=str(tmp_path))
    for f in ("heights.bin", "heights.json", "layout.json", "preview_top.png", "preview_profile.png"):
        assert (tmp_path / f).exists(), f
    lay = json.loads((tmp_path / "layout.json").read_text())
    assert KEYS <= set(lay)
    assert len(lay["buildings"]) == 29 and all("z" in b for b in lay["buildings"])
    assert "OpenStreetMap" in lay["attribution"] and "国土地理院" in lay["attribution"]
    hdr = json.loads((tmp_path / "heights.json").read_text())
    assert os.path.getsize(tmp_path / "heights.bin") == hdr["nx"] * hdr["ny"] * 2
    for name, p in lay["paths"].items():
        assert p["kind"] in ("walk", "steps", "bridge") and p["width"] > 0
        assert all(len(q) == 3 for q in p["pts"]), name
    assert lay["pool"]["floor_z"] < lay["pool"]["water_z"] < lay["pool"]["ground_z"]
