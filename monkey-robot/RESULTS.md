# What the simulation found

26 December 2026. Simulation only, nothing has been tested on real parts. Raw numbers are in [RESULTS.json](RESULTS.json).

## Grip test

Friction was 1.0 for soft grip pads and 0.3 for bare plastic. These are typical values, not measured ones. Each row is 40 tries, to spots 60 to 100 cm away and up to 35 degrees to either side, with 20 seconds to get there.

| Learned on | Tested on | Got there | Time | Fell | Hardest-working motor |
|---|---|---|---|---|---|
| Pads | Pads | 98% | 12.8 s | 0% | 119% |
| Pads | Bare | 100% | 11.1 s | 0% | 109% |
| Bare | Pads | 40% | 16.0 s | 35% | 112% |
| Bare | Bare | 100% | 10.3 s | 0% | 87% |
| Both | Pads | 92% | 12.3 s | 8% | 123% |
| Both | Bare | 100% | 8.0 s | 0% | 90% |

The last column is average effort compared with what the motor can keep up all day. Over 100% it would overheat on a long walk.

- **It does not need grip pads.** Bare plastic was as good or better, faster and easier on the motors.
- **Too much grip makes turning hard,** because the hands can't pivot. In the demo, sharp turns with pads made it fall.
- **Very slippery floors (friction 0.1) stop the single-surface walks.** The walk learned on both still got there every time.
- All three held their head up in place 100% of the time.

## Changes to the robot

- **Hands:** small round fists and hands shorter than 11 cm topple. They need to be about 11 cm long with a gentle 22 cm curve.
- **Base:** a rounded one rolls over. It needs a flat seat.

## Not solved yet

- **Getting up.** It starts already up on its hands, and can't rise from sitting or after a fall.
- **Shoves.** It takes sideways shoves up to about 0.5 m/s, but falls forward or backward at about 0.2 m/s.
- **Lifting its hands.** Both hands are down for most of the walk, so it is more of a shuffle than big swinging steps. They also skid.
- **Overheating** with pads, as above.
- **Knowing where to go.** The simulation tells it where the spot is. A real one needs steering or a camera.
