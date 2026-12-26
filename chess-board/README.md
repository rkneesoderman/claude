# 101 chess boards

A chess game with 100 visual styles, plus **Jelly**, where the pieces are wobbly gummies. Play the computer (easy, medium or hard) or a friend on the same screen.

- 10 styles are real 3D boards you can turn, and play in VR: cities, planets, robots, cakes, rubber ducks and more
- 14 use objects as pieces: animals, hats, vehicles, fruit, potions and more
- 76 are flat boards, including playing cards, dominoes and pixel art

Open `index.html` in a browser. Drag or tap pieces to move. On a 3D board, drag an empty spot to turn it. The 3D boards load three.js from the internet; without it they fall back to a flat version.

## VR

Works in a WebXR headset browser, such as the Meta Quest browser. The page has to be on its own https address (GitHub Pages is fine); VR cannot start inside a claude.ai page.

1. Open the page in the headset and press **Enter VR**. You sit at a table with the board in front of you.
2. Reach out and grab a piece with the grip, trigger or a pinch, or point at it from a distance and hold the trigger. A quick press selects a piece and shows its moves.
3. The sign behind the board has new game, undo, level, colour, style, place, swap sides and leave.
4. Thumbstick: left and right walk you round the table, up and down change its height, and pressing it puts you back in your seat.

## Places

The 3D boards stand in one of two rooms, after the levels in The Gorillooms: the **Poolrooms** (Level 37) or the **Backrooms** (Level 0). Pick one next to the board, or on the sign in VR.

The light in both is ray traced beforehand and saved as one texture per room: sky, sun and lamps with soft shadows, and nine bounces off the walls. The headset only draws the result. Ripples, the water's surface and the shadows of the pieces are live.

After changing a room's shape, colours or lamps in `rooms/build.js`, bake it again (a minute or two each):

```bash
npm install --no-save three@0.149.0 && node rooms/bake/bake.js poolrooms && node rooms/bake/bake.js backrooms
```

## Files

- `rules.js`: legal moves, check, mate and draws
- `engine.js`: the computer opponent
- `styles.js`: the styles, one per line. Add a line to add a style
- `pieces.js`: flat piece shapes, finishes and the jelly physics
- `objects.js`: the object piece sets
- `rooms/build.js` builds the two rooms, `rooms/rooms.js` draws them, `rooms/bake/` ray traces their light into `rooms/*-light.js`
- `three-d.js`: the 3D boards and pieces
- `app.js`: board, square textures and controls
- `thumbs/`: gallery pictures of the 3D styles. A new 3D style needs one, named after its id
