# Monkey robot

A small 3D-printed robot monkey with no legs. It walks on its hands, like Gorillooms 3, Gilla and Gorilla Tag. It learns to move in simulation first, then does it for real.

Status: the simulated monkey works. Nothing is bought or printed yet. The idea is in [DESIGN.md](DESIGN.md), what the simulation found is in [RESULTS.md](RESULTS.md).

## Try it in a browser

The [demo](demo/) lets you drive him, shove him and make him do tricks. After learning again, run `python export_demo.py` in `sim` to update it.

## Run it on your computer

You need [Python](https://www.python.org/downloads/) 3.10 or newer. On Windows, tick "Add Python to PATH" when installing. Any normal computer will do, no graphics card needed.

1. Open a terminal in the `monkey-robot/sim` folder. On Windows: open the folder, click the address bar, type `cmd` and press Enter.
2. Install the simulator (once): `pip install -r requirements.txt`
3. Watch it walk to a yellow spot: `python watch.py`

On a Mac, use `pip3` instead of `pip`, and `mjpython` instead of `python` for `watch.py`.

## Things to try

| Type this | What it does |
|---|---|
| `python watch.py hold` | Stage 1: head up in place |
| `python watch.py hold --shove 0.3` | The same, while being shoved once a second |
| `python watch.py go` | Stage 2: walk to a spot and stop there |
| `python watch.py go --hands pads` | The same with grip pads |
| `python watch.py getup` | Knocked over, then gets back up |
| `python learn.py --more` | Keep learning from the saved walk (a few minutes, replaces it) |
| `python tricks.py` | Test the tricks: hop, leap, wave and dance |
| `python tricks.py hop 30` | Practise the hop for 30 more rounds |
| `python bound.py` | Test bounding up and down boxes and stairs. Add a number of seconds to practise more |
| `python catch.py bare` | Shove him and see if he stays up. `pads` for grip pads. Add a number of seconds to practise more |
| `python ramp.py` | Test walking up and down ramps. Add a number of seconds to practise more |
| `python pull.py` | Test flipping up onto tall boxes. Add a number of seconds to practise more |
| `python lift.py` | Test picking up the crate. Add a number of seconds to practise more |
| `python handle.py throw` | Test throwing the crate. Add a number of seconds to practise more |
| `python land.py bare` | Test landing when he is thrown (needs [Node](https://nodejs.org)). `pads` for grip pads. Add a number of seconds to practise more |
| `python ride.py` | Test balancing on a moving, tilting hand (needs Node). Add a number of seconds to practise more |
| `python getup.py 20` | Practise getting up for 20 more rounds, then test it on 200 falls |
| `python grip_test.py` | Run the whole grip and shove test again |

Learning from nothing (`python learn.py`) often gets stuck at stage 2, so use `--more`.

## Files

- `sim/monkey.py` the body, weights and motors. Change sizes here, then learn again
- `sim/walk.py` how he moves, and what counts as doing well
- `sim/learn.py` the learning
- `sim/getup.py` getting up after a fall
- `sim/tricks.py` hop, leap, wave and dance
- `sim/bound.py` bounding up and down boxes and stairs
- `sim/catch.py` catching himself when shoved
- `sim/ramp.py` walking on ramps
- `sim/pull.py` flipping up onto tall boxes
- `sim/lift.py`, `sim/handle.py` picking up and throwing the crate
- `sim/land.py`, `sim/land_try.mjs` landing when thrown
- `sim/ride.py`, `sim/ride_try.mjs` balancing on your hand
- `demo/vr.js`, `demo/hand.js` the VR mode and your hands in it
- `demo/path.js` finding his way to a spot
- `sim/walk.json`, `sim/getup.json`, `sim/tricks.json`, `sim/bound.json`, `sim/catch.json`, `sim/ramp.json`, `sim/pull.json`, `sim/pull_pads.json`, `sim/lift.json`, `sim/handle.json`, `sim/land.json`, `sim/ride.json` what he has learned
- `sim/grip_test.py` the test on slippery and grippy floors
- `sim/watch.py` the 3D window, which shows plain shapes. The browser demo shows the furry model
- `sim/tests/` checks: `pip install pytest`, then `python -m pytest tests`
