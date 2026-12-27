# Push the monkey

The learned walk in a web page, running the real physics. Drive him with the arrow keys, make him do tricks, put down a box, stairs or a playground for him to climb, tap any spot and he finds his way there, and shove him: he catches himself. He also picks up a crate and fetches a ball.

**In VR** (press Enter VR in the headset's browser; if VR can't start, it says why) he is about 15 cm tall and the floor he walks on comes up to you, like a low table. Left hand, an RC controller: stick drives, X hops, Y does a trick, trigger calls him over, grip and stick up or down make you taller or smaller. Right hand, a real, solid hand that turns the way yours does: hold it palm up near the floor and he walks onto it. He has to balance there, and if you tip your hand too far he falls off. Close either hand (grip) around him to grab him, let go above your palm to put him on it, or swing and let go to throw. Stroke him gently with either hand and he closes his eyes; a fast swat pushes him over. Trigger sends him where you point. A fetches the ball, B gives a new ball, stick moves you. Put the controllers down and your own tracked hands work the same way, pinching instead of the trigger. It works on a real headset; this version was tested with a simulated Quest 3.

- `index.html` the page, `brain.js` the physics and learned moves, `path.js` finding the way, `vr.js` the VR mode, `ball.png` the ball's face
- `monke.js` puts the Deep Monke model (`monke.glb`, a copy from `deep-monke/unreal`) on the robot
- `monkey.json` his body and what he learned, written by `../sim/export_demo.py`
- `mujoco.js`, `mujoco.wasm` the MuJoCo 4.2.0 physics engine from Google DeepMind (Apache 2.0), unchanged

To run it here, type `python -m http.server` in this folder and open http://localhost:8000
