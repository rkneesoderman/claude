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

## The snow monkeys

`monkey.js` has no script to play. Each monkey has needs (`need`: cold, food, play, rest, company) that rise with time, a temper, and a memory of what it did lately. `choose()` weighs those with some chance and picks one of the behaviours in `DO`, such as forage, climb, bathe, groom, tease or snowball. Each behaviour is a generator that hands out single steps: a walk, a leap, a rest. Paths over the snow come from a search on the height map in `baked/land.json`, and ways through the trees from a search over the limbs. They react to you, to splashes and to each other.

There are four, of different sizes and tempers. Besides the snow, trees and bath they use the bamboo fences and the bath roof (`tops`) and the open snow beside the deck. `bake/perches.py` measures those places from the finished meshes and adds them to `land.json`, so run it after every bake: `python3 bake/perches.py baked`. A monkey that leaves the water is wet (`wet`): its coat lies in flat locks, it shakes itself before doing anything else, and then dries slowly. Path searches are spread over several frames so a headset does not stutter.

`bake/monkey.py` makes the body (`monkey.json`, 2,300 triangles).

## The buildings

The changing house, the lantern path and the inn are in `bake/scene.py`, lit into a third atlas (`atlas-c`). `walled()` in `main.js` skips whatever the walls hide.

## Sound, snow and steam

`sound.js` plays recordings, not made-up noise. `bake/sounds.py <folder>` fetches them, cuts out the good parts, joins the loops and writes one strip, `baked/sounds.mp3`, with `sounds.json` saying where each piece lies. Water, laps and the stove loop where they stand; wind comes and goes with no fixed beat; splashes, footsteps and landings pick a different take each time. Indoors, everything outside is muffled. `chatter` in `main.js` lets a monkey call now and then, often with an answer, each in its own voice, and lets snow slide off a branch.

When a headset cannot keep up (`level`), snow and steam thin out step by step instead of vanishing at once.

## The two waters

Both baths run the same height-field simulation (`FS_SIM`). The wooden one is smaller and its staves send waves back.
