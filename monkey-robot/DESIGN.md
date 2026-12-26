# Monkey robot: design

26 December 2026. The owner asked to go ahead, with two changes: **walking on its hands is the main skill**, and it is **tested with and without grip**.

## What it is and why

A real, printed version of the Deep Monke monkey that learns skills digitally and applies them on the real thing. Microduck was the example for *how it learns*, not for its shape. The monkey has **no legs: the arms do all the moving**, as in Gorillooms 3, Gilla and Gorilla Tag.

## Goals

1. It moves the way the game does: a hand plants and grips, the body is pushed past it, and the speed carries on after the hand lets go.
2. Skills are trained in simulation and then run on the robot.
3. It is recognisably the Deep Monke monkey.
4. It can be made on a home 3D printer from parts anyone can buy.

**Not goals for now:** legs, moving fingers, grabbing things, climbing walls, camera, voice.

**It has failed if** it needs legs or wheels to get around, or if it only plays back fixed moves and cannot learn new ones.

## Game moves on a real robot

| In the game | On the robot | Expected |
|---|---|---|
| Hand sticks where it touches | Flat palm with solid fingers, bare plastic | Yes, on floors with some grip |
| Pushing the ground moves the body | Shoulders and elbows push the body up and forward | Yes |
| Alternate hands to run | **Main skill:** walks one hand after the other, with its base off the floor as much as possible | To be tested first |
| Fling with both hands to jump | Both arms push at once | Small hops, a few centimetres at best |
| Wall climbs and big leaps | | No, the motors are far too weak for this |

## The robot

- **Size:** about 25 cm tall sitting on its base. The game model is 78 cm, so this is about 0.32 scale, with a body about 7.5 cm wide.
- **Weight target:** 640 g (motors 210 g, battery about 100 g, the rest is an estimate).
- **10 motors:** each arm has shoulder forward/back, shoulder out/in, elbow and wrist (4 x 2). The head turns and nods (2).
- **Arms:** 17.4 cm from shoulder to wrist, then the hand. These are the model's own proportions.
- **Base:** smooth and replaceable, with a flat seat about 4 x 5 cm. The simulation showed a rounded one rolls over, and a bigger one catches his forearms.
- **Hands:** the Deep Monke hand: a flat palm, two fingers and a thumb in one solid piece, about 8 cm long.
- **Battery and board:** as far forward in the body as they fit, about 2 cm ahead of the middle. This lets his hands sit under him instead of behind.
- **Wrists:** one motor in each, so the palm stays flat on the floor. Without them he rocked and jittered. See [RESULTS.md](RESULTS.md).
- **Shell:** thin printed plastic, green with pale face, ears and belly. The game mesh is a visual reference; the printable parts are drawn new.

## Parts

Based on the [XGO-Duck parts list](https://github.com/LuwuDynamics/xgoduck_hardware/blob/master/docs/BOM.md). **Do not order until step 2 below passes.**

| Part | Amount |
|---|---|
| Feetech HD-1910 (HD-1910-C001) motor and cable | 10, plus 1 spare |
| Arduino Uno Q | 1 |
| XGO-Duck expansion board (balance sensor and motor connections) | 1 |
| Ready-made 2-cell 18650 pack, 8.4 V when full, with built-in protection | 1 |
| Matching 8.4 V charger | 1 |
| Bearings and screws | Counted once the printed parts are drawn |
| Rigid filament and TPU | |

## Grip test

The simulated hands get two surfaces: soft TPU pads (friction about 1.0) and bare printed plastic (about 0.3). These are typical values, not measurements of this robot. A walk is learned for each surface, then each walk is tried on both, to show whether pads are needed and whether one walk can cope with both.

## Is it strong enough?

The motor's data sheet gives, at its highest listed voltage, 3.7 kgf·cm of torque it can hold and 15 kgf·cm when stalled. Rough sums from before the simulation, at 600 g. In the simulation the hardest-working motor averages under 60% of what it can keep up:

| Pose | Needed per shoulder | Verdict |
|---|---|---|
| Both hands 8 cm out from the shoulders | 2.4 kgf·cm | Can hold it |
| One hand, 8 cm out | 4.8 kgf·cm | Short bursts only |
| Both arms straight out, 23 cm | 6.9 kgf·cm | Short bursts only |

So it should be able to move, if it keeps its hands fairly close and rests between pushes. These are hand sums, not a test. If simulation says no, in this order: shorten the arms, cut weight, use stronger shoulder motors.

## How it learns

- **Simulator:** MuJoCo with mjlab, starting from Microduck's [training code](https://github.com/pollen-robotics/microduck_rl) (Apache 2.0). The duck's trained skills do not carry over; the method does.
- **Motor limits:** the simulated motors use the real HD-1910 torque, speed and delay, so it cannot learn moves the real one can't do.
- **Randomising:** weight, floor grip, battery level and delay vary in training, so skills survive the move to the real robot.
- **What it senses:** tilt, turning speed, joint positions and its last action, plus the command (which way, how fast). All of these exist on the real robot.
- **Rewards:** follow the command, use planted hands, waste little power, land softly. Dragging a hand along the floor is penalised, which is what gives it the game's movement.
- **Skill order:** push up and hold, walk on its hands, turn, small hop, get upright after tipping over.
- **Hardware:** training needs an NVIDIA graphics card, or a rented one online. Watching a trained skill does not.

## Steps

Each step is its own piece of work. Only steps 1 and 2 get planned first.

1. **Simulated monkey.** Simple shapes, right sizes, weights and motor limits. Check it can sit, push up and hold.
2. **Learn to walk on its hands, with and without grip.** Grip means soft TPU pads, no grip means bare hard plastic fists. Pass: it walks forward for 20 seconds without tipping over, using both hands in turn, with average shoulder torque under 3.7 kgf·cm. This settles arm length and motors.
3. **Printable parts**, then buy, print and assemble. Test one arm first.
4. **Run the skill on the robot.** The XGO-Duck robot software expects a 15-motor duck, so it needs adapting to 10. Check its licence first; I did not find one for the hardware files.
5. **New tricks.**

## Approaches considered

| Approach | Trade-off | |
|---|---|---|
| Two legs with a monkey on top | Reuses the duck's legs, but isn't how this monkey moves | Dropped by the owner |
| **Arms only** (3 motors each at first, now 4 with wrists) | True to the game, fewer motors, rests on its seat. Must learn everything from scratch | **Chosen by the owner** |
| Arms only, 2 motors each | Cheaper, but can't place its hands freely, so turning is poor | Not offered as a choice |

## Decided by whom

- **Owner:** the monkey, no legs, moves with its arms like the games, learns digitally first, 3D printed.
- **Claude, open to change:** 25 cm size, 10 motors, moving head, solid hands, parts, training tools, step order.
- **Not known yet:** which 3D printer, whether there is an NVIDIA card, and the budget. None of these changes steps 1 and 2.
