# Deep Monkey, rigged for Unreal

- `SK_DeepMonkey.fbx` use this one in Unreal: mesh, skeleton and the green textures
- `DeepMonkey.glb` the same monkey for Blender, Unity or Godot
- `T_DeepMonkey_Green / Blue / Red.png` fur colours, `T_DeepMonkey_Roughness.png` shine

20,896 triangles, 37 bones, one material, 78 cm tall, no legs. It has no animations.

## Into Unreal

1. Drag `SK_DeepMonkey.fbx` into the Content Browser. Import it as a Skeletal Mesh and leave Skeleton empty, so Unreal makes a new one.
2. Open `T_DeepMonkey_Roughness` and turn sRGB off if it is on.
3. For another colour, drag in that PNG and swap it into Base Color in the material.

## Bones

Names match Unreal's mannequin where the monkey has that part:
`root, pelvis, spine_01 to 03, neck_01, head`, then for `_l` and `_r`: `clavicle, upperarm, lowerarm, hand, thumb_01 to 03, index_01 to 03, middle_01 to 03`, plus `eye` and `eyelid`. Turn an eyelid down to blink.

For VR arms, use Two Bone IK on `hand_l` and `hand_r`; the elbows are slightly bent so they fold the right way.
