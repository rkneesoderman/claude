# Opus 5.6 trailer

A 77-second claymation trailer for Claude Opus 5.6, made by Claude itself. A lump of clay is asked to
make its own trailer, so it builds each feature by hand on a tabletop set.

**Watch it:** [`opus-trailer.mp4`](opus-trailer.mp4) (1080p, with sound)

This is an unofficial trailer. It is not made or endorsed by Anthropic.

## What's in it

| Scene | What it explains |
|---|---|
| The lump wakes up, title | Introduction |
| Bracket on a turntable | 3D Builds, and BenchCAD 2.1 with tools: 65.3% to 91.4% |
| Jigsaw | Computer use: a Blender jigsaw finished in 5 of 5 runs (Opus 5.5: 0 of 5) |
| Columns | FrontierCode 2.0 Main, Terminal-Bench 4.1, Terminal-Bench-Science 0.1 |
| The answers card | Silently using a leaked answer: 17.3% down to 3.3% |
| The sea of paper | 1M-token context, deeper reading and more checking |
| The dial | Five effort levels, medium by default |
| $4 / $20 | Price per million input / output tokens, the same as Opus 5.5 |

Figures are the ones Anthropic published in its
[launch post](https://www.anthropic.com/news/claude-opus-5-6) on 21 December 2026. The columns are drawn
to scale from zero.

## How it's made

There are no video clips, 3D models, textures or samples. The only asset is the caption font
(Bricolage Grotesque, open licence in `fonts/OFL.txt`).

- `kit.py`: the clay material, the set, and the lump
- `scenes.py`: the ten scenes and their animation, posed 12 times a second like real stop-motion
- `render.py`: path-traces the poses with Blender's Cycles renderer
- `score.py`: synthesises the music and sound effects
- `comp.py`: adds captions and grade, and joins picture and sound

## Rebuild it

Needs Python 3.13 and ffmpeg. The render takes over an hour on four CPU cores, and picks up where it left
off if you stop it.

```bash
pip install bpy==5.3.1 numpy scipy pillow
```

```bash
python render.py frames --pct 75 --spp 6
```

```bash
python score.py score.wav
```

```bash
python comp.py frames score.wav opus-trailer.mp4
```
