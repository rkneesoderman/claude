# Deep Monke

An unofficial fan game inspired by GILLA and Gorilla Tag, for the browser and VR headsets, made as a claude.ai artifact. Not connected to, or approved by, Play Gilla or Another Axiom.

One cave, mostly winding tunnels with loops and dead ends between a few chambers: break gems with a pickaxe, pick up the pieces, put them in the backpack on your back, sell them at the mine cart, and keep out of the Grinner's way. Rubies and diamonds are in a pit below three ledges with log ladders. The Grinner walks a fixed loop down there, can't climb out, and runs for a few seconds if you are right in front of it.

- `index.html` page, loading screen, menu and on-screen display
- `game.js` input, pickaxe swings, gem pieces and bag, camp shop, monster, sound
- `cave.js` the cave's shape, stalactites, props, gems, walk map, and what gets lit
- `bake.js` the ray tracer: runs once on the graphics chip while loading, then its result is stored on the mesh
- `rock.js` PBR materials, including the rock shader that never shows a repeat
- `gear.js` pickaxes, backpacks, flashlight, gem pieces
- `models.js` the monkey, its hats and the Grinner, all sculpted in code
- `unreal/` the monkey with bones and textures, ready for Unreal, Unity or Blender
- `locomotion.js` the arm movement engine from Gorillooms 3 (a port of Another Axiom's MIT licensed GorillaLocomotion)
- `tex/` photo scans from Poly Haven (CC0): rock_08, dark_rock_02, rocky_trail, rough_wood, rust_coarse_01, brown_leather, hessian_230. In the `n` files red and green are the normal and blue is the roughness; `rockh.jpg` holds the three rock heights.

Headsets and phones get a lighter version (smaller scans, no live shadows). Add `#low` to the address to see it on a computer.

There is no build step. Serve the folder with any static server and open `index.html`. Three.js loads from a CDN. Play needs WebGL 2, and VR needs a WebXR browser over HTTPS.

## Where things come from

The monkey, hats, monster, tools and cave are built by the code in this folder. No model, texture, sound or logo files from Gilla or Gorilla Tag are used. The rock, wood, metal and cloth photos are CC0 from Poly Haven, and the arm movement is a port of Another Axiom's MIT licensed GorillaLocomotion.
