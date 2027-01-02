# Snow Monkey Spring

A Japanese mountain hot spring on a winter morning in fresh snow, for VR headsets, computers and phones. Walk the cypress deck, wade in, sit down in the bath and stir the water. Open `index.html` from a web server.

The light is worked out offline with Blender's path tracer and stored in `baked/`. What still happens live: footprints, the clear water and how it bends what lies in it, the mirrored view in the water, the water moving around your hands, steam, mist around the lamps, falling snow, the spout, and glints on wet stone. If a computer cannot keep up, the mirrored view switches to a baked one by itself.

**Headsets and phones** load a separate light version (`baked/lite-*`): a fifth of the triangles, a quarter of the texture memory, and mist worked out per corner instead of per pixel. In VR a watchdog (`guard` in `main.js`) lowers the resolution when frames come late, and leaves VR if the headset still cannot cope. Add `?lite` to the address to see the light version on a computer.

[PROJECT_PROGRESS.md](PROJECT_PROGRESS.md) says what is done and what is left; [RESUME_INSTRUCTIONS.md](RESUME_INSTRUCTIONS.md) says how to open and carry on. `Project_Reviews/` has screenshots, `Reusable_Models/` has models for other projects.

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

### The model on its own

`model/SnowMonkey.glb` is the same monkey as an ordinary model file for Blender, Unity, Unreal or Godot: metres, facing +z, 17 bones, standing on all fours. The coat is eight thin layers (materials `fur 1` to `fur 8`); delete some for a cheaper monkey. It holds no animations, because in the game the monkeys work out their movements as they go. `python bake/monkey_glb.py monkey.json model/SnowMonkey.glb` makes it again.

## The buildings

The changing house, the lantern path and the inn are in `bake/scene.py`, lit into a third atlas (`atlas-c`). `walled()` in `main.js` skips whatever the walls hide.

## The instant camera and the picture book

`snap.js` holds their shapes, the print's shader (`FS_PRINT`, where the picture develops), the look of the cheap film and the store (`Album`, up to 40 pictures, kept in the browser's own storage). The rest is under "the instant camera" in `main.js`. On a screen: the Camera button, the C key or a click on the camera, then Take picture or Space; P opens the book. In a headset they hang at your sides, camera right and book left: hold the grip to take one, and the trigger shoots or turns the page. The other hand can pull the print out.

## The wood beyond the garden

`bake/trees.py` photographs each kind of tree in Blender and writes where every tree stands. `wood.js` puts those pictures up at their true places and sizes on real ground, so they shift against each other as you move. Only the mountains and the sky are a painted distance. Run it after `bake.py` and `lite.py`, because it replaces `far` and `lite-far`.

## The binoculars

`bino.js` turns the shape on a lathe; everything else is under "binoculars" in `main.js`. On a screen they lie on the stool, and the button, the F key or a click on them raises them. In a headset they hang from your neck on a strap: the grip (or a pinch) takes hold, lifting them to your eyes shows the enlarged view, and the trigger switches between 4 and 8 times. The black around the picture is drawn first, so the hidden part costs nothing. Steam is thinned while you look through, or it would fill the view.

## Sound, snow and steam

`sound.js` plays recordings, not made-up noise. `bake/sounds.py <folder>` fetches them, cuts out the good parts, joins the loops and writes one strip, `baked/sounds.mp3`, with `sounds.json` saying where each piece lies. Water, laps and the stove loop where they stand; wind comes and goes with no fixed beat; splashes, footsteps and landings pick a different take each time. Indoors, everything outside is muffled. Now and then snow slides off a branch (`slumps` in `main.js`).

When a headset cannot keep up (`level`), snow and steam thin out step by step instead of vanishing at once.

## Footprints

Every stride on snow presses a boot into a height map (`foots` in `main.js`, 80 points to the metre, about 3 MB, nothing is ever wiped). The snow shader (`TRACKS` in `shaders.js`) follows the line of sight down into that map, separately for each eye, so a print is a real hole with walls, a rim of pushed-up snow and its own shade. A second, coarse map says where there is anything to look for, so untouched snow costs one extra lookup. Monkeys leave small prints, and a hand laid on the snow leaves a dent. `bake/scene.py` measures where the deep snow can be walked (`walkable`, stored in `baked/walk.json`).

## Clear water

The pool has a modelled floor of gravel and stones. Everything solid (floor, rocks, hands, monkeys) goes through `SINK`, which draws whatever is under the surface where it seems to be from that eye, and `under()`, which takes the red out with depth and adds a little haze. The surface itself is drawn last and only adds reflections and glitter. Nothing fades out under water: the old hand shader did, and that was the bug of the vanishing hands.

## The two waters

Both baths run the same height-field simulation (`FS_SIM`). The wooden one is smaller and its staves send waves back.
