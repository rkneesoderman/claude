# Simulated monkey and grip test: plan

**Goal:** a simulated arms-only monkey that learns to walk on its hands, tested with and without grip pads.

**How:** MuJoCo physics on an ordinary processor. The walk is a repeating arm pattern plus tilt corrections, about 25 numbers in all, tuned by CMA-ES (try many, keep the best, repeat). It is small enough to learn without a graphics card. Full neural-network training comes later.

**Spec:** [DESIGN.md](DESIGN.md)

**Fixed values:** 600 g; 8 motors; HD-1910 torque and speed limits; 50 decisions a second; friction 1.0 with pads, 0.3 without; base friction 0.25.

**Watch for:** motors stronger than real ones; the "walk" being a belly slide; falling after the test window; a walk that only works at one exact friction; one arm doing everything.

- [x] **1. Model** `sim/monkey.py`: `make_model(grip: float) -> MjModel`, `motor_torque(target, q, qd)`. Tests: mass is 600 g, 8 motors, torque never passes the data-sheet curve, it rests upright, it can push its base off the floor and hold for 2 s.
- [x] **2. Walk** `sim/walk.py`: `rollout(params, grip, seconds, seed) -> dict` with distance, fell, base-off-floor share, hand share, torque. Tests: same seed gives the same result, standing still scores no distance.
- [x] **3. Learn** `sim/learn.py`: learns one walk per surface, saves to `sim/walks/`.
- [x] **4. Grip test** `sim/grip_test.py`: both walks on both surfaces, 20 s, 20 random starts each, plus a friction sweep. Writes `RESULTS.md` and a video.

All done, and later changed: he now has 10 motors, weighs 642 g and gets up by himself. There is a browser demo instead of a video. See [RESULTS.md](RESULTS.md).
