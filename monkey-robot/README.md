# Monkey robot

A small 3D-printed robot monkey with no legs. It walks on its hands, like Gorillooms 3, Gilla and Gorilla Tag. It learns to move in simulation first, then does it for real.

Status: the simulated monkey works. Nothing is bought or printed yet. The idea is in [DESIGN.md](DESIGN.md), what the simulation found is in [RESULTS.md](RESULTS.md).

## Try it in a browser

The [demo](demo/) lets you shove him and make him walk. After learning again, run `python export_demo.py` in `sim` to update it.

## Run it on your computer

You need [Python](https://www.python.org/downloads/) 3.10 or newer. On Windows, tick "Add Python to PATH" when installing. Any normal computer will do, no graphics card needed.

1. Open a terminal in the `monkey-robot/sim` folder. On Windows: open the folder, click the address bar, type `cmd` and press Enter.
2. Install the simulator (once): `pip install -r requirements.txt`
3. Watch it walk to a yellow spot: `python watch.py`

On a Mac, use `pip3` instead of `pip`, and `mjpython` instead of `python` for `watch.py`.

## Things to try

| Type this | What it does |
|---|---|
| `python watch.py pads hold` | Stage 1: head up in place |
| `python watch.py pads go` | Stage 2: head up while getting to a spot |
| `python watch.py pads go --floor bare` | The walk it learned with grip pads, with the pads taken off |
| `python watch.py bare go` | The walk it learned without pads |
| `python learn.py pads` | Make it learn again (a few minutes, replaces the saved walk) |
| `python learn.py pads 60 1,2,3 --fresh` | Learn from nothing, three attempts, keep the best |
| `python grip_test.py` | Run the whole grip test again |

## Files

- `sim/monkey.py` the body, weights and motors. Change sizes here, then learn again
- `sim/walk.py` one attempt, and what counts as doing well
- `sim/learn.py` the learning
- `sim/grip_test.py` the test with and without grip
- `sim/watch.py` the 3D window
- `sim/walks/` what it has learned
- `sim/tests/` checks: `pip install pytest`, then `python -m pytest tests`
