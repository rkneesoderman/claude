# Jigokudani (Real): design

A new level that recreates the real Jigokudani snow monkey valley (Yamanouchi, Nagano) as closely as the public
survey data and visitor photos allow. It is separate from the existing `L_Jigokudani` level, which stays as it is.

Maps: `docs/jigokudani-reference/route_map.jpg` (the whole walk) and `park_core_map.jpg` (the park, labelled).

## Intent

The user wants realism. That means the real ground shape, the real number of buildings and bridges, and each
one in its real place, so that someone who has walked to the snow monkeys would recognise every turn. The level
covers the visitor's real walk: the Kanbayashi trailhead, the 1.6 km Yumichi forest trail, the arrival at
Korakukan inn and the geyser, the 55 steps up to the park building, and the walk out to the monkey pool. It ends
just past the pool. The big erosion-control dam farther up the river is left out because, in the user's words,
"the dam doesn't have anything to do with monkeys".

## Goals

- **Real scale (1:1).** Distances, heights and slopes match the survey data. The trail is 1,620 m long and climbs
  from about 811 m to 835 m above sea level. The park building stands at about 855 m.
- **Real terrain.** The ground comes from the national 5 m elevation survey, smoothed, with paths, steps and
  walls cut into it.
- **Real layout.** Every building, bridge, stair and wall in the area is placed from OpenStreetMap footprints (mapped
  2024–2026), using its real centre, size and rotation. Where the data is thin, the aerial photo is checked.
- **Real look.** Each structure is built to match the reference photos: materials, colours, storeys, railings and
  signs (see the build sheet below).
- **Winter.** Snow about 1 m deep off the paths, a packed and icy trodden trail, snow on roofs and rocks, steam
  over the pool, the geyser and the river, and an overcast sky with light snowfall.
- **Monkeys.** The existing monkey AI is reused. Most monkeys are at and around the pool and on the riverbed by the
  park, some are near Korakukan, and a few sit on the last stretch of trail and the railings.
- It fits the game: three snacks are hidden in it like every level, it has its own entry on the level menu,
  and the existing VR mode works there.

## Non-goals

- Anything east of the monkey pool: the river gorge past the pool and the big erosion-control dam.
- The Shibu Onsen town, the National Route 292 town area and the bus stop. The level starts at the trailhead.
- Building interiors, except the park building's walk-through passage (ticket window, lockers, exit).
  Korakukan, the teahouse and the sheds are closed buildings.
- Seasons other than winter.

## Anti-goals (it fails if...)

- It looks like a generic snowy valley with an inn. The real landmarks have to be recognisable: the arch sign over
  the 55 steps, the varnished-wood park building with its porch, the brown steel stair-bridge over the check dam,
  the stone-rimmed oval pool with its viewing rail, and the dark wooden inn on its high stone wall with the geyser in
  front.
- Things are placed by eye when the survey says otherwise (the old level has the river banks swapped: in reality
  the trail and the park are on the south side and the inn is on the north).
- The walk is padded with invented buildings, bridges or set pieces that aren't in the data.

## Constraints

- Unreal Engine 5.8. As with every level, it is built by Unreal Editor Python scripts (`Scripts/build_*.py`) that the
  user runs in their editor. The scripts can't be run or checked from the cloud session.
- It has to stay playable on a desktop PC and work in the existing Quest VR mode, which turns the heavy effects off.
- Data licences: OpenStreetMap is ODbL and needs attribution. The GSI elevation and aerial tiles need attribution to
  the Geospatial Information Authority of Japan. The blog and park photos are copyrighted: they are used only as
  references for modelling, never copied into the game or the repo (the docs link to them).

## Approaches

1. **Survey-driven (chosen).** The terrain is resampled from the GSI 5 m elevation model into a height grid that is
   committed with the scripts. Every structure is placed from the OSM footprints and paths, and built procedurally
   with Geometry Script to match the photos. This is the only option that delivers the 1:1 accuracy asked for. It
   needs more data preparation, and that preparation happens in the cloud session.
2. **Hand-shaped like the first Jigokudani.** The terrain is sculpted from functions and things are placed by eye
   from photos. It's faster, but that is exactly how the old level ended up with swapped banks and invented
   distances, so it goes against the intent.
3. **Photogrammetry / 3D map tiles.** Google or Cesium 3D tiles could be streamed in. This was rejected: the tiles
   can't be shipped in a game, they would need network access and licences, the forest canopy hides the trail in
   them, and they look poor up close.

The user handed the how to Claude, and approach 1 is Claude's call.

## Coordinates (for every script)

- Local metres, with the origin at lat 36.7325° N, lon 138.4620° E (beside the park building).
  **x = east, y = north.**
- In Unreal: `X = x·100`, `Y = −y·100` (so the top-down editor view matches the map, not a mirror of it),
  `Z = (elevation − 800 m)·100`.
