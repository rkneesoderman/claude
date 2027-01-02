# Progress

Where the big upgrade stands, and how each part is made. Newest first.

## Done (January 2027)

- **Level 0 and the Poolrooms on the rides** are real floor plans now: rooms, corridors, columns, doorways, a sunken pit, stairs into water, pools of different shapes, several ceiling heights. Each kind has two 80 m sections whose light is worked out in advance. They repeat along the track and road.
  - Floor plans: `source/halls/mods.py`. Builder: `zone.py`. Light: `bake.py` then `export.py`.
  - In the game: `hallRow` in `source/main.js`. Water is clear, with the pool floor, steps and caustics visible and a reflection of the real ceiling.
- **The countryside by the train** is made of places: 7 villages, 12 farms of three kinds, 2 works, the airport's edge, and woods with different trees between them. See `village`, `farmst`, `works`, `airedge` and `wood` in `main.js`.
- **Hill farm** (Skip, Hill farms): 12 terraces that follow the slope, each split into separate fields, with banks, walls, hedges, a track, farmhouses, woods and rock above. See `HF` in `main.js`.
- **Far land** has fields only on gentle ground, then pasture, woods and rock. See `lay()` in `source/world/world.py`.
- **Bus road**: farms, fields, a village, a works and a mountain hamlet.
- **21 new models** in `source/world/settle.py`, packed by `mksettle.py`, plus models shared between the train and the bus.
- **Seat screen and all nine games** redrawn in Frutiger Aero. Pictures of places are photos of the rides (`source/places.py`).
- **Recorded sounds** instead of beeps (`SOUNDS.md`), and a mute button on the page.
- **Rain** stops in the tunnel, the glass dries, and there is more rain outside than on the window.

## Limits to keep

- About 490 thousand triangles for each eye is the most seen in these places so far. The seat on the train at the airport end is the heaviest.
- Nothing here needs effects that a Quest can't run: light is baked, models are instanced and have far versions.

## Checked

- Every room, both driving modes, the lemonade, skipping, the map and the seat screen, in a simulated headset. Not yet on a real one.
