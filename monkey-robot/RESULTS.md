# What the simulation found

26 December 2026, third version: upright, faster, bigger arm swings, and he gets up by himself. Simulation only, nothing has been tested on real parts. Raw numbers are in [RESULTS.json](RESULTS.json).

## The walk

Straight ahead at full speed.

| | Second version | Now |
|---|---|---|
| Speed | 8 to 10 cm/s | 31 to 41 cm/s |
| How far each hand swings | about 2 cm | 7 to 8 cm |
| Body ahead of his hands | about 3 cm | about 1 cm |
| Leaning forward | about 1 degree | about 2 |

What fixed it: the battery and board moved forward, so his hands can be under him. The learning now gives marks for speed and arm swing, and takes them away for leaning. In sharp turns he shortens his steps and pivots.

**The price:** he rocks more than the second version, about 3 to 4 degrees to each side instead of 1, and is easier to tip while walking.

## Getting up

Knocked over 200 times on slippery to grippy floors. 3 times he landed sitting up. He got up from all the other 197.

| Landed on | Falls | Got up | First go | Time |
|---|---|---|---|---|
| Front | 58 | 58 | 58 | 4.5 s |
| Back | 107 | 107 | 107 | 4.1 s |
| Side | 32 | 32 | 26 | 6.1 s |

He feels which side he is lying on and plays the move he learned for it. It swings him into a sit, then he puts his palms down and pushes up. From his side he rolls over first.

## Grip test

40 tries each, to spots 50 to 100 cm away and up to 150 degrees to either side, with 14 seconds to get there and stop.

| Floor and hands | Friction | Got there | Time | Fell |
|---|---|---|---|---|
| Almost like ice | 0.1 | 0% | | 20% |
| Slippery | 0.2 | 10% | 3.7 s | 30% |
| **Bare plastic** | 0.3 | 95% | 4.0 s | 5% |
| In between | 0.6 | 100% | 4.8 s | 0% |
| **Grip pads** | 1.0 | 100% | 5.9 s | 3% |
| Very grippy | 1.3 | 100% | 7.0 s | 8% |

With 200 tries each, bare plastic got there 199 times and pads 200, falling 1 and 3 times. Friction values are typical ones, not measured.

**Pads now look like the safer choice.** Bare plastic is quicker, but it is close to the edge: on a floor only a little more slippery he can't cope.

## Shoves

Shoved once a second from random directions for 5 seconds while standing: he never fell at 0.2 m/s, fell in 18% of tries at 0.3, 50% at 0.4 and 82% at 0.5.

## Not solved yet

- **Slippery floors**, see the grip test.
- **Knowing where to go.** The simulation tells him where the spot is. A real one needs steering or a camera.
- **Softer landings.** The real one will fall too, and the simulation doesn't check if printed parts survive.