- Playable box: x −1650 … +230 m, y −430 … +280 m. The valley walls carry on beyond it as lower-detail scenery out
  to about ±300 m.

## The layout: survey numbers

The survey positions use the coordinates above. Sizes are footprint length × width, and the rotation (yaw) is in
degrees from east. Ground heights are from the elevation model.

### Path network (OSM, measured)

| Piece | From → to (x, y) | Length | Height | Notes |
|---|---|---|---|---|
| Trailhead ramp-steps | (−1467, −176) → (−1429, −200) | 46 m | 811 → 815 | concrete ramp with a central step strip |
| Yumichi trail | (−1429, −200) → (−73, −17) | ≈1,575 m | 815 → 835 | compacted dirt; follows the contour; its route is OSM ways 164552413, 775670203, 164409620, 775670202 |
| The 55 steps | (−73, −17) → (−68, −39) | 23 m | 835 → 847 | concrete, handrails, 55 steps |
| Ramp to park building | (−119, −18) → (−7, 9) | 141 m | 834 → 855 | concrete, switchback climb that the steps join |
| Park building → pool | (12, 18) → (88, 57) | ≈90 m | 855 → 849 | concrete, wooden fence (the "120 m to the hot spring" walk) |
| Pool bridge, west span | (92, 58) → (102, 56) | 10 m | ≈849 | |
| Pool bridge, stair span down to riverbed | (107, 57) → (83, 66) | 26 m | 848 → 844 | stairs |
| Pool bridge, span to pool | (102, 56) → (121, 71) | 25 m | ≈850 | |
| Steps at pool | (125, 69) → (126, 67) | 2 m | | 6 steps |
| West wooden footbridge | (−128, 2) → (−115, 15) | 18 m | 830 → 832 | trail to Korakukan's west side |
| Main footbridge | (−53, 22) → (−36, 7) | 22 m | 835 → 837 | Korakukan to the geyser bank; 9 m of steps down from the inn at its north end |
| Tiny canal footbridge | (−118, −15) → (−119, −18) | 3 m | | wood, over the water channel |
| North-bank path | Korakukan → Shibu-side car park | ≈430 m | | the inn's own access; part of the scenery, not the walk |

The water channel runs beside the end of the trail, from (−393, 29) to (−108, −23), with three small weirs.

### Buildings (OSM footprints; 29 in the level)

| Group | Count | Centre (x, y) | Size | Yaw | Ground |
|---|---|---|---|---|---|
| Trailhead: info & gift shop (black) | 1 | (−1531, −222) | 23.9 × 10.4 | 33 | 804 |
| Trailhead: roof beside it | 1 | (−1520, −209) | 7.6 × 4.3 | 33 | 804 |
| Trailhead: rental booth (black) | 1 | (−1470, −171) | 3.5 × 2.9 | 85 | 811 |
| Trailhead: tiny booth | 1 | (−1466, −172) | 2.2 × 1.9 | 175 | 811 |
| Trailhead car park huts | 2 | (−1611, −281), (−1612, −289) | 3.6 × 3.0, 6.6 × 6.0 | 36, 124 | 794 |
| Trail shelter (roof on posts, benches) | 1 | (−632, −23) | 4.2 × 3.5 | 10 | 829 |
| Closed teahouse | 1 | (−177, 20) | 19.8 × 13.5 | 14 | 834 |
| Shed by teahouse | 1 | (−165, 43) | 6.0 × 5.8 | 28 | 826 |
| Korakukan sheds, west bank | 6 | (−120, 26), (−125, 34), (−123, 40), (−128, 45), (−125, 62), (−130, 67) | 10.9 × 6.8 down to 3.7 × 2.8 | 116–142 | 831–837 |
| **Korakukan main buildings** | 8 | (−86, 29) 18.5 × 18.4; (−70, 20) 15.8 × 14.1; (−70, 41) 15.6 × 10.0; (−51, 28) 9.8 × 5.9; (−55, 44) 9.4 × 5.6; (−59, 30) 6.9 × 6.1; (−100, 36) 4.9 × 4.7; (−61, 42) 2.7 × 1.7 | | 0–90 | 837–849 |
| **Park building** | 1 | (3.6, 13.8) | 15.9 × 15.1 | 12 | 855 |
| Park hut ("Requests for visitors") | 1 | (−8, −1) | 6.2 × 4.4 | 35 | 858 |
| Shibu-side car park buildings (scenery) | 4 | (−500, 156) … (−512, 160) | 7.8 × 7.5 and smaller | 13–90 | 804 |

The 6 west sheds plus the 8 main buildings are the "8 + 6" seen from above. The level builds exactly these.

### Points

