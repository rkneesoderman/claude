# Poolside VR lounge

A place to sit and relax in VR. You're in a chair, with a glass tank of water you can pick up and shake, a floating tablet, things to do, and Cry Man in every room, each time in a spot of his own. It runs in the browser, in a headset or on a computer.

![Every room](preview.jpg)

**18 rooms:** Pool hall, Level 0, Level 1, Flooded Windows, Waterslides, Blue Arches, The Train, Travel Bus, Empty Mall, The Flight, Airport, Dark Suburbs, Ray Lab, DORFic, Dark Aero, Aqua Aero, Frutiger Metro and Frutiger Aero.

- **The Train** is a 47 km loop with five stops, a valley in Japan, screen games, outside views and a cab you can drive from.
- **Travel Bus** is a 25 km road trip with Cry Man driving: a city, a suspension bridge, a beach town, rainy mountains, a Level 0 tunnel, a diner, desert and a night drive back. It has screen games, five views, a driver's seat, and a can of Tears of Lemon you can pick up and drink. It never runs out.
- **The Flight** is a window seat from the gate to landing, about 14 minutes, over the same city and countryside.

![Japan on the train line](japan.jpg)

![The Travel Bus](travel-bus.jpg)

You can skip to any part of the train, bus or plane ride: press Skip ahead on the seat screen, point at the line on its map, or use the buttons on the page. Japan is on the train.

![Lemonade, the train map and skipping](lemonade-and-skipping.jpg)

## Running it

The rooms load as you visit them, so opening `index.html` by double-clicking won't work. Start a small server in this folder:

```
python3 -m http.server 8000
```

Then open `http://localhost:8000` on that computer. It needs the internet once, to load three.js. To use VR on a headset, the page has to be on an `https://` address.

**What only works inside Claude:** talking to Claude on the tablet, dictation, and the spoken voices use Claude's own page features. Everywhere else, the tablet says "Not connected". The rooms, games and rides still work.

## What's here

| Path | What it is |
|---|---|
| `index.html` | The finished lounge |
| `rooms/` | Models, light maps and textures, loaded one room at a time |
| `source/main.js` | All the code for rooms, controls, games, the flight, the train and the bus |
| `source/sim.js` | The water in the tank |
| `source/page.html` | The page, its buttons and the help text |
| `source/assets.json` | The first room and shared pictures, packed as text |
| `source/build.py` | Puts those four together into `index.html` |
| `source/rooms/` | Scripts that model the still rooms and work out their lighting |
| `source/world/` | Scripts that model the plane, train, airport, city and railway, the valley in Japan, the bus and its road trip, and the detailed props in the older rooms |

To change how something works, edit `source/main.js` and run `python3 source/build.py`.

The scripts in `source/rooms/` and `source/world/` are kept for reference. They have folder paths from the machine they were written on, so they need those changed before they'll run. The Japanese signs are drawn with the free Noto Sans JP font. The plane and train models are also saved on their own, in [`backrooms-air-plane`](../backrooms-air-plane) and [`level-94-train`](../level-94-train).
