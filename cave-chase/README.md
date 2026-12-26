# Cave chase

**Watch it:** [`cave-chase.mp4`](cave-chase.mp4)

A 16-second chase: a clay Claude logo and four Deep Monkeys run from the Stoker, a furnace robot, through a canyon
mine. Unofficial, not made or endorsed by Anthropic.

The monkeys are the model from [`../deep-monke/unreal`](../deep-monke/unreal), with a run cycle written for this
film. The canyon, the robot, the tune and the sounds are original and made by the code here. No files from Gilla or
Gorilla Tag are used.

- `chase.py` the set, the characters, the shots
- `sound.py` music and sound effects

It also needs `../opus-trailer` (clay and instruments) and `../logo-demo` (the logo).

```bash
pip install bpy==5.3.1 numpy scipy fonttools
```

```bash
python chase.py frames --pct 44 --spp 2
```

```bash
python sound.py sound.wav
```

```bash
ffmpeg -framerate 24 -i frames/%04d.png -i sound.wav -vf scale=1920:1080:flags=lanczos -pix_fmt yuv420p cave-chase.mp4
```