| Thing | (x, y) | Height | Source |
|---|---|---|---|
| Player start | (−1467, −176), facing up the ramp-steps | 811 | OSM |
| Geyser vent (渋の地獄谷噴泉) | (−30, 15) by OSM, (−18, 11) by Wikipedia; use the aerial | ≈840 | OSM, Wikipedia |
| Geyser memorial stone and board | (−20, 7) | | OSM |
| Wayside shrines | (−58, 19), (−156, 19) | | OSM |
| Monkey pool (the water) | centre (133, 59), about 11 × 6 m oval, long axis at 156° | ≈851 | OSM, Wikipedia (4 × 10 m) |
| Check dams / weirs in the river | (32, 84) and under the pool bridge (103, 66) | | OSM, photos |
| River | follow the lowest line of the elevation model through the valley, checked against the aerial photo (the OSM river line is a rough 2006 tracing) | 797 at x = −526 → 855 at x = 170 | DEM |

## Build sheet: what each thing looks like

The facts come from the reference photos. Numbers marked ≈ are Claude's estimates from photos.

**Trailhead.**
- **Entrance banner:** a long white banner on two posts over the path start. It reads "地獄谷野猿公苑入口 JIGOKUDANI
  YAEN-KOEN ENTRANCE / 1.6km (約25分) / 地獄谷温泉後楽館入口", with monkey photos at both ends.
- **Ramp-steps:** a concrete ramp about 2.5 m wide with a strip of low wide steps up its middle. A galvanised steel
  pipe handrail runs on one side, with yellow clamp joints.
- **Buildings:** a small black rental booth with a window counter. The big black "SNOW MONKEY RESORTS INFO & GIFT
  SHOP" building stands beside the road.
- **Small things:** a live-camera monitor on a post, a "Wildlife Protection Zone / no food" board, and a winter-gear
  rental board.

**Yumichi trail.**
- **Surface:** packed dirt ≈2.5–3 m wide, narrowing to ≈1.5–2 m in places. In winter it's trodden snow and ice,
  darker where people walk.
- **Edges:** a low concrete curb on the uphill side in places. Short wooden posts with a low rail line the downhill
  edge in places, over a steep drop.
- **Trees:** tall straight Japanese cedar plantation (≈25–30 m), mixed with maples and bare deciduous trees. Snow
  sits on the boughs.
- **Interpretive boards:** five lettered boards, A to E, on two posts. They show distances: A 1.3 km to the park /
  0.3 km from the entrance; B 1.0 / 0.6; C 0.9 / 0.7; D 0.7 / 0.9; E "Almost there" / 1.3. Each sits at its
  distance along the trail.
- **Signposts:** brown wooden arrow signposts, for example "地獄谷温泉・噴泉・野猿公苑 0.8km".
- **Shelter:** a small roofed shelter with benches at (−632, −23). It holds the big "A day in the life of a snow
  monkey" board.
- **Near the end:** the "Plenty of maple-type trees!" board and the "ALMOST THERE / 1.3 km" signpost at (−445, 45).

**Arrival opposite Korakukan.**
- **Water channel:** the trail runs beside the channel, which has small weirs.
- **Teahouse:** the closed teahouse is a white-walled gabled building with a green metal roof and a signboard. Next
  to it is a dark wooden hut on stilts by the channel's waterfall.
- **Shrine:** a small wayside shrine.
- **West footbridge:** wooden, ≈1.5 m wide, with brown timber railings and a concrete pier.

**The 55 steps.**
- **Arch sign:** a wooden arch on two dark posts, carrying the varnished signboard "地獄谷野猿公苑 Snow Monkey Park"
  with carved monkeys.
- **Posts:** a separate dark post reads "野猿公苑入口 MONKEY PARK". A fee board stands on a stand.
- **Steps:** concrete, ≈2 m wide, with steel pipe handrails. The concrete ramp then climbs along a rock cliff, with
  a dark-brown steel pipe handrail on the valley side.

**Park building.**
- **Building:** one storey, with walls of warm, varnished orange-brown cedar boards and a low dark-grey metal roof.
  Its widest side faces the river.
- **Entrance:** a gabled timber porch with exposed rafters carries the "地獄谷野猿公苑 Snow Monkey Park" signboard.
  Six or seven concrete steps go up under it, past an "IN ↑ ↓ OUT" board.
- **Inside (walk-through):** the ticket window, a corridor of green and lilac coin lockers, a small shop counter and
  toilets. The exit opens onto a covered deck on the river side.
- **Hut:** the small hut next door has the same orange varnished boards and a curved metal roof. It sits on a
  dry-stone base, with the "Requests for visitors" board on its side.
- **Around it:** concrete utility poles with overhead wires.

**Path to the pool and the bridge.**
- **Path:** concrete, ≈2 m wide. On the river side runs a brown wooden fence of posts and two rails. On the uphill
  side are boulders and cedars.
