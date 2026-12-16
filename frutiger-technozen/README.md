# AeroZen: Frutiger Aero × Technozen

A Mii-like figure in a glossy lime-and-white interior, path-traced live in the browser.

Open `index.html` in a browser with WebGL2. Drag to orbit, scroll to zoom.

## Renderer (`engine.js`)

- Progressive path tracer over signed distance fields (WebGL2, float accumulation).
- While the camera moves it draws a low-resolution preview with fewer bounces.
  When the camera stops it renders at full quality.
- Each full-quality pass is split into horizontal bands. The band count adapts so a
  single frame stays within about 22 ms and the page stays responsive.
- Lighting: cone-sampled soft sun, a sampled ceiling area light, sky light, and
  emissive walls and display cases.
- Materials: clear-coat plastics with analytic glints, chrome, thin glass,
  thin-film iridescent bubbles, and refractive water (the water is not in the current scene).
- Also: depth of field, subpixel anti-aliasing, a firefly clamp, bloom and an ACES tonemap.

## References

Images come from the Aesthetics Wiki pages
[Frutiger Aero](https://aesthetics.fandom.com/wiki/Frutiger_Aero) and
[Technozen](https://aesthetics.fandom.com/wiki/Technozen). They are shown on the design canvas.
