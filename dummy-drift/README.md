# Dummy Drift

A 3D first-person driving game that runs in the browser. You drive from the driver's seat around a big parking lot, drift with the handbrake and knock over crash-test dummies and traffic cones for points.

## How to play

Open `index.html` in a browser (it loads three.js from a CDN, so it needs an internet connection).

| Key | Action |
| --- | --- |
| W / ↑ | Gas |
| S / ↓ | Brake, then reverse |
| A D / ← → | Steer |
| Space | Handbrake (start a drift) |
| C | Switch between cockpit and chase camera |
| R | Reset the car |
| P / Esc | Pause |
| M | Mute |

On a phone or tablet, on-screen buttons appear.

## Scoring

- **Dummies:** 100 points plus 2 per km/h of speed. Hitting one mid-drift doubles it and adds 1 to the drift multiplier.
- **Drifts:** the longer and wider the slide, the more points. Every 2 seconds of drifting raises the multiplier, up to ×6. A drift is banked when you straighten out, and lost if you hit a wall or a pillar.
- **Cones:** 25 points each, or 50 while drifting.

**Timed run** gives you 2 minutes and saves your best score in the browser. **Free drive** has no timer.
