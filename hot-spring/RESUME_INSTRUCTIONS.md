# Picking this project up again

## Open it

It is a plain website with no build step, but it must come from a web server, because browsers refuse to load its files from a folder.

```bash
python3 -m http.server 8000
```

Run that in this folder, then open `http://localhost:8000`. A headset only offers VR over `https` or on `localhost`.

- `index.html` is the entry point.
- `?lite` shows the headset version on a computer. `?mirror=1` keeps the live reflection on; `?mirror=0` turns it off.

## What is where

| File | What it does |
|---|---|
| `main.js` | loading, drawing, controls, VR, water simulation, footprints, hands, binoculars |
| `shaders.js` | every material: baked surfaces, water, snow prints, steam, hands, fur |
| `monkey.js` | how the monkeys decide, move and deal with each other |
| `bino.js`, `sound.js` | the binoculars' shape, the recorded sounds |
| `snap.js`, `wood.js` | the instant camera, prints and picture book; the trees beyond the garden |
| `baked/` | the finished light, pictures and meshes the game loads |
| `bake/scene.py` | the whole place, modelled in Blender by script |
| `bake/bake.py`, `lite.js`, `lite.py` | light the scene and pack it for computers and headsets |
| `bake/trees.py` | the far trees, their ground, and the painted mountains and sky. Run last |
| `bake/standout.py` | saves the best models on their own |
| `Reusable_Models/` | those models: `.blend`, `.glb`, textures, preview |
| `model/SnowMonkey.glb` | the monkey as an ordinary model |
| `Project_Reviews/` | real screenshots from the game |

## How the picture is made

WebGL 2, written by hand, no engine. Sunlight, skylight and shadows are worked out once in Blender (Cycles) and stored in three texture sheets (`atlas-a` garden, `atlas-b` bath and deck, `atlas-c` buildings), plus light per corner for the firs and a picture of the distance. The colours are stored as cube roots: the shader computes `c*c*c*range`, and the ranges are in `baked/scene.json`.

Live on top of that: footprints, water, reflection, steam, snowfall, hands and monkeys.

## VR

Headsets and phones load the `baked/lite-*` files only. `guard` in `main.js` lowers the resolution, then steam and snow, when frames come late, and leaves VR if that is not enough. Your eyes stand 1.40 m above the floor (a person of 5 ft): the game takes the tallest you have stood so far as "standing" and shifts the view to fit. Change `EYE` in `main.js` for another height.

## Light the scene again

`bake/bake.sh` does everything and takes over an hour on four cores; `bake/bake.sh 1024 6` is a rough version. Two warnings:

1. `baked/land.json` holds the places the monkeys use. Run `python3 bake/perches.py baked` after a bake, or keep the old file if no ground, rock or tree moved.
2. The outline of the bath, the deck and the walls is also in `main.js`. Change both together.

See `PROJECT_PROGRESS.md` for what is finished and what is left.
