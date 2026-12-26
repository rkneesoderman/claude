# Push the monkey

The learned walk in a web page, running the real physics. Drive him with the arrow keys, make him do tricks, put down a box, stairs or a playground for him to climb, tap any spot and he finds his way there, and shove him: he catches himself. He also picks up a crate and fetches a ball.

**In VR** (press Enter VR in the headset's browser; if VR can't start, it says why) he is about 15 cm tall. Left hand, an RC controller: stick drives, X hops, Y does a trick, trigger calls him over. Right hand, a pointer: trigger sends him where you point, grip picks him or the ball up, A fetches the ball, B gives a new ball, stick moves you. Tested with a simulated Quest 3 only, not a real headset.

- `index.html` the page, `brain.js` the physics and learned moves, `path.js` finding the way, `vr.js` the VR mode, `ball.png` the ball's face
- `monke.js` puts the Deep Monke model (`monke.glb`, a copy from `deep-monke/unreal`) on the robot
- `monkey.json` his body and what he learned, written by `../sim/export_demo.py`
- `mujoco.js`, `mujoco.wasm` the MuJoCo 4.2.0 physics engine from Google DeepMind (Apache 2.0), unchanged

To run it here, type `python -m http.server` in this folder and open http://localhost:8000
