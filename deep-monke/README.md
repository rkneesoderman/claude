# Deep Monke

An unofficial Gorilla Tag style fan game for the browser and VR headsets, published as a claude.ai artifact. Not connected to Another Axiom.

- `index.html` page, menu and on-screen display
- `game.js` input, rules, monster, tag, hat shop, sound
- `levels.js` the base, Backrooms, Pools, School and Deep Mines, plus baked lighting
- `models.js` the monkey, its hats and the Grinner, all sculpted in code
- `locomotion.js` the arm movement engine from Gorillooms 3 (a port of Another Axiom's MIT licensed GorillaLocomotion)

There is no build step. Serve the folder with any static server and open `index.html`. Three.js loads from a CDN. Play needs WebGL, and VR needs a WebXR browser over HTTPS.
