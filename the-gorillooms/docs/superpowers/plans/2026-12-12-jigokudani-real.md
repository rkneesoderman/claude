# Jigokudani (Real) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `L_JigokudaniReal`, a 1:1 recreation of the real walk from the Kanbayashi trailhead to the
Jigokudani monkey pool, from survey data.

**Architecture:** All the geometry decisions happen in plain, tested Python that runs outside Unreal (`Scripts/jigoku_real/`):
- **Inputs:** the cached GSI elevation model and the OpenStreetMap extract.
- **Outputs:** a carved 2 m height grid (`heights.bin` with `heights.json`) and one `layout.json` holding every
  building, path, step, bridge, sign, tree, rock, monkey and snack.
- **Unreal side:** the Unreal Editor scripts only read those files and spawn meshes and actors. They reuse the
  project's helpers (`pool2_common`, the Geometry Script helpers in `build_pool2_meshes.py`, and the Jigoku
  materials, steam and monkey blueprint).

**Tech Stack:** Python 3 (stdlib, plus numpy/PIL only in `prep/`), pytest, Unreal Engine 5.8 Editor Python
(Geometry Script, `EditorActorSubsystem`).

**Spec:** `docs/superpowers/specs/2026-12-12-jigokudani-real-design.md`

## Global Constraints

- **Coordinates:** local metres from lat 36.7325° N, lon 138.4620° E. x = east, y = north. In Unreal:
  `X = x·100`, `Y = −y·100`, `Z = (elevation − 800 m)·100`.
- **Playable box:** x −1650 … +230 m, y −430 … +280 m. The scenery ring runs to about ±300 m beyond it.
- **Start:** (−1467, −176), facing up the ramp-steps. **End:** just past the pool at (133, 59). Nothing east of
  x = +230.
- **Map and asset names:** the map is `/Game/Gorillooms/Maps/L_JigokudaniReal`; assets go under `.../Meshes/JigokuReal`
  and `.../Materials/JigokuReal`. `L_Jigokudani` and its scripts are not modified.
- **Exact counts:** 29 buildings, the 55-step stair, 5 footbridges (the 3-span pool bridge counts as 1), and the
  ramp-steps at the trailhead.
- **Script paths:** the Unreal scripts find the Scripts folder with
  `unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()) + "Scripts"`, not a hard-coded user path.
- **Files and licences:**
  - No blog or park photos in the repo.
  - The OSM-derived data keeps the ODbL attribution in `layout.json["attribution"]` and the README.
  - The GSI attribution goes in the same places.
- **Snacks:** the three snacks (Cryman ball, Minute Made lemonade can, Mejor tortilla scoopers bag) are spawned
  exactly as `place_collectibles.py` does it (BP_Collectible, mesh, scale, message, Reach 130).

## Review Focus

1. **Walkability:** a player walking the trail never meets a lip taller than a step (≤ 45 cm over 2 m) or a slope
   over 45°. Tested along every path polyline in Task 3.
2. **Clear paths:** no tree, rock or building stands on a path, a step or a bridge deck. Tested in Task 4.
3. **River below the bridges:** the river is lower than every bridge deck and every bank path, so no bridge sits
   in the water. Tested in Task 3.
4. **Monkeys:** monkeys spawn above the ground and below the pool's waterline when bathing. Tested in Task 4.
5. **Unreal scripts actually run:** the scripts get no run from here, so each one is executed against a recording
   fake `unreal` module, which catches Python errors, missing assets referenced by name, and bad arguments to
   helpers (Task 8).

---

## File structure

```
Scripts/jigoku_real/__init__.py
Scripts/jigoku_real/geo.py          lat/lon <-> local metres, DEM sampling, unreal conversion
Scripts/jigoku_real/osm.py          OSM extract -> features (buildings, paths, steps, bridges, points)
Scripts/jigoku_real/terrain.py      river centreline, carving, heights grid write/read
Scripts/jigoku_real/scatter.py      trees, rocks, monkeys, snacks (deterministic, seeded)
Scripts/jigoku_real/prep.py         CLI: raw -> Scripts/jigoku_real_data/{heights.bin,heights.json,layout.json}
Scripts/jigoku_real_raw/            committed raw inputs: map.osm, wide.osm, dem.npz (5 m grid + tile meta)
Scripts/jigoku_real_data/           generated outputs (committed; Unreal reads them)
Scripts/build_jigoku_real_materials.py   new materials (reuses build_jigokudani_materials helpers)
Scripts/build_jigoku_real_meshes.py      terrain tiles, river, tree patches, rocks, pool rim, ice dome
Scripts/jr_kit.py                        Unreal building blocks: gabled building, railing, stair, bridge, sign board
Scripts/build_jigoku_real.py             the level: reads layout.json, places everything, light, steam, monkeys, snacks
tests/jigoku_real/                       pytest for the prep package + fake_unreal smoke runs
docs/jigokudani-reference/preview_*.png  rendered checks of the generated data
```

