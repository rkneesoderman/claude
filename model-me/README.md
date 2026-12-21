# Model me a…

A realistic 3D grass meadow in one web page, with Claude built in. Type or say what you want and it happens:

- **Build things:** "model me a chair", "plant three oak trees around me", "build a campfire".
- **Change what you picked:** click a model, then "make it red", "add a cushion", or "delete it".
- **Download models:** select one and press Download, or use "Download all models", to save a `.glb` file that opens in Blender, Unity, Unreal or Windows 3D Viewer. You can also just ask: "download it".
- **Let it write code:** "make it rain", "add fireflies", "add a day and night cycle". The in-game Claude can read this page's own source, try JavaScript, and install its own code ("mods") that keep running. They're listed above the text box; ✕ removes one.
- **Change the world:** "make it sunset", "make it night", "turn this into a snowy field", "make the grass taller and wilder", "foggy morning".

Click the scene to lock the mouse and look around (Esc frees it, Enter jumps to the text box). Left-click a model to pick it; hold the left button to drag it. Q/E or the ⟲ ⟳ buttons turn it, and Delete or Backspace removes it. While Claude works, "What Claude is doing" shows each step live (its own notes, the code it reads, the code it installs), and Ask turns into Stop. "Reset world" puts the ground, sky, grass, light and weather back to how they started and removes Claude's code, but keeps your models; it turns into "Undo reset" for a few seconds.

Walk with WASD or the arrow keys (Shift to run, on-screen arrows on a phone), drag to look. The 🎤 button takes your voice where the browser allows it.

Your world (models, settings and Claude's code) is saved privately for you as you play and comes back on your next visit, on any device. "Reset world" only resets the ground, sky and weather.

**Fast / Best:** Fast uses Claude's everyday model; Best uses the most capable one, which is slower and uses more of your limits. Your choice is remembered.

Live version: https://claude.ai/artifact/2nstjA3YJwwp4tuCgX4G3n

## How it works

It only works as a Claude artifact, because it asks Claude through the artifact's `sample` capability. Each request sends Claude the current world settings, the names of what's been built, and the selected model, and Claude answers with JSON that can:

- `add` new models, each a list of boxes, cylinders, spheres, cones and rings (size, position, rotation, colour), placed relative to where you stand;
- `change` or `remove` the selected model, or `clear` everything;
- install or remove `mods`: JavaScript run as `function(api, THREE)`, kept across reloads; with tools it can `read_source`, `run_js` and `install_mod` to test and fix its own code before answering;
- `download` the selected model or all of them;
- patch the `world`: sun height, direction, colour and strength; sky and ambient light colours; fog; clouds; ground colour; grass colour, height, density and wind; exposure.

The grass is up to 300,000 individual blades drawn by one shader, which sway in the wind and follow you so the meadow never runs out. Everything is drawn with three.js r128.
