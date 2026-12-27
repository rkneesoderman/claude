# Snow Lantern Spring

A Japanese mountain hot spring at dusk in fresh snow, for VR headsets, computers and phones. Walk the cypress deck, wade in, sit down in the bath and stir the water. Open `index.html` from a web server.

The light is worked out offline with Blender's path tracer and stored in `baked/`. What still happens live: the mirrored view in the water, the water moving around your hands, steam, mist around the lamps, falling snow, the spout, and glints on wet stone. If a computer cannot keep up, the mirrored view switches to a baked one by itself.

**Headsets and phones** load a separate light version (`baked/lite-*`): a fifth of the triangles, a quarter of the texture memory, and mist worked out per corner instead of per pixel. In VR a watchdog (`guard` in `main.js`) lowers the resolution when frames come late, and leaves VR if the headset still cannot cope. Add `?lite` to the address to see the light version on a computer.

See [REFERENCES.md](REFERENCES.md) for the photographs, building sources and scanned materials behind it.

## Rebuilding

```bash
bake/bake.sh
```

It installs Blender as a Python module, downloads the scans, bakes, and writes `baked/`. That takes about an hour on four processor cores. `bake/bake.sh 1024 6` makes a rough version in a few minutes. `bake/scene.py` holds the whole model and `bake/render.py` takes test photographs of it. The outline of the bath also appears in `main.js`, so change both together.

## The snow monkey

`monkey.js` plays it: a list of things to do (`PLAY`), and a body worked out each frame from where its hands and feet stand. `bake/monkey.py` makes its mesh (`monkey.json`, 2,300 triangles). `baked/land.json` holds the height of the far bank and the limbs it may climb, written by `bake.py`.
