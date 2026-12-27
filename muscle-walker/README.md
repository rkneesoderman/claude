# Muscle walker

A 3D character with 50 muscles that can only pull, run by one small neural network that learned by practice. It holds its head up, walks to flags, jumps, keeps up with a treadmill that speeds up, and crosses rough ground.

## How to run

Serve this folder with any static server and open `index.html`, for example:

```
python3 -m http.server
```

- **Watch practice** shows six bodies practising by the training rules.
- **All tests** plays the five tests in a row. Or pick one.
- **Practice** slides back to brains saved after less practice. Some learned in a harness, so they fall in the tests, which never use it.
- Drag to look around, scroll or pinch to zoom, tap the body to shove it, tap the ground to move the flag.

## How it works

- **Body:** 23 joints and 71 kg, simulated in MuJoCo. Each muscle pulls on its joints with a fixed leverage; the drawn muscles bulge and glow with the real pull.
- **Brain:** 97 senses in, two layers of 256, 23 joint targets out, 40 times a second. The targets set how long each muscle wants to be, and a muscle that is too long pulls.
- **Practice:** 1,024 bodies at once, trained with PPO. It is scored for doing what it is told, staying upright, and stepping like a rough human stride that it is given to copy. For part of training a harness held it up, fading to nothing.
- The page only plays saved brains. It does not learn while you watch.

## Files

- `sim.js` body and brain, `figure.js` drawing, `main.js` the page and tests
- `check.mjs` runs the tests without drawing: `node check.mjs`
- `train/` training code (Python, needs `mujoco`, `jax`, `numpy`): `ppo.py` trains, `export.py` writes `data/`
- `lib/` MuJoCo 4.2.0 (Apache 2.0, lightly changed by `patch.py`) and three.js (MIT)
