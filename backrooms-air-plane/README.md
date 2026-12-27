# Backrooms Air plane

A detailed single-aisle airliner in a made-up Backrooms Air paint job: pool-tile belly, wallpaper tail and Cry Man on the fin. Registration N33CRY.

![The plane, with wireframes before and after reducing](preview.jpg)

| File | Triangles | Use it for |
|---|---|---|
| `backrooms-air-high.glb` | 567,728 | Close-up renders, baking |
| `backrooms-air-game.glb` | 189,092 | Games, when you can walk up to it |
| `backrooms-air-light.glb` | 41,920 | Parked in the background, or VR |

The files open in Blender, Unreal, Godot and three.js. The paint is packed inside them, and is also in `textures/`.

- **Size:** real metres, 44.5 m long. The nose is at the origin, the tail points along +Z, up is +Y, and the wheels touch the ground at Y = -3.72.
- **Moving parts are separate, named objects:** `fan_left/right`, `flapin`, `flapout`, `slat`, `spoil`, `spoili`, `ail` and `gear` (each with `L` or `R`), and `nose` for the nose wheels. Hinge positions are in `HINGE` at the end of `source/plane.py`.
- **`trim`** is the rims round the windows and doors. Hide it for views from inside.
- The pool-tile belly and engines are plain teal in the GLB files. The tile lines are drawn by the shader in `source/craft.js`.

## Changing it

`source/` holds the scripts that make the model. They need Python with numpy, scipy, shapely, mapbox-earcut, opencv and cairocffi, Node with `meshoptimizer`, and a C compiler. `skin.py` reads the Cry Man picture from a fixed path, so point it at `cryman.png` first, and `vao.c` has to be compiled to `vao`. Then run `mkplane.py`, `skin.py` and `glb.py`.
