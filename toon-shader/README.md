# Toon Shader — a cel-shaded Minecraft shader pack

Makes Minecraft look like a cartoon: flat bands of light instead of smooth
gradients, ink outlines around everything, hard-edged shadows and a stepped sky.

Works with **Iris** (Fabric/Quilt/NeoForge) and **OptiFine**, Minecraft 1.16+ (Java Edition).

## What it does

- **Banded lighting** – sunlight, skylight and torch light are each cut into a
  few flat steps (2–6, default 3).
- **Ink outlines** – silhouettes (depth jumps) and creases (where faces meet at
  an angle) get a dark line, drawn on the nearer object. Lines fade out in the
  distance so far-off terrain doesn't turn to noise.
- **Cartoon shadows** – a sharp, unfiltered shadow map from the sun or moon.
- **Rim light** – a bright edge on the lit side of mobs and blocks.
- **Flat AO** – vanilla smooth ambient occlusion collapsed into one hard step.
- **Banded sky** – the sky gradient is drawn in flat stripes.
- **Colour** – a saturation boost and optional posterize.
- Nether and End get a flat cartoon ambient instead of sun lighting.

## Install

1. Install [Iris](https://irisshaders.dev) or OptiFine.
2. Copy `ToonShader.zip` (or the whole `toon-shader` folder) into
   `.minecraft/shaderpacks/`.
3. In game: *Options → Video Settings → Shader Packs* and pick **ToonShader**.

## Settings

*Shader Packs → Shader Options* (Iris) or *Shaders → Shader Options* (OptiFine):

| Option | What it changes |
| --- | --- |
| Light Bands | Number of light steps. 2 = very cartoony, 6 = subtler. |
| Band Edge Softness | 0 is razor sharp; a little softness stops shimmering. |
| Cartoon Shadows / Resolution / Distance | Turn shadows off for a big speed-up. |
| Sun Angle | Tilts the sun's path so block faces get different shades. |
| Outlines → Width, Darkness, Sensitivity | Darkness 0 is pure black ink. |
| Colour & Style → Saturation, Posterize, Rim Light, Flat AO, Banded Sky | |

## How it works

- `gbuffers_*` programs store each surface's unlit colour, normal and lightmap.
- `composite` does the lighting: `toonBand()` in `shaders/lib/common.glsl`
  quantizes every light term, then outlines are found by comparing each pixel's
  depth and normal with its neighbours.
- `final` applies saturation and posterize.

All shaders are GLSL 1.20 and were checked with `glslangValidator`. The pack
has not been run inside Minecraft yet, so please report anything that looks
off (and which loader and Minecraft version you use).