---

### Task 1: Coordinates and elevation sampling

**Files:**
- Create: `Scripts/jigoku_real/geo.py` and `Scripts/jigoku_real_raw/` (copy `map.osm` and `wide.osm`; save `dem.npz`
  holding `h` (float32 grid), `tx0=28985`, `ty0=12783`, `z=15`)
- Test: `tests/jigoku_real/test_geo.py`

**Interfaces:**
- Produces:
  - `to_local(lat, lon) -> (x, y)` and `to_latlon(x, y) -> (lat, lon)`
  - `Dem.load(path) -> Dem`, `Dem.h(x, y) -> float` (metres; bilinear interpolation; NaNs already filled from the
    10 m model)
  - `to_unreal(x, y, elev) -> (X, Y, Z)` in cm

- [ ] **Step 1: Write the tests.**
  - `to_local(36.7325, 138.4620) == (0, 0)`.
  - The round trip through `to_latlon` stays within 1 mm.
  - `Dem.h(-1467, -176)` is within 811.5 ± 1.5 and `Dem.h(3.6, 13.8)` within 854.6 ± 1.5.
  - `to_unreal(10, 20, 850) == (1000, -2000, 5000)`.
- [ ] **Step 2:** Run `pytest tests/jigoku_real/test_geo.py`. Expect it to fail on the import.
- [ ] **Step 3:** Implement `geo.py`. The metres-per-degree factors are 111320·cos(lat0) and 110574. Sampling uses
  web-mercator pixels at z 15, the same as the research scripts.
- [ ] **Step 4:** Run the tests. Expect a pass.
- [ ] **Step 5:** Commit `geo.py`, the raw data and the test.

### Task 2: Features from OpenStreetMap

**Files:** Create `Scripts/jigoku_real/osm.py`. Test `tests/jigoku_real/test_osm.py`.

**Interfaces:**
- Consumes: `geo.to_local`
- Produces: `load_features(raw_dir) -> dict` with these keys:
  - `buildings`: a list of `{id, kind, cx, cy, length, width, yaw_deg}`. `kind` is one of `gift_shop`, `roof`,
    `booth`, `hut`, `shelter`, `teahouse`, `shed`, `korakukan`, `park`, `park_hut` or `scenery`, assigned from
    the spec's building table by OSM id.
  - `paths`: `{name: [(x, y), ...]}` with the keys `trailhead_steps`, `trail`, `steps55`, `ramp`, `pool_path`,
    `pool_bridge_w`, `pool_bridge_stair`, `pool_bridge_e`, `pool_steps`, `west_bridge`, `main_bridge`,
    `inn_steps`, `canal_bridge` and `inn_path`.
  - `canal`: `[(x, y)]`.
  - `points`: a dict with `start`, `geyser`, `memorial`, `shrine_a`, `shrine_b`, `pool`, `shelter_board`, `almost_there`,
    `weir_a=(32, 84)` and `weir_pool=(103, 66)`.
- OSM way ids come from the spec. The trail joins ways 197984430, 164552413, 775670203, 164409620 and 775670202,
  each flipped as needed so the polyline stays continuous. The ramp is 810065050. The pool path is 349795221
  plus 520803591.
- `kind` mapping: the scenery buildings are 520803601 and 1329513864–66. The car park huts are 810065045/46
  (kind `hut`). The Korakukan main buildings are 520803596, 520803597, 520803600, 1328989777, 1328989780,
  1328989781, 1329264240 and 1329264241. The sheds are 1328989770–74, 1328989776 and 1328989775.

- [ ] **Step 1: Write the tests.**
  - There are exactly 29 buildings, 8 of kind `korakukan`, and 1 `park` at (3.6, 13.8) ± 0.5 with yaw 11.8 ± 2
    (or ±180).
  - The trail polyline is 1,575 ± 15 m long; it starts within 1 m of (−1429, −200) and ends within 1 m of
    (−73, −17).
  - `steps55` is 22.8 ± 0.5 m long.
  - Every point except the scenery lies inside the playable box.
- [ ] **Step 2:** Run the tests. Expect them to fail.
- [ ] **Step 3:** Implement `osm.py`. Use the minimum-area rectangle over the edge angles, as in the research
  script.
