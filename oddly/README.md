# Oddly

Twenty satisfying things to touch, based on the "oddly satisfying" videos people watch on loop. It runs in a browser on a phone or computer.

| Toy | What you do |
|---|---|
| **Goo** | Bars of paint drop onto a stone block. Change the viscosity from 0.5 (splashes) to 200 (stacks), or drag a steel ball through it |
| **Soap** | Cut a bar with a knife, push a wire grid through it to make cubes, or peel off a curl. Every cut is real, and shows the pattern inside |
| **Coil** | A steel coil of 1, 10, 50 or 200 tonnes rolls downhill through a concrete chute full of cars and into the sea. It is a real rolling body: hits knock it off line, it leans and swings up the banks. Cars fold where they are hit, lose panels, wheels and glass, and get thrown aside. Drag to look around |
| **Cloth** | A quilt made of 1 to 4,096 faces drops onto stairs, a cone or a ball. Grab it and drag |
| **Grass** | A steel bar or ball pushes through 4,200 soft blades (2,400 on phones), in slow motion or at full speed |
| **Dominoes** | Pick a shape or draw a line, knock it down, then watch it stand itself back up |
| **Beads** | 1,536 mixed beads fall through brass pegs and build a picture. Each bead is gently guided to its slot. Drag through them to scatter them |
| **Press** | A hydraulic press. Burst a watermelon, fold drinks cans, flatten a toy truck, or squash layer cake, jelly, clay, honey or sand |
| **Jelly** | Bears, cubes, rings, hearts and stars, from firm to completely soft. Drop them on a table, over steel bars or into a jar, then poke and pull them |
| **Music** | A marble bounces down a course worked out so every landing is a note of the tune. Old favourites, plus four written for this page: two in a dark fantasy game style and two eerie empty-room ones. Load any MIDI file, or draw your own bars under dripping marbles |
| **Sand** | Cut, comb, stamp or poke kinetic sand. Slices crack off and crumble. Keep holding the knife and drag to push the slice off the edge |
| **Glass** | Slice glass fruit with a clean ring, or smash it |
| **Shredder** | Drop cars and a bus between two toothed rollers and watch the scrap pile up |
| **Wash** | Foam and scrape a muddy rug, or pressure wash the grime off a mosaic |
| **Pool** | Clean out a neglected swimming pool: scoop up the leaves, scrub off the algae and vacuum the floor |
| **Lathe** | Carve a spinning block of wood. The grain is solid, so each cut shows what is inside. Then sand it and oil it |
| **Peel** | Pull the protective film off a screen, a steel plate or a fresh print |
| **Wreck** | Swing a wrecking ball into a tower, a chimney, houses or a wall, all laid brick by brick |
| **Zen** | A steel ball ploughs patterns in fine sand by itself, or follows your finger |
| **Pop** | Bubble wrap. Tap, drag, or pop the lot |

The page opens on a menu with a picture of each toy (`img/`). **All toys** at the bottom brings it back, and the toy you left waits, silent, until you return.

Space bar and arrow keys work too. All the sound is made live by the page, so there are no audio files. Phones that support it also buzz.

## How to run

No build step. Serve the folder with any static server and open `index.html`:

```
npx http-server oddly
```

## How it works

- `solver/solver.c` moves up to 26,000 particles and builds the smooth surface around them. Goo uses an incompressible liquid solver (`flow`) with implicit viscosity, which cannot store energy, so paint never bounces. The press uses a material point solver (`step`) for things that hold a shape.
- Kinetic sand is the same `step` solver built with `-DSAND` into `solver/sand.wasm.js`: grains cling until they are sheared too far, then let go so only friction is left and they pour and pile up (squeezing packs them again), blades can cut it, and each grain remembers where it started so the colours move with it. It sleeps when nothing moves. `sand-worker.js` runs it.
- `midi.js` reads a MIDI file in the page, takes the top voice for the marble and plays the rest underneath. The file is not sent anywhere.
- `solver/toys.c` is the quilt and the grass.
- `solver/jelly.c` fills each jelly shape with small tetrahedra. Strong inner drag and a limit on how fast a jelly can rise keep it from bouncing.
- `melon.js` is the watermelon: a rind fitted from real pieces, cut into 46 solid chunks (tumbled by Rapier) that turn to pulp only where the plate traps them.
- `crush.js` has the cans and the toy truck for the press.
- `solver/build.sh` compiles them to WebAssembly (needs clang and wasm-ld).
- `goo-worker.js` runs the goo off the main thread. It always simulates the time that really passed, so it keeps the right speed on any screen.
- `soap.js` splits solid shapes with a plane, and Rapier handles the tumbling. Rapier also runs `dominoes.js` and the watermelon chunks.
- `main.js` has the tabs and panel. On small screens the panel folds into one row with a More button.
- `cars.js` divides each car into columns that push back harder the more they are squashed, so what a coil does to a car comes from its weight.
- `core.js` has the studio and lighting.
- `audio.js` makes all the sound. Struck things are built from their ringing modes, wet things from bubbles, gritty things from showers of grains, all played in one shared room. `audio-worker.js` builds them in the background.

`lib/` holds three.js (MIT) and Rapier (Apache 2.0), with their licences.

## If it feels slow

Press **Speed** to see the frame rate and which graphics chip the browser is using. Laptops with two chips often give the browser the weaker one. On Windows, go to Settings, Display, Graphics, pick your browser and choose High performance.
