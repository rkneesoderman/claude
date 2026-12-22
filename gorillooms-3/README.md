# Gorillooms 3 (the web version)

> **Not the same game as [`the-gorillooms`](../the-gorillooms).** That one is made in Unreal Engine 5.8. **Gorillooms 3** runs in a web browser (WebXR, three.js) and is one file: `index.html`.

A VR sandbox with Gorilla Tag-style movement: no sticks, you push off the ground and walls with your hands. It also plays on a computer in walk mode.

![Sunny Slides](sunny-slides.jpg)

![Night Slides](night-slides.jpg)

![Level 892, Level 33 and Level -37](new-levels.jpg)

![The Rotunda](rotunda.jpg)

## Levels

Lobby (test world), Poolrooms, Backrooms, Level 1 (parking garage), Shinkansen, Airport, Airplane, Moon, School, Sunny Slides, Night Slides, Level 892, Level 33, Level -37 and the Rotunda.

## How to play

The full version runs as a Claude artifact. Multiplayer, saved photos, voice typing and the Claude app on the school computers only work there.

`index.html` also opens on its own, but VR needs it to be served over https, and it loads three.js from the internet.

| | VR | Computer |
|---|---|---|
| Move | Push off things with your hands | WASD, mouse, Space |
| Use things | Grip to grab, trigger to use | Look at it and click |
| Spawn menu | Menu button, or hold X | M |
| Use seats, the bus, slides | Sit or climb in | E |
| Change level | Walk through a door | Doors, or number keys (0 is Sunny Slides, minus is Night Slides, = Level 892, [ Level 33, ] Level -37, \\ Rotunda) |

## Making changes

Everything is in `index.html`: levels, models, sounds and textures are all built in code. Made with Claude.
