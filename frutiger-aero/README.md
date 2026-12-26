# Frutiger Aero figure

A glossy two-circle figure (ball head, rounded body) in four Frutiger Aero locations, ray traced live in the browser.

Open `index.html` in a browser with WebGL2. Drag to orbit, scroll or pinch to zoom, and use the
buttons to change colour. Without WebGL2 the page shows `preview.png`.

## Locations

- Shop: lime wall, lit display cases, leaf-print glass
- Meadow: rippling water, dandelions, a glass city on the horizon
- Lounge: rounded capsule room with portholes and white pod seats
- Hall: ribbons of light through the ceiling and floor, planted alcoves

To add one, add an entry to `LOCATIONS` in `engine.js`. Each has its own shader, compiled on first visit.

## Renderer (`engine.js`)

- Surroundings are intersected analytically. Only the figure and up to two props are ray-marched, each inside a
  bounding sphere.
- Lighting has no random sampling, so the first frame is already clean. 96 frames refine edges and lens
  blur, then drawing stops until something changes.
- While the camera moves, resolution adapts to hold the frame rate.
- The figure refracts and absorbs light by thickness, with a dark coloured rim, a glowing base and a
  large softbox reflection.
- Mirror floor, parallax display cases, thin-film bubbles, bloom.

## References

- Figure: [Frutiger Aero Wiki, Icons](https://frutigeraero.fandom.com/wiki/Icons) and
  [Nuvola](https://commons.wikimedia.org/wiki/File:Nuvola_apps_kuser.svg)
- Room: [Aesthetics Wiki, Frutiger Aero](https://aesthetics.fandom.com/wiki/Frutiger_Aero)
