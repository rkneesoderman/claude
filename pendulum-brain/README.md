# Pendulum brain

A small neural network that learns to balance a pendulum upright by driving a cart left and right. It learns live in the page, from random links, usually in about 2 to 14 generations.

## How to run

Open `index.html` in a browser. There is nothing to install.

- **Speed** runs training in real time, 5 times faster, or as fast as the computer can.
- **Try the best so far** gives one brain the stage before training is done.
- Once a brain has learned, push the pole with the buttons, the left and right arrow keys, or a tap beside it.
- **Switch brain off** shows what happens without it.

## How it works

- **Network:** 4 inputs (cart position and speed, pole tilt and swing), 6 hidden neurons, 1 output (how hard to push the cart, and which way). 37 numbers in all.
- **Learning:** evolution. Sixty brains each get five tries of up to 10 seconds, with random starts and shoves. The best six survive, and the rest become altered copies of the top twelve.
- **Passing:** the best brain must balance through 40 new tries of 20 seconds each.

It only learns to balance a pole that starts near upright. It does not learn to swing one up from hanging, and a run of hard pushes can still knock it over.

The physics, network and training are in the first script in `index.html`, with no page code or libraries.
