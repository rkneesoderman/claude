# Model me a…

A realistic 3D grass meadow in one web page, with Claude built in. Type or say what you want and it happens:

- **Build things:** "model me a chair", "plant three oak trees around me", "build a campfire".
- **Change what you picked:** click a model, then "make it red", "add a cushion", or "delete it".
- **Change the world:** "make it sunset", "make it night", "turn this into a snowy field", "make the grass taller and wilder", "foggy morning".

Walk with WASD or the arrow keys (Shift to run, on-screen arrows on a phone), drag to look. The 🎤 button takes your voice where the browser allows it.

Live version: https://claude.ai/artifact/2nstjA3YJwwp4tuCgX4G3n

## How it works

It only works as a Claude artifact, because it asks Claude through the artifact's `sample` capability. Each request sends Claude the current world settings, the names of what's been built, and the selected model, and Claude answers with JSON that can:

- `add` new models, each a list of boxes, cylinders, spheres, cones and rings (size, position, rotation, colour), placed relative to where you stand;
- `change` or `remove` the selected model, or `clear` everything;
- patch the `world`: sun height, direction, colour and strength; sky and ambient light colours; fog; clouds; ground colour; grass colour, height, density and wind; exposure.

The grass is up to 300,000 individual blades drawn by one shader, which sway in the wind and follow you so the meadow never runs out. Everything is drawn with three.js r128.
