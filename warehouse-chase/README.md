# Warehouse chase

**Watch it:** [`warehouse-chase.mp4`](warehouse-chase.mp4)

A 16-second chase: a rubber Claude logo and four Deep Monkeys run from the Stoker, a furnace robot, through a
warehouse. Unofficial, not made or endorsed by Anthropic.

It follows the same story as [`../cave-chase`](../cave-chase), with realistic materials instead of clay, a new set,
and a new run cycle: one hand is always on the floor, and a planted hand stays where it landed. `--check` measures that.

The monkeys are the model from [`../deep-monke/unreal`](../deep-monke/unreal). The crate wood is a CC0 Poly Haven
scan from `../deep-monke/tex`. The warehouse, the robot, the tune and the sounds are original and made by the code
here. No files from Gilla or Gorilla Tag are used, and the warehouse is not a copy of either game's maps.

It also needs `../opus-trailer` (instruments and tools) and `../logo-demo` (the logo outline).

```bash
pip install bpy==5.3.1 numpy scipy fonttools
```

```bash
python chase.py frames --pct 44 --spp 2
```

```bash
python chase.py frames --steps
```

```bash
python sound.py sound.wav frames/steps.json
```

```bash
ffmpeg -framerate 24 -i frames/%04d.png -i sound.wav -vf scale=1920:1080:flags=lanczos -pix_fmt yuv420p warehouse-chase.mp4
```
