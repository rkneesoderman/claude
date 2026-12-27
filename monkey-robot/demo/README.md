# Push the monkey

The learned walk in a web page, running the real physics. Drive him with the arrow keys, make him do tricks, put down a box, stairs or a playground for him to climb, tap any spot and he finds his way there, and shove him: he catches himself. He also picks up a crate and fetches a ball.

**In VR** (press Enter VR in the headset's browser; if VR can't start, it says why) he is about 15 cm tall and the floor he walks on comes up to you, like a low table. Left hand, an RC controller: stick drives, X hops, Y does a trick, trigger calls him over, grip and stick up or down make you taller or smaller. Right hand, a solid palm: hold it on the floor near him and he walks onto it, or press grip near him. He keeps standing on it when you move it. Trigger opens your hand and he drops. Hold grip, swing and let go to throw him. When he is not on it: trigger sends him where you point, grip picks up the ball. A fetches the ball, B gives a new ball, stick moves you. It works on a real headset; this version was tested with a simulated Quest 3.

- `index.html` the page, `brain.js` the physics and learned moves, `path.js` finding the way, `vr.js` the VR mode, `ball.png` the ball's face
- `monke.js` puts the Deep Monke model (`monke.glb`, a copy from `deep-monke/unreal`) on the robot
- `monkey.json` his body and what he learned, written by `../sim/export_demo.py`
- `mujoco.js`, `mujoco.wasm` the MuJoCo 4.2.0 physics engine from Google DeepMind (Apache 2.0), unchanged

To run it here, type `python -m http.server` in this folder and open http://localhost:8000
