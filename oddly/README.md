# Oddly

Six satisfying things to touch, based on the "oddly satisfying" videos people watch on loop. It runs in a browser on a phone or computer.

| Toy | What you do |
|---|---|
| **Goo** | Bars of paint drop onto a stone block. Change the viscosity from 0.5 (splashes) to 200 (stacks), or drag a steel ball through it |
| **Soap** | Cut a bar with a knife, push a wire grid through it to make cubes, or peel off a curl. Every cut is real, and shows the pattern inside |
| **Coil** | A steel coil of 1, 10, 50 or 200 tonnes rolls down a concrete chute full of cars. Drag to steer. The cars stay crushed |
| **Press** | A hydraulic press on layer cake, jelly, clay, honey or sand |
| **Wash** | Pressure wash the grime off a mosaic |
| **Pop** | Bubble wrap. Tap, drag, or pop the lot |

Space bar and arrow keys work too. All the sound is made live by the page, so there are no audio files. Phones that support it also buzz.

## How to run

No build step. Serve the folder with any static server and open `index.html`:

```
npx http-server oddly
```

## How it works

- `solver/solver.c` is a 3D material point solver, compiled to WebAssembly by `solver/build.sh` (needs clang and wasm-ld). It moves up to 26,000 particles and builds the smooth surface. Goo and Press both use it: paint, honey, clay, jelly and sand are the same equations with different numbers.
- `goo-worker.js` runs the solver off the main thread. If a device can't keep up, the goo goes into slow motion instead of stuttering.
- `soap.js` splits solid shapes with a plane, and Rapier handles the tumbling.
- `cars.js` divides each car into columns that push back harder the more they are squashed, so what a coil does to a car comes from its weight.
- `core.js` has the studio, lighting and sound.

`lib/` holds three.js (MIT) and Rapier (Apache 2.0), with their licences.
