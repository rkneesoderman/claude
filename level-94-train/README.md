# Level 94 Line train

A stainless double-decker train with a teal electric engine and five coaches, in a made-up Level 94 Line paint job with Cry Man on the front. It's the train from the Poolside VR lounge.

![The train, inside and out, with wireframes](preview.jpg)

| File | Triangles | Use it for |
|---|---|---|
| `level-94-high.glb` | 1,122,896 | Close-up renders, baking |
| `level-94-game.glb` | 488,408 | Games, when you can walk up to it |
| `level-94-light.glb` | 97,770 | Trains in the background, or VR |
| `level-94-upstairs.glb` | 330,009 | The upper deck, with 64 seats, screens and your table |
| `level-94-cab.glb` | 11,762 | The driver's cab, with two levers that move |

The first three are the whole train from outside: the engine and five coaches. The coaches share one model, so extra ones add very little to the file size. The files open in Blender, Unreal, Godot and three.js, and the pictures are packed inside them (also in `textures/`).

- **Size:** real metres. The whole train is about 150 m long. The top of the rail is Y = 0, up is +Y, and the train faces -Z.
- **Moving parts are separate, named objects:** `bogie_front/rear`, `wheels_front_1` and so on (radius 0.46 m, turning around X), and `lever_power` and `lever_brake` in the cab.
- **Distances between bogies:** 18 m on a coach and 10 m on the engine. Coaches are 26.15 m apart.
- **The windows from outside are dark glass**, so the inside comes as its own files. To line them up, put `upstairs` at (-1.09, 2.42, 0.62) inside a coach, and `driver_cab` at (0, 1.72, -7.9) inside the engine. Hide the outside of that car when you're in it, because the inside doesn't fit perfectly within it.
- The tile lines, wood grain and seat pattern are drawn by shaders in the lounge, so they're plain colours in the GLB files.

![The train in the Poolside VR lounge](in-the-lounge.jpg)

## Changing it

`source/` holds the scripts that make the model. They need Python with numpy, scipy, shapely and mapbox-earcut, Node with `meshoptimizer`, and a C compiler. Compile `vao.c` to `vao`, then run `mktrain.py` and `glbtrain.py` from inside `source/`. `train.js` is the ride code from the lounge, for reference; it doesn't run on its own.
