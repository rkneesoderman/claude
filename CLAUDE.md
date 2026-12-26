# Lessons for 3D models: the two snow monkeys

The user asked for these to be remembered as a before-and-after example.

- **Before:** `snow-monkey.html` on branch `claude/gallant-pasteur-wuib66`. Five rounds, and the user's verdict was "he is a ball lol".
- **After:** `snow-monkey/` on branch `claude/magical-hawking-39o830`, artifact https://claude.ai/artifact/BvPhyXbzuw4kvRjhnSh83u. This is the quality bar.

What made the second one better:

- **One continuous surface.** The body and head are sculpted as distance fields blended with smooth unions, then meshed with marching cubes. The first was separate stretched spheres with visible seams.
- **Real fur strands.** Tapered ribbons with their own length, flow direction, colour and clumping. The first used stacked transparent shells, which look like felt.
- **Real anatomy.** Eye sockets, eyelids, amber eyes, nostrils, lips, fingers, toes and nails.

How to work:

- Study the real subject first, and get the face right before adding scenery.
- Look at every version before sharing it, and judge whether it looks good, not only whether it loads.
- If the user says it looks bad, question the method before tweaking numbers.
- Don't say something can't be done in code without trying a better method.
- Ask where the model will be used. A web scene can't be dropped into Unreal; a `.glb` or `.fbx` can be imported.
