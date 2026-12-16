# Poolrooms — a liminal pool shader pack

Turns Minecraft into the **Poolrooms**: endless bright, white-tiled halls full of
still, clear turquoise water and soft light that seems to come from nowhere.

Works with **Iris** and **OptiFine**, Minecraft Java 1.16+.

## What it does

- **Pool tiles** – white blocks become glossy square tiles with grout lines
  (4 per block by default): quartz (all kinds, slabs and stairs), white
  concrete, white terracotta, calcite, diorite, bone block, snow block, white
  wool and carpet.
- **Clear turquoise water** – you can see the floor, with depth-based colour,
  waves, refraction (the floor wobbles) and reflections.
- **Caustics** – rippling light patterns on everything under water.
- **Shadowless liminal light** – bright, even, slightly cyan light, even in
  rooms with no sky. It's the same day and night (Timeless Light option).
- **Reflective floors** – tiles reflect the room (screen-space reflections).
- **Camera feel** – glow around bright areas, a pale haze, slight lens
  fringing, film grain and a vignette, like an old digital camera.

## Install

1. Install [Iris](https://irisshaders.dev) or OptiFine.
2. Copy `Poolrooms.zip` into `.minecraft/shaderpacks/`.
3. Pick **Poolrooms** under *Video Settings → Shader Packs*.

## Build your own pool room

Build a big room out of **smooth quartz** or **white concrete**, dig a
2–3 block deep pool with the same blocks, fill it with water, and leave the
ceiling closed. Glowstone or sea lanterns hidden behind the walls aren't even
needed: the shader lights rooms by itself.

## Settings

*Shader Options* has four pages: brightness and time of day, **Pool Tiles**
(tile size, grout, gloss), **Water** (clarity, waves, caustics, reflections)
and **Camera & Haze** (glow, haze, fringing, grain, vignette). Turn
Reflections off or Reflection Quality down if it runs slowly.

## How it works

| Pass | Job |
| --- | --- |
| `gbuffers_*` | Store colour, normal and light level. Tiles get their grid here; water stores its wave normal in its own buffers. |
| `composite` | Soft lighting and caustics on everything under water. |
| `composite1` | Water (refraction, absorption, reflection), glass, tile gloss and haze. |
| `composite2` | Blurs the image for the glow. |
| `final` | Glow, exposure, lens fringing, vignette and grain. |

The shaders are GLSL 1.20 and every pass compiles with `glslangValidator`.
It hasn't been run inside Minecraft yet, so expect to tweak values after
seeing it.
