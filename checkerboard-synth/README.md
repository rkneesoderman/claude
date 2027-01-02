# Checkerboard synth

A VR keyboard you play with your hands, standing on a huge checkerboard plane with pre-baked lighting. It runs in the browser, in a headset or on a computer or phone.

![The synth](preview.png)

**360 presets** in 18 families of 20: Piano, Electric Piano, Whirly, Organ, Clav and Harpsi, Bells, Mallets, Music Box, Synth Lead, Synth Brass, Pads, Strings, Plucked, Synth Pluck, Bass, Voices, Winds, and 8-Bit and Odd. Each family has five instruments in four versions (such as plain, Tremolo, Chorus, Dirty). The keyboard changes its look to match: 12 different bodies.

## Controls

| | How |
|---|---|
| Bare hands in VR | Press the keys and the touch screen with your fingertips. Faster is louder |
| Controllers in VR | You hold two mallets. Grip holds notes, left stick moves, right stick turns |
| Computer | Click, or A to ' on the keyboard. Z and X change octave, Space holds notes, left and right arrows change preset |
| Phone | Tap |

The screen has every preset, eight sliders (Tone, Attack, Release, Wobble, Chorus, Echo, Reverb, Volume), octave, Hold, and Lower and Raise. In VR the keys set themselves to your height when you start, sitting or standing.

## Running it

Everything is in `index.html`. It loads three.js from the internet. VR needs the page to be on an `https://` address.

- `tools/bake.mjs` works out the lighting and writes it into `index.html`. Run it after moving the objects or the sun.
- `tools/level.mjs` matches the loudness of all the presets. Run it after changing sounds.
