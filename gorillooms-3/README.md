# Gorillooms 3 (the web version)

> **Not the same game as [`the-gorillooms`](../the-gorillooms).** That one is made in Unreal Engine 5.8. **Gorillooms 3** runs in a web browser (WebXR, three.js) and is one file: `index.html`.

A VR sandbox with Gorilla Tag-style movement: no sticks, you push off the ground and walls with your hands. It also plays on a computer in walk mode.

![Sunny Slides](sunny-slides.jpg)

![Night Slides](night-slides.jpg)

![Level 892, Level 33 and Level -37](new-levels.jpg)

![The Rotunda](rotunda.jpg)

![Levels 2 to 10](levels-2-to-10.jpg)

![Aero](aero.jpg)

![New rooms in seven levels](bigger-levels.jpg)

![Wild West](wild-west.jpg)

![Level 588](level-588.jpg)

## Levels

52 levels. The elevator goes to all of them.

- **Backrooms:** Backrooms, Levels 1 to 10, The Hub
- **Poolrooms:** Poolrooms, Spa, Palm, Grassrooms, Sunny Slides, Night Slides, the Rotunda, Level 892, Level 33, Level -37, and Levels 30, 37.2, 37.5, 37.73, 71, 88, 137, 252, 298, 330, 330.1, 330.5, 524, 588, 699, 851, 989 and 989.3
- **Styles:** Aero, Dorfic, Vaporwave, Y2K, Cosmic Bowling, Wild West
- **Places:** Lobby (test world), Shinkansen, Airport, Airplane, Moon, School

Some levels are based on the level descriptions on the Backrooms Fandom wiki.

### Bigger levels

Levels are getting new rooms so there is about twice as much to explore.

- **Done:** Backrooms, 37.2, 37.5, 37.73, 71, 330, 330.1, 330.5, 588, 699, 892, 33, Sunny Slides, Night Slides, the Rotunda, Wild West
- **Designed, not in the game yet:** Levels 2 to 6, 30, 88, 137, 252, 298, 524, 851, 989.3, Spa, Palm, Grassrooms, Dorfic, Vaporwave, Y2K, Cosmic Bowling

## How to play

The full version runs as a Claude artifact. Multiplayer, saved photos, voice typing and the Claude app on the school computers only work there.

`index.html` also opens on its own, but VR needs it to be served over https, and it loads three.js from the internet.

| | VR | Computer |
|---|---|---|
| Move | Push off things with your hands | WASD, mouse, Space |
| Use things | Grip to grab, trigger to use | Look at it and click |
| Spawn menu | Menu button, or hold X | M |
| Use seats, the bus, slides | Sit or climb in | E |
| Change level | Ride the elevator | The elevator, or the number keys for some levels |

## Making changes

Everything is in `index.html`: levels, models, sounds and textures are all built in code. Made with Claude.

## The monkey companion

`monkey/` holds the green monkey who sits on your shoulder and walks after you. `companion.js` is written for this game; the other files are copies from `monkey-robot/demo`. `index.html` has only small hooks (search for `BUD`), and loads the folder when someone switches him on in the spawn menu.
