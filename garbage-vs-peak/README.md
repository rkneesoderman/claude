# Garbage vs Peak

Twenty small web projects made by Copilot and Gemini, each running next to a fixed, high quality remake.

- `index.html` is the Frutiger Aero desktop that shows each pair side by side.
- `originals/` holds the 20 files exactly as they were made.
- `originals/backrooms_lvl_37_art_1_view.html` is the same picture with an HTML shell around it, because the original is a bare SVG saved as .html.
- `remakes/` holds the new versions, under the same file names. `three.min.js` is three.js r158 (MIT licence). Everything else is written for this project.
- `items.js` lists what was wrong and what changed for every pair.

Open `index.html` in a browser. It needs no build step and no server. Two originals still download three.js from the web.
