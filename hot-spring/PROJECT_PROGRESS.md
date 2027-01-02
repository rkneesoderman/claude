# Progress

## Finished in the realism update

- **Winter daylight.** The whole place is lit again in Blender with a low winter sun, skylight and bounced light. Lamps are dimmer, as they are by day.
- **Snow gives way under your feet.** Each step leaves a boot-shaped hole with walls and a pushed-up rim, in the right place, and it stays for the visit. The deep snow in the garden can now be walked. Hands dent the snow; monkeys leave small prints.
- **Clear water.** The bath has a real floor of gravel and stones. You see it, the rocks and the monkeys' legs through the water, bent and coloured by depth.
- **Hands under water stay solid.** Cause: the old shader faded a hand out as it went under, and in the wooden bath a hand below the bottom boards was cut off. Both are gone.
- **5 ft player.** Standing eye height is 1.40 m, and hands reach under the water.
- **Garden.** Bamboo grass, dry grass, clods of snow, roots, 84 bare trees, and wooded mountains in the distance.
- **Monkeys** (models untouched). They breathe and shift their weight, relax with half-closed eyes while groomed, groom back, stir and sip the water, and make ripples with their hands. The youngest keeps close to its mother. When one runs off, the others look up.
- **Standout models** saved on their own in `Reusable_Models/`. Their source is `bake/scene.py`; `bake/standout.py` exports them.
- **Rocks stand on something.** Footing stones carry the rim, the sitting stones and the spout.
- **Monkeys swim.** They used to walk on an invisible shelf 31 cm down. Now they use the true floor: they swim where it is out of reach and sit only on real stones.
- **Far trees have real distance.** 806 trees stand at their own places (fewer on headsets) instead of being painted on the sky.
- **Instant camera and picture book**, on screens and in VR.

## Decisions worth knowing

- Light stays baked. Only things that must react are live.
- Footprints are a height map that the snow shader looks down into, not pictures laid on top, so they hold up in VR.
- Things under water are drawn a fixed share shallower and shifted only by travelling ripples (`sink`, `drift` in `shaders.js`). A share that followed the eye, or a shift from the dent around a hand, made the floor heave in a headset.
- `SLIM=1 node bake/lite.js baked` thins the stones of `mesh-a` after a bake. Without it the footing stones triple its size.

## Known limits

- Tested in a browser with a simulated headset, **not on a real one**. Frame rate on a Quest 2 needs a look.
- The far trees made the headset view about 20 to 35% slower to draw in a software test, though the triangle count is unchanged. `guard` draws fewer of them if frames come late.
- Pictures stay in the browser they were taken in.
- Footprints are forgotten when the page is closed.
- Photographs of real snow monkeys' springs were looked at for colour and light, but Wikimedia refused the connection, so fewer than planned. See `REFERENCES.md`.

## Could come next

- Try it on the headset and adjust quality to what it can hold.
- Snow slowly filling old prints.
- More scanned rock shapes around the rim.
