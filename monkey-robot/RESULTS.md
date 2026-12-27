# What the simulation found

26 December 2026, ninth version: he gets onto boxes up to 8 cm high, picks up a crate, and fetches a ball. Simulation only, nothing has been tested on real parts. Raw numbers are in [RESULTS.json](RESULTS.json).

## Thrown through the air

Dropped from 10 to 150 cm while flying sideways, in any direction, 60 tries each. How often he stays up:

| Speed | Bare before | Bare now | Pads before | Pads now |
|---|---|---|---|---|
| 0.3 m/s | 87% | 100% | 97% | 100% |
| 0.6 m/s | 93% | 100% | 88% | 100% |
| 1 m/s | 73% | 100% | 67% | 97% |
| 1.5 m/s | 35% | 87% | 18% | 93% |
| 2 m/s | 22% | 60% | 7% | 63% |

In the air he reaches out towards where he is flying, then takes quick braking steps. Low and fast is hardest: from 10 cm at 2 m/s he always falls, because there is no time to get his hands out.

## Balancing on your hand in VR

Your hand is solid and turns the way yours does. He balances with his own reflexes and quick steps, with one bit of help: 60% of every jerk of your hand carries him along instead of pulling his hands away. (Without it he falls off a quickly swung hand within 2 seconds.) 32 tries of 10 seconds each, starting up to 4 cm off the middle while the hand goes up:

| Your hand | Before | Now |
|---|---|---|
| Nearly still | 94% | 100% |
| Carried slowly | 97% | 100% |
| Carried at normal speed | 72% | 100% |
| Swung quickly | 0% | 96% |
| Tilting 20 degrees | 94% | 100% |
| Tilting 30 degrees | 0% | 83% |

"Before" is the version without help, with a slightly smaller and less grippy palm and less practice on steep tilts.

Getting on: your palm only has to be roughly level and within about 9 cm (real size) of his floor. It then lies down flat for him. With a sloppy, shaking hand he got on and stayed on while lifted in 24 out of 24 tries. You can also grab him with either hand and put him down near your palm; he is set on the middle, and stayed on in 77 out of 80 careless tries.

Petting is acted, not felt: a hand near his fur makes him lean his head into it and close his eyes. It does not press on him.

## Tall boxes and carrying things

In the demo, where he walks up to it himself and may try again:

| | Worked | Falls on the way |
|---|---|---|
| Onto a 6 cm box, grip pads | 10 of 10 | 6 |
| Onto an 8 cm box, bare hands | 10 of 10 | 8 |
| Onto an 8 cm box, grip pads | 0 of 5 | so the demo stops at 6 cm with pads |
| Pick up the crate, bare hands | 8 of 10 | 2 |
| Pick up the crate, grip pads | 7 of 10 | 9 |
| Fetch the ball, bare hands | 15 of 16 | 3 |
| Fetch the ball on flat floor, grip pads | 17 of 18 | 12 |
| Fetch the ball on the playground, grip pads | 3 of 7 | 19 |

- **It is a flip, not a pull-up.** The plan was: hands on top, pull himself up. Left to practise, he found a somersault over the edge instead. With "no flipping" as a rule, from three different starts, he learned to sit up straight with both hands flat on top, but never got his body up. His arms are his only limbs and his body hangs behind the edge. He falls over at the end of most flips and then gets up on the box, which a printed robot may not like.
- **The crate is real physics.** It is 5 cm wide, weighs 45 g, and he squeezes it between his palms while sitting. He can't walk with it, because his hands are his feet. Throws go about 15 cm, and often he tips over.
- **The ball is half a cheat.** He sits down, reaches out with the nearest hand and has to really touch it, and he corrects his reach if he misses. But then it sticks to his hand, because his hands can't close. A real one would need a magnet or a gripper.

## Shoves

When he feels a sudden bump he takes quick steps the way he is pushed, further for a harder push, until he is still. In the demo, shoved from 60 directions each:

| Shove | Bare plastic, standing | Bare, walking | Grip pads, standing | Pads, walking |
|---|---|---|---|---|
| Tap, 0.15 m/s | 60 | 60 | 60 | 60 |
| Push, 0.4 m/s | 60 | 59 | 60 | 58 |
| Whack, 0.65 m/s (0.4 with pads) | 60 | 55 to 57 | 60 | 50 to 55 |

He moves 2 to 11 cm. Before this, a 0.4 push knocked him over about half the time.

**The limit:** the demo no longer shoves harder than this, because harder shoves still knock him over. With grip pads the limit is lower: his hands stick, so he tips instead of sliding. Three whacks a second for 5 whacks still got him 12 times in 30.

On rougher tests with weaker motors, a different weight and other floors, he stayed up 97% of the time at 0.4 m/s and about 80% at 0.6.

## Ramps and finding his way

On a ramp he tilts his palms like the ground and reaches higher with the front hand. Tested 36 times each way:

| Steepness | Up | Down |
|---|---|---|
| 3 degrees | 97% | 86% |
| 5 degrees | 83% | 86% |
| 8 degrees | 44% | 61% |
| 10 degrees | 3% | 22% |

The playground's ramps are about 4 degrees. There he plans a way over ramps and steps, round walls and big drops. Sent to 30 random spots one after another, he got to all 30 on bare hands, 26 without falling. With grip pads: 28, 27 without falling.

He knows the slope and the blocks from the simulation. A real one would need a sensor or a map for that.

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

## Shoves before he learned to catch himself

Shoved once a second from random directions for 5 seconds while standing: he never fell at 0.2 m/s, fell in 20% of tries at 0.3, 48% at 0.4 and 80% at 0.5.

## Not solved yet

- **Slippery floors**, see the grip test.
- **Knowing where to go.** The simulation tells him where the spot is. A real one needs steering or a camera.
- **Softer landings.** The real one will fall too, and the simulation doesn't check if printed parts survive.
