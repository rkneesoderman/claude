# Knuckle Lounge

A browser game: you are **Fig**, an original silverback gorilla with an orange neckerchief, with four places to climb around. It is its own game, but it runs on the arm movement and ray-traced lighting setup from [Gorillooms 3](https://github.com/rkneesoderman/claude/tree/gorillooms-3/gorillooms-3).

## Places

- **Lounge**: a mirror, tall windows, a loft and soft blocks
- **Trail**: open hills with a creek and bridge, a tree house, and a lookout at the end
- **School**: lockers, a classroom, a library, a canteen and a gym
- **Back rooms**: a hushed green-papered office maze

Walk into a painted door to travel, or pick a place from the menu.

## Play

Serve the folder and open it (it loads three.js from the internet, and VR needs https):

```bash
npx http-server knuckle-lounge
```

| | VR | Computer | Phone |
|---|---|---|---|
| Move | Push off things with your hands | WASD, Shift to run | Drag on the left side |
| Look | Your head, right stick turns | Mouse | Drag on the right side |
| Jump | Push down hard | Space, again against a wall to kick off it | Jump button |
| Lights | A or X, or hit an orange button | L, or click an orange button | Lights button |

V changes the camera, R restarts, 1 to 4 change place.

## Files

- `js/lounge.js`, `js/trail.js`, `js/school.js`, `js/backrooms.js`: the places. Start here to change one
- `js/kit.js`: walls, textures, signs and doors shared by the places
- `js/monke.js`: Fig's model and arm movement
- `js/locomotion.js`: arm physics, from Gorillooms 3 (a port of Another Axiom's MIT-licensed GorillaLocomotion), plus terrain and rocks
- `js/lighting.js`: the lighting bake, from Gorillooms 3
- `js/main.js`: input, camera, travel and the game loop
