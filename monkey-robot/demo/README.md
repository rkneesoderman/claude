# Push the monkey

The learned walk in a web page, running the real physics. Drive him with the arrow keys, make him do tricks, put down a box, stairs or a playground for him to climb, tap any spot and he finds his way there, and shove him: he catches himself.

- `index.html` the page, `brain.js` the physics and learned moves, `path.js` finding the way
- `monke.js` puts the Deep Monke model (`monke.glb`, a copy from `deep-monke/unreal`) on the robot
- `monkey.json` his body and what he learned, written by `../sim/export_demo.py`
- `mujoco.js`, `mujoco.wasm` the MuJoCo 4.2.0 physics engine from Google DeepMind (Apache 2.0), unchanged

To run it here, type `python -m http.server` in this folder and open http://localhost:8000
