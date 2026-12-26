# What the simulation found

26 December 2026, second version: Deep Monke hands, wrists and a smoother walk. Simulation only, nothing has been tested on real parts. Raw numbers are in [RESULTS.json](RESULTS.json).

## Less wobble

Measured on a steady straight walk, on bare plastic and grip pads.

| | First version | Now |
|---|---|---|
| Rocking side to side | 4 to 9 degrees each way | about 1 |
| Rocking forward and back | 2 to 5 | under 0.5 |
| Twisting | 7 to 17 | about 2 |

What fixed it: a wrist motor in each arm, so a flat palm stays planted while the body moves over it, as in the game. The learning now also loses marks for wobbling and jittering. Slower steps made the wobble worse, so he takes 2.5 a second.

## Grip test

One walk for every floor. 40 tries each, to spots 50 to 100 cm away and up to 60 degrees to either side, with 14 seconds to get there and stop.

| Floor and hands | Friction | Got there | Time | Fell |
|---|---|---|---|---|
| Almost like ice | 0.1 | 15% | 12.7 s | 0% |
| Slippery | 0.2 | 100% | 8.5 s | 0% |
| **Bare plastic** | 0.3 | 100% | 7.8 s | 0% |
| In between | 0.6 | 100% | 8.8 s | 0% |
| **Grip pads** | 1.0 | 93% | 9.9 s | 0% |
| Very grippy | 1.3 | 70% | 9.9 s | 0% |

Friction values are typical ones, not measured. **Bare plastic is still the better choice.** With pads he can't pivot, so he circles spots that are to the side or behind him.

The hardest-working motor averages 53 to 60% of what it can keep up, where the first version was at 87 to 123%.

## Shoves

Shoved once a second from random directions, he never fell at 0.2 or 0.3 m/s, fell in 60% of tries at 0.4, and always at 0.5. He is weakest when shoved forward while standing. The first version toppled at about 0.17 forward or backward.

## Not solved yet

- **Getting up.** He starts already up on his hands, and can't rise from sitting or after a fall.
- **Big swings.** His steps are small, about 2 cm each, with both hands down most of the time.
- **Knowing where to go.** The simulation tells him where the spot is. A real one needs steering or a camera.
