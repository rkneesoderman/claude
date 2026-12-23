# Knuckle Lounge

A small browser game: you are **Fig**, an original purple monke, in one room. It is its own game, but it runs on the arm movement and ray-traced lighting setup from [Gorillooms 3](https://github.com/rkneesoderman/claude/tree/gorillooms-3/gorillooms-3).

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
| Lights | A or X, or hit the orange button | L, or click the orange button | Lights button |

V changes the camera, R restarts.

## Files

- `js/locomotion.js`: arm physics, from Gorillooms 3 (a port of Another Axiom's MIT-licensed GorillaLocomotion)
- `js/lighting.js`: the lighting bake, from Gorillooms 3
- `js/room.js`: the room's boxes, textures and three lighting moods. Start here to change the room or the lights
- `js/monke.js`: Fig's model and arm movement
- `js/main.js`: input, camera and the game loop