- **Bridge:** a steel frame painted dark rust-brown, with a wooden plank deck and steel pipe railings (three rails).
  One span is a staircase down to the riverbed.
- **Check dam:** the bridge stands over a concrete check dam with a curtain of water falling over it.
- **Slopes:** red-painted posts with wire fencing mark the monkey area on the slopes.

**Monkey pool.**
- **Pool:** an oval of ≈10 × 6 m, with the water ≈0.6–0.8 m deep and milky-grey. Its rim is large angular
  grey-brown stone blocks, flat-topped, where the monkeys sit.
- **Viewing area:** a flat gravel and concrete viewing area on the river side, with a dark-brown steel pipe railing
  (three rails) that stays clear of the pool edge.
- **Live camera:** a rust-brown box on a post.
- **Behind the pool:** a rock wall and dry-stone terracing. A little hot-water cascade falls in, and black hoses run
  over the rocks.
- **Next to it:** the river runs right beside the pool, in a boulder bed.

**Korakukan inn.**
- **Buildings:** dark weathered timber, two to three storeys, with rows of wooden-framed glass windows and low
  grey sheet-metal gable roofs. The tall east wing has stacked roofs and stands three storeys.
- **Stone wall:** the whole inn stands on a high mortared stone retaining wall, ≈6–8 m above the river.
- **Stair-bridge:** a steep grey wooden stair-bridge comes down from the inn to the river.
- **Outdoor bath:** a long, narrow tub at river level, with tan mineral-crusted edges and a small wooden changing
  hut against the stone wall. It sits below the inn's east end, just downstream of the main bridge. The exact spot
  is the builder's call.
- **Main footbridge:** brown timber railings on a steel and concrete structure.
- **Small things:** utility poles, plus air-conditioner boxes on the walls.

**Geyser.**
- **The jet:** a continuous jet, not a timed one. It is about 4–6 m high, with a big steam plume drifting
  downstream.
- **Basin:** the vent is a hole a few centimetres across in a rectangular low concrete and steel-frame basin on the
  south bank of the riverbed.
- **Winter ice:** a large ice dome with icicles builds up around it.
- **Viewing:** a few wooden posts mark the viewing edge, with the memorial stone and the board nearby.

**River and riverbed.**
- **River:** a ≈5–10 m channel, clear green-grey water running over boulders, inside a ≈20–40 m bed of pale gravel.
- **Mineral stains:** white and orange staining near the springs.
- **Banks:** concrete and masonry channel walls along Korakukan.
- **Steam:** rises off the water near the springs.
- **Monkey cable:** a braided cable crosses the river, which the monkeys use.

**Monkeys.**
- **Troop:** about 160 in the real troop, with 50–60 bathing on a winter day.
- **In the level:** reuse the existing monkey blueprint at a similar count to the old level (≈80–90). Spread them
  in the proportions above.

## What's left to the builder (Claude's calls unless the user says otherwise)

- **Terrain:** tiled Geometry Script meshes made from the committed height grid. Detail is finer near the paths
  (≈1–2 m) and coarser on the far slopes (≈4–8 m).
- **Trees:** placed as instanced meshes from a density map. The aerial photo's canopy and the survey slope decide
  where they go, and the paths stay clear.
- **Data prep:** the height grid and the layout table are generated in the cloud session from the cached
  survey data and committed as plain data files next to the scripts.
- **Edges of the level:** steep slopes and invisible walls keep the player inside the playable box.
- **Lighting and mood:** overcast winter light and fog, using the existing VHS post settings.
- **Snacks:** where the three snacks go.
- **Menu:** the menu entry and its photo.
- **Names:** the map is `L_JigokudaniReal`, and new assets go under the `JigokuReal` folders.

## Sources

- Elevation (5 m and 10 m DEM) and aerial photo tiles: Geospatial Information Authority of Japan (GSI), https://maps.gsi.go.jp
- Footprints, paths, steps, bridges: © OpenStreetMap contributors, ODbL
- Park official site and illustrated map: https://jigokudani-yaenkoen.co.jp/
- Visitor photo references (not redistributed):
  - https://4travel.jp/travelogue/11330241 (winter walk, every sign and bridge)
  - https://4travel.jp/travelogue/11467736 (Korakukan and its bath)
  - https://otona-joshi.net/travel/nagano-snowmonkey-zenkoji/15665/ (trailhead, steps, park building, pool)
  - https://whereandwander.com/japanese-snow-monkeys-a-complete-guide-to-visiting-jigokudani-monkey-park/
  - https://asocialnomad.com/japan/jigokudani-snow-monkey-park-nagano/
  - https://www.helenabradbury.com/blog-1/how-and-where-to-see-the-japanese-snow-monkeys
- Wikipedia: Jigokudani Monkey Park (en), 地獄谷温泉 (長野県), 渋の地獄谷噴泉 (ja)
