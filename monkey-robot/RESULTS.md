# What the simulation found

26 December 2026, seventh version: he goes up and down boxes and stairs from any side. Simulation only, nothing has been tested on real parts. Raw numbers are in [RESULTS.json](RESULTS.json).

## Solid body

In the third version his fingers sank up to 1 cm into his own body while getting up, which printed plastic can't do. Now every part has a hard shape the size of the furry model. The deepest overlap in the tests is under 1 mm. In the demo's fur, a fingertip still presses in about 3 mm when he gets up from his front. He practised both getting up and walking again in this body.

## The walk

Straight ahead at full speed.

| | Second version | Now |
|---|---|---|
| Speed | 8 to 10 cm/s | 29 to 39 cm/s |
| How far each hand swings | about 2 cm | 7 to 8 cm |
| Body ahead of his hands | about 3 cm | 1.2 to 1.5 cm |
| Leaning forward | about 1 degree | about 2 |

What fixed it: the battery and board moved forward, so his hands can be under him. The learning now gives marks for speed and arm swing, and takes them away for leaning. In sharp turns he shortens his steps and pivots.

**The price:** he rocks more than the second version, about 3 to 4 degrees to each side instead of 1, and is easier to tip while walking.

## Getting up

Knocked over 200 times on slippery to grippy floors. 4 times he landed sitting up. He got up from all the other 196.

| Landed on | Falls | Got up | First go | Time |
|---|---|---|---|---|
| Front | 47 | 47 | 47 | 4.6 s |
| Back | 118 | 118 | 118 | 3.9 s |
| Side | 31 | 31 | 30 | 5.6 s |

He feels which side he is lying on and plays the move he learned for it. It swings him into a sit, then he puts his palms down and pushes up. From his side he rolls over first, and if that fails he tries with the other arm.

## Tricks

90 tries each, on slippery to grippy floors.

| Trick | Worked | What he does |
|---|---|---|
| Hop | 100% | Both hands 6 cm off the floor, 0.19 s in the air |
| Leap | 96% | Jumps about 17 cm forward |
| Wave | 100% | Sits down, waves his right arm, pushes back up |
| Dance | 100% | Sways, dips and twists |

He learned the numbers in each one by trying versions. The hop and leap use the motors' full strength for a moment. Real motors, batteries and printed arms may not manage that, so expect less in real life.

Practising these showed a bug: when he stopped in the middle of a turn he tripped, on grip pads 21 times out of 40. Now he eases out of the turn, and it was 0 out of 40.

## Climbing: boxes and stairs, from any side

He walks up to a step, squares up to it, bounds onto it with both hands, and walks on. Stairs are the same bound over and over. Going down is the same jump, aimed lower.

In the demo, from random places around it, with steps of 2, 3 and 4 cm. He had 60 seconds each way, and got up by himself when he fell:

| | Got to the top | Without falling | Got down again | Without falling |
|---|---|---|---|---|
| Box, bare hands | 48 of 48 | 42 | 48 of 48 | 47 |
| Box, grip pads | 44 of 48 | 33 | 44 of 44 | 37 |
| Stairs, bare hands | 47 of 48 | 37 | 47 of 47 | 40 |
| Stairs, grip pads | 48 of 48 | 35 | 44 of 48 | 34 |

One jump on its own (`python bound.py`, 120 tries for each height, all kinds of hands, up to 17 degrees crooked):

| Steps up to | Box up | Box down | Two stairs up | Two stairs down |
|---|---|---|---|---|
| 2 cm | 100% | 100% | 100% | 100% |
| 3 cm | 93% | 93% | 93% | 90% |
| 4 cm | 93% | 100% | 80% | 93% |

What didn't work: stepping up hand over hand, like a person on stairs. He got over 1.2 cm steps 85% of the time, but failed most 2 cm ones. He has to balance on one hand for that, and any bump tips him. Bounding lands on both hands.

Crossing the stairs at a slant while you drive him is still his weak spot: he falls in most of those runs, then gets up and goes on.

The simulation tells him where the steps are. A real robot would need a sensor to see them.

## Grip test

40 tries each, to spots 50 to 100 cm away and up to 150 degrees to either side, with 14 seconds to get there and stop.

| Floor and hands | Friction | Got there | Time | Fell |
|---|---|---|---|---|
| Almost like ice | 0.1 | 0% | | 53% |
| Slippery | 0.2 | 7% | 3.8 s | 40% |
| **Bare plastic** | 0.3 | 100% | 4.2 s | 0% |
| In between | 0.6 | 100% | 4.7 s | 0% |
| **Grip pads** | 1.0 | 100% | 5.3 s | 0% |
| Very grippy | 1.3 | 100% | 6.2 s | 0% |

With 200 tries each, bare plastic got there 197 times and pads 195, falling 3 and 5 times. Friction values are typical ones, not measured.

**Both work, but pads look safer.** Bare plastic is quicker, but it is close to the edge: on a floor only a little more slippery he can't cope.

## Shoves

Shoved once a second from random directions for 5 seconds while standing: he never fell at 0.2 m/s, fell in 20% of tries at 0.3, 48% at 0.4 and 80% at 0.5.

## Not solved yet

- **Slippery floors**, see the grip test.
- **Knowing where to go.** The simulation tells him where the spot is. A real one needs steering or a camera.
- **Softer landings.** The real one will fall too, and the simulation doesn't check if printed parts survive.
