# Logo demo

**Watch it:** [`logo-demo.mp4`](logo-demo.mp4)

An 11-second animation test: a clay Claude logo rolls in, squishes, flips, hops, spins its wheels and falls from
the sky. Unofficial, not made or endorsed by Anthropic.

Every pose is calculated from the clock in `demo.py` (the `pose` function is the whole performance). `sound.py`
makes the sound effects. Both reuse the clay and the instruments from `../opus-trailer`, and the logo outline
comes from [Simple Icons](https://simpleicons.org).

```bash
pip install bpy==5.3.1 numpy scipy fonttools
```

```bash
python demo.py frames --pct 50 --spp 2
```

```bash
python sound.py sound.wav
```

```bash
ffmpeg -framerate 24 -i frames/%04d.png -i sound.wav -vf scale=1920:1080:flags=lanczos -pix_fmt yuv420p logo-demo.mp4
```