- [ ] **Step 4:** Run the tests. Expect a pass.
- [ ] **Step 5:** Commit.

### Task 3: River, carving and the height grid

**Files:** Create `Scripts/jigoku_real/terrain.py`. Test `tests/jigoku_real/test_terrain.py`.

**Interfaces:**
- Consumes: `Dem`, `load_features`
- Produces:
  - `river_centreline(dem, x0=-1950, x1=530, step=4) -> [(x, y, z_water)]`. It tracks the lowest elevation-model
    point inside a ±60 m search window, starting at (−526, 112) and walking both ways. The result is smoothed,
    and z_water is made non-increasing downstream (westward).
  - `build_grid(dem, feats, river) -> Grid`, where `Grid` has `x0, y0, d=2.0, nx, ny, z` (float32 metres) and
    `.h(x, y)`.
  - `write_grid(grid, dir)` and `read_grid(dir)`. The file is uint16 cm above 700 m, row 0 = southmost,
    with a header `heights.json` of `{x0, y0, d, nx, ny, base_m: 700}`.
- **Carving rules** (in this order):
  1. Smooth the elevation model with a 3×3 box filter.
  2. River channel: half-width 4 m, water 0.4 m deep, beds sloping up to the natural ground at 12 m.
  3. Paths: each polyline is flattened across its width (trail 2.8 m, ramp and pool path 2.2 m, trailhead steps
     2.6 m) to its own smoothed centre profile, blending back to the terrain over 3 m.
  4. Step runs and bridges: the ground is left alone under bridges, and steps sit on a pad matching their
     end-to-end straight slope.
  5. Building pads: each footprint plus 1 m is flattened to its centre height. The exception is Korakukan, whose
     pads sit 7 m above the river, on the retaining wall.
- Grid extent: x −1950 … 530, y −730 … 580.

- [ ] **Step 1: Write the tests.**
  - The grid round-trips through `write_grid`/`read_grid` within 1 cm.
  - Along every path polyline, sampled every 1 m: `|z[i+1] − z[i]| ≤ 0.45`, and the cross-slope over the path
    width is ≤ 0.15 m.
  - The river water z is below every bridge's end heights by at least 1.5 m.
  - The river is non-increasing downstream.
  - The water at x = −526 is 797 ± 4 m and at x = 109 it is 846 ± 5 m.
  - The ground at the park building's centre is 854.6 ± 1 m.
  - The grid's minimum is above the 700 m base and its maximum below 1355 m.
- [ ] **Step 2:** Run the tests. Expect them to fail.
- [ ] **Step 3:** Implement `terrain.py`.
- [ ] **Step 4:** Run the tests. Expect a pass.
- [ ] **Step 5:** Commit.

### Task 4: Scatter: trees, rocks, monkeys, snacks, signs

**Files:** Create `Scripts/jigoku_real/scatter.py`. Test `tests/jigoku_real/test_scatter.py`.

**Interfaces:**
- Consumes: `Grid`, `load_features`, `river_centreline`
- Produces: `scatter(grid, feats, river, seed=7) -> dict` with these keys:
  - `trees`: `[(x, y, z, kind, scale, yaw)]`, with `kind` ∈ {`cedar`, `bare`}. Spacing is a Poisson-disc of 4.5 m
    within 70 m of any path and 9 m elsewhere in the box plus the ring, never on slopes > 50°. The kind is about
    70 % cedar near the trail, and bare along the river and the park.
  - `rocks`: river boulders. 2 per 10 m of river inside x −600 … 200, plus rocks around the pool.
  - `monkeys`: `[(x, y, z, state)]` with `state` ∈ {`bath`, `ground`, `perch`}, 86 in all:
    - 22 bathing in the pool;
    - 30 on the riverbed and the banks within 60 m of the pool;
    - 14 near Korakukan and the geyser;
    - 10 on the trail's last 150 m;
    - 10 perched on bare trees by the park.
  - `snacks`: three `(x, y, z)`:
    - behind the trail shelter at (−632, −23);
    - beside the teahouse, on its river side;
    - in the rocks behind the pool, on its uphill side.
  - `signs`: boards A–E, placed by distance along the trail from its start (0.3, 0.6, 0.7, 0.9 and 1.3 km
    walked, matching the "from entrance" numbers), on the downhill side, plus the spec's signposts.
- Clearance: nothing lies within (path half-width + 0.8 m) of a path, nor inside a building footprint plus 1 m.

- [ ] **Step 1: Write the tests.**
  - No tree or rock is within the clearance of a path or building.
  - All positions are inside the box-plus-ring, and every playable item is inside the playable box.
  - There are 86 monkeys, and each bathing monkey's z is between the pool floor and its waterline.
  - There are 3 snacks, at least 150 m apart.
  - The signs are in the order A–E along the trail.
  - Two runs with the same seed give identical output.
