# Checkerboard synth

A VR keyboard you play with your hands, standing on a huge checkerboard plane with pre-baked lighting. It runs in the browser, in a headset or on a computer or phone.

![The synth](preview.png)

**360 presets** in 18 families of 20: Piano, Electric Piano, Whirly, Organ, Clav and Harpsi, Bells, Mallets, Music Box, Synth Lead, Synth Brass, Pads, Strings, Plucked, Synth Pluck, Bass, Voices, Winds, and 8-Bit and Odd. Each family has five instruments in four versions (such as plain, Tremolo, Chorus, Dirty). The keyboard changes its look to match: 12 different bodies.

## Controls

| | How |
|---|---|
| Bare hands in VR | Press the keys and the touch screen with your fingertips. Faster is louder |
| Controllers in VR | Gloves that play with the pointing finger. Trigger or grip closes the other fingers. Mallets are an option in Setup, and with those the grip holds notes |
| Computer | Click, or A to ' on the keyboard. Z and X change octave, Space holds notes, left and right arrows change preset |
| Phone | Tap |

The screen has three pages. **Sounds** has every preset and eight sliders. **Songs** has the tunes. **Setup** changes how many keys there are (five notes to five octaves), their size, what flies out (music notes, balls or nothing), hands or mallets, and your height. Thumbsticks are locked at first, so a drifting stick can't move you. In VR the keys set themselves to your height when you start, sitting or standing.

## Songs

Notes fall down the screen onto the keys, and the next key lights up yellow.

- **Wait for me** stops until you press the right key, **Keep time** doesn't, and **Listen** plays by itself. **Music box** plays it as a music box.
- **Next part** picks which instrument you play. The rest plays along.
- Ten tunes are built in, all old enough to be out of copyright.
- **Add a MIDI** on the web page (or drop a file on it) adds your own. Inside Claude they are saved to your private storage, so they show up on your headset too. Anywhere else they stay in that browser.

## Running it

Everything is in `index.html`. It loads three.js from the internet. VR needs the page to be on an `https://` address.

- `tools/bake.mjs` works out the lighting and writes it into `index.html`. Run it after moving the objects or the sun.
- `tools/level.mjs` matches the loudness of all the presets. Run it after changing sounds.
