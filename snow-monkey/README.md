# Snow monkey

A Japanese macaque sitting on a snowy rock by a hot spring, sculpted entirely in code.

- `snow_monkey.glb`: the model, in metres, y up. Separate parts: Body, BodyFur, Head, HeadFur, eyes, blink lids, Rock and SnowCap. Colour is in the vertices, so there are no textures.
- `index.html`: the 3D viewer. Serve the folder (`python3 -m http.server`) and open it in a browser. It needs internet access for three.js.
The viewer's "Compare with earlier" button shows the first monkey from `the-gorillooms`, rebuilt from its build scripts, beside this one.

- `build_snow_monkey.py`: makes the model. `pip install numpy scipy scikit-image fast-simplification`, then `python build_snow_monkey.py`.

It is a detailed display model (about 543,000 triangles, mostly fur) with no skeleton. To blink, rotate the Lid parts 1.75 radians about their local X axis.