- [ ] **Step 2:** Run the tests. Expect them to fail.
- [ ] **Step 3:** Implement `scatter.py`.
- [ ] **Step 4:** Run the tests. Expect a pass.
- [ ] **Step 5:** Commit.

### Task 5: Prep CLI, generated data and preview renders

**Files:**
- Create: `Scripts/jigoku_real/prep.py`, `Scripts/jigoku_real_data/*` (generated)
- Test: `tests/jigoku_real/test_prep.py`

**Interfaces:**
- Produces: `python -m jigoku_real.prep` (run from `Scripts/`) writes `heights.bin`, `heights.json` and
  `layout.json`.
  - **`layout.json` keys:** `attribution`, `box`, `origin`, `river`, `buildings`, `paths`, `canal`, `points`,
    `trees`, `rocks`, `monkeys`, `snacks` and `signs`.
  - **Heights:** every feature carries its ground z in metres.
  - **Preview renders:** it also writes `docs/jigokudani-reference/preview_top.png` (a hillshade with every
    feature drawn) and `preview_profile.png` (the trail's height profile).

- [ ] **Step 1:** Write a test that runs `prep.main(out_dir=tmp)` and checks:
  - all 3 files exist;
  - `layout.json` has the 13 keys above;
  - `len(buildings) == 29`;
  - the heights file size is `nx·ny·2` bytes.
- [ ] **Step 2:** Run it. Expect a failure.
- [ ] **Step 3:** Implement `prep.py`.
- [ ] **Step 4:** Run the tests and generate the real data. Check the preview renders by eye against the aerial
  photo.
- [ ] **Step 5:** Commit the code, the data and the previews.

### Task 6: Materials

**Files:** Create `Scripts/build_jigoku_real_materials.py`.

**Interfaces:**
- Produces: materials in `/Game/Gorillooms/Materials/JigokuReal`. They are built with `proc`/`plain` from
  `build_jigokudani_materials.py`, which is executed up to its first `proc(` call. The materials are:
  - **Wood and walls:** `MR_Varnish` (orange-brown cedar boards), `MR_InnWood` (dark weathered brown),
    `MR_WhiteWall` and `MR_Mortar` (mortared stone wall).
  - **Roofs:** `MR_RoofGrey` (dark grey sheet metal) and `MR_RoofGreen` (teahouse).
  - **Metal:** `MR_SteelRust` (dark rust-brown painted steel), `MR_Galv` (galvanised pipe) and `MR_YellowClamp`.
  - **Signs and ground:** `MR_Banner` (white board), `MR_SignBrown`, `MR_Gravel` (pale riverbed gravel),
    `MR_Trail` (packed snow and mud) and `MR_IceBlue` (geyser ice dome).
- Everything else reuses `/Game/Gorillooms/Materials/Jigoku/*` (snow, rock, stone wall, glass, concrete, water,
  steam).

- [ ] **Step 1:** Write `test_smoke_materials` (in Task 8's harness file): it runs the script under `fake_unreal`
  and asserts that the 14 names above were saved.
- [ ] **Step 2:** Implement the script.
- [ ] **Step 3:** Run the smoke test. Expect a pass.
- [ ] **Step 4:** Commit.

### Task 7: Meshes and the level

**Files:**
- Create: `Scripts/build_jigoku_real_meshes.py`, `Scripts/jr_kit.py` and `Scripts/build_jigoku_real.py`
- Modify: `Scripts/place_collectibles.py`. Don't add the new map to `MAPS`. Leave a comment saying the new map
  places its own snacks.

**Interfaces:**
- **Meshes** (`SMR_*` in `.../Meshes/JigokuReal`):
  - `SMR_Terrain_<i>_<j>`: 200 m tiles from the grid. Inside the playable box the full 2 m grid is used; in the
    ring every 4th sample. Material slot 0 is snow-rock.
  - `SMR_Trail`: a ribbon 2.8 m wide over the trail at +3 cm.
  - `SMR_River`: a water ribbon along the centreline, 8 m wide.
  - `SMR_TreePatch_<i>_<j>`: 100 m patches, each appending the cedar and bare-tree shapes from
    `build_jigokudani_meshes.py` at their scatter positions, with Nanite enabled.
  - `SMR_PoolRim`: an oval ring of angular blocks, 10 × 6 m.
  - `SMR_IceDome`.
- **`jr_kit.py`:**
  - `gabled(name, folder, cx, cy, z, length, width, yaw, storeys, wall_mat, roof_mat, roof_pitch=20, storey_h=290,
    windows=True)`
  - `stair(name, folder, a, b, za, zb, width, mat, rail_mat, steps=None)`
  - `bridge(name, folder, a, b, za, zb, width, deck_mat, frame_mat, rail_mat, pier=False)`
  - `railing(name, folder, pts, mat, rails=2|3, post_every=180)`
  - `sign_board(name, folder, x, y, z, yaw, w, h, text, board_mat)`
  - `arch_sign(...)`
  - `banner(...)`
- **`build_jigoku_real.py`:**
  - Opens a fresh `L_JigokudaniReal`.
  - Places the terrain tiles and the trail.
  - Places every building by kind, following the spec's build sheet (storeys: Korakukan's two biggest 3, the
    others 2, the sheds 1). It adds the Korakukan stone wall along the inn's river side, 7 m high.
  - Builds the bridges, the steps (the 55 steps with `steps=55`), the railings along the ramp and the pool path,
    the trailhead banner, the arch sign and the signs A–E.
  - Builds the pool from the rim and the water, and the geyser from the basin, the jet (stacked water cylinders),
    the ice dome and dense steam.
  - Adds steam over the pool, the river near the springs and the Korakukan bath.
  - Adds the river rocks, the monkeys (`BP_Monkey` with `BathSpot` = the pool, and perches for the perched ones)
    and the nav bounds over x −300 … 230.
  - Spawns the snacks directly.
  - Adds the player start, then the lighting with `pc.sun`, `pc.sky`, `pc.fog` and `pc.post`, using the old
    level's overcast values.
  - Finishes with blocking volumes along the box edges and `pc.finish()`.

- [ ] **Step 1:** Write `test_smoke_level` and `test_smoke_meshes` (in Task 8's harness file).
  - `test_smoke_level` checks that the script spawns ≥ 29 actors in building folders, exactly 86 actors from
    the monkey class, 3 collectibles and exactly 1 PlayerStart at `to_unreal(start)` + 130 cm z.
  - `test_smoke_meshes` checks that every `SMR_Terrain` tile in the playable box is saved.
- [ ] **Step 2:** Implement the three scripts.
- [ ] **Step 3:** Run the smoke tests. Expect a pass.
- [ ] **Step 4:** Commit.

### Task 8: Fake-unreal harness

**Files:** Create `tests/jigoku_real/fake_unreal.py` and `tests/jigoku_real/test_smoke.py`.

**Interfaces:**
- **`fake_unreal`:** a module object that stands in for `unreal`.
  - Any attribute is a recording stub class or function.
  - `Vector`, `Vector2D`, `Rotator`, `Transform` and `LinearColor` are real small classes with arithmetic.
  - `load_asset` returns a stub that records its path. A `KNOWN_ASSETS` set lists what earlier scripts create;
    loading an unknown `/Game/` path appends to `fake.missing`.
  - `spawn_actor_from_class` returns an actor stub that records its label, folder and location.
  - `Paths.project_dir()` returns the repo's project dir.
- **`run_script(path) -> Recorder`:** executes the script with `sys.modules['unreal']` patched.
- **Ordering:** this harness is built first in execution order (before Task 6), because Tasks 6–7 use it.

- [ ] **Step 1:** Write `test_fake_vector_math` (`Vector(1, 2, 3) + Vector(1, 1, 1) == Vector(2, 3, 4)`).
- [ ] **Step 2:** Implement the harness.
- [ ] **Step 3:** Run it. Expect a pass.
- [ ] **Step 4:** Commit.

### Task 9: README and hand-off

**Files:** Modify `README.md` (repo project README `the-gorillooms/README.md`).

- [ ] **Step 1:** Add "Jigokudani (Real)" to the Levels list.
- [ ] **Step 2:** Add a "How to build Jigokudani (Real)" section with the run order:
  1. `build_jigokudani_materials.py`
  2. `build_jigokudani_steam.py`
  3. `build_jigokudani_meshes.py`
  4. `build_bp_monkey.py` (if not built)
  5. `build_collectibles.py` (if not built)
  6. `build_jigoku_real_materials.py`
  7. `build_jigoku_real_meshes.py`
  8. `build_jigoku_real.py`
- [ ] **Step 3:** Add the manual menu-button steps: duplicate BtnJigoku in WBP_Menu, set its text, and point Open
  Level at `L_JigokudaniReal`.
- [ ] **Step 4:** Add the data credits: GSI and © OpenStreetMap contributors (ODbL).
- [ ] **Step 5:** Run the whole test suite, then commit and push.
