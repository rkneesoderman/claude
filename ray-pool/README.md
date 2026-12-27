# Ray Pool

A ray traced poolroom for VR headsets, computers and phones. You stand in a white-tiled room with round windows over the sea, and throw mirror, gold and glass balls into the pool.

All the ray tracing is **prebaked**. A path tracer ran once and saved the results as files (about 4 MB). While you play, the page only draws textured shapes, so headsets have far less to do.

## Controls

| | Headset | Computer | Phone |
|---|---|---|---|
| Throw a ball | Grip, near or far, then let go | Drag it, wheel for distance | Drag it |
| Light beam | Hold trigger | Light beam button or B | Light beam button |
| Walk | Left stick | W A S D or click the floor | Tap the floor |
| Look or turn | Right stick left and right | Drag, or Q and E | Drag |
| Day, sunset, night | Right stick up and down | Buttons | Buttons |
| Reset balls | A or X | Reset balls or R | Reset balls |
| Zero gravity | B or Y | Zero gravity or G | Zero gravity |

With bare hands, pinch to grab a ball, or pinch at nothing to shine the beam. You can walk into the pool.

## How to run

No build step. Serve the folder with any static server and open `index.html`. VR needs a WebXR browser (such as Meta Quest Browser) over HTTPS, then press **Enter VR**. It needs WebGL 2.

## What is baked

In `baked/`, with one set each for day, sunset and night:

- `light-*` all light on the room: sun, soft shadows and window light. Night also has five full bounces from the underwater lights; day and sunset use a fill light tuned by eye
- `share-*` how much of that light is direct sun, and how much came through the water
- `mirror-*` what mirrors and glass see, from the middle of the room
- `sky-*` sky, clouds, haze, sun and moon, and `soft-*` a small blurred copy that the sea reflects
- `sea` an eight second loop of ocean waves from a wind-driven wave spectrum
- `waves`, `caustics` a six second loop of the water, and the light it focuses (about a million photons per frame)
- `room.json`, `probes.json`, `tile.png` the room's shape, light in the air for the painted balls, and the tile pattern

## What still runs live

Anything that depends on you: how the balls move, their shadows on the room, splash rings, the sea's shading and drifting mist (looked up from the baked waves and sky), the lamp ball's glow, balls showing up in each other, and the path of the light beam. Floors and water reflect the room but not the balls.

## Baking it again

`sound.js` makes every sound once, when sound first starts: a ring for each material, splashes and the room's echo. After that they are only played back, placed where the ball is.

`bake/bake.sh` rebuilds everything in about half a minute on four processor cores. It needs a C compiler and Python with Pillow and numpy. `bake/bake.c` holds the room, colours and lights. The room's sizes also appear in `world.js` and `shaders.js`, and the sun angles in `main.js`, so change them together.

The earlier version that traced rays live is in this repo's history.
