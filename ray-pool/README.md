# Ray Pool

A real-time ray tracing simulation for VR headsets, computers and phones. You stand in a white-tiled poolroom with round windows over the sea. Every pixel is traced live by a shader: mirrors, glass, ripples, soft shadows and the bright caustic lines on the pool floor. There are no 3D models and no libraries.

## Controls

| | Headset | Computer | Phone |
|---|---|---|---|
| Throw a ball | Grip, near or far, then let go | Drag it, wheel for distance | Drag it |
| Light beam | Hold trigger | Light beam button or B | Light beam button |
| Walk | Left stick | W A S D or click the floor | Tap the floor |
| Look or turn | Right stick left and right | Drag, or Q and E | Drag |
| Move the sun | Right stick up and down | Sun slider | Sun slider |
| Reset balls | A or X | Reset balls or R | Reset balls |
| Zero gravity | B or Y | Zero gravity or G | Zero gravity |

With bare hands, pinch to grab a ball, or pinch at nothing to shine the beam. You can walk into the pool.

**Rays per pixel** limits how many rays each pixel may follow. Turn it down to 1 and mirrors, glass and water go dark, because nothing follows the light past the first surface.

## How to run

No build step. Serve the folder with any static server and open `index.html`. VR needs a WebXR browser (such as Meta Quest Browser) over HTTPS, then press **Enter VR**. It needs WebGL 2.

It changes resolution by itself to hold the frame rate. Add `?scale=0.8` to the address to fix it.

## What's in here

- `shaders.js` the ray tracer, plus upscaling and beam drawing
- `world.js` ball physics, floating, the water simulation, and the beam's own ray tracer
- `main.js` input, VR, sun, sound and drawing

The room's sizes appear in both `shaders.js` and `world.js`, so change them together.

## What is simplified

Soft shadows, bounced light and caustics use formulas instead of thousands of random rays, so the picture has no noise at headset speed. The colour split in the beam is exaggerated so you can see it, and beams do not show up in mirrors.
