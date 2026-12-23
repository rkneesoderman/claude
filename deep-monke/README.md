# Deep Monke

An unofficial fan game inspired by GILLA and Gorilla Tag, for the browser and VR headsets, published as a claude.ai artifact. Not connected to Play Gilla or Another Axiom.

- `index.html` page, menu and on-screen display
- `game.js` input, loot and bolts, shop, monster, the modes, levels and quests, sound
- `levels.js` the lobby, base, Backrooms, caves, Don't Splash hall, Pools and school, plus baked lighting
- `models.js` the monkey, its hats and the Grinner, all sculpted in code
- `locomotion.js` the arm movement engine from Gorillooms 3 (a port of Another Axiom's MIT licensed GorillaLocomotion)

There is no build step. Serve the folder with any static server and open `index.html`. Three.js loads from a CDN. Play needs WebGL, and VR needs a WebXR browser over HTTPS.
