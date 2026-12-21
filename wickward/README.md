# Wickward

A 3D voxel sandbox about relighting five cold signal fires across one great land, or a chain of drifting islands if you prefer. Everything in it (world, creatures, look, sounds, music) is original and made in code.

## Play

Open `index.html` in a desktop browser. It needs an internet connection the first time, for Three.js and the font. Phones get on-screen controls.

| Key | Does |
|---|---|
| W A S D, Shift | move, run |
| Space | jump; hold while falling to glide |
| Left click | dig, attack |
| Right click | place, use, eat, ride |
| E, M, P | pack and crafting, map, pause |
| C, Q | crouch (or dismount), drop |
| F or double Space | fly (builder mode) |

Worlds save automatically in the browser, one at a time.

## Files

- `js/world.js`: blocks, items, recipes, island generation, light
- `js/mesh.js`: chunk meshes, shaders, sky
- `js/entities.js`: physics, creatures, shots, drops, particles
- `js/game.js`: player, tools, survival, goals, saving, main loop
- `js/audio.js`: synthesised sound and music
- `js/ui.js`: icons, HUD, pack, map, menus
