"""The simulated monkey: body, arms, head and motors. x is forward, y is left, z is up. Metres, kilograms, seconds."""
import mujoco

PADS, BARE = 1.0, 0.3          # friction of soft TPU pads / bare printed plastic (typical values, not measured)
STALL = 1.471                  # N·m, HD-1910 at 7.4 V (15 kgf·cm)
RATED = 0.363                  # N·m it can hold continuously (3.7 kgf·cm)
TOP_SPEED = 11.9               # rad/s with no load (0.088 s per 60 degrees)
KP, KD = 12.0, 0.25            # how hard a motor chases its target
SLOWS = STALL / TOP_SPEED      # torque lost per rad/s: full torque when still, none at top speed
JOINTS = ["r_swing", "r_out", "r_elbow", "l_swing", "l_out", "l_elbow", "head_turn", "head_nod"]
SHOULDER_Z = 0.101             # shoulder height above the bottom of the base
UPPER, FORE = 0.087, 0.118
HAND = (0.055, 0.016, 0.01375) # half length, width and height: a knuckle pad with a 22 cm curve. Under 11 cm long it topples
HAND_ANGLE = 16                # degrees the hand is tipped down from square to the forearm


def _arm(side, s):
    return f"""
    <body name="{side}_shoulder" pos="0 {s*0.052} {SHOULDER_Z}">
      <joint name="{side}_swing" axis="0 -1 0" range="-150 150"/>
      <geom type="sphere" size="0.012" mass="0.021" contype="0" conaffinity="0" class="fur"/>
      <body name="{side}_upper">
        <joint name="{side}_out" axis="{s} 0 0" range="-20 100"/>
        <geom type="capsule" fromto="0 0 0 0 0 {-UPPER}" size="0.013" mass="0.034" class="fur"/>
        <body name="{side}_fore" pos="0 0 {-UPPER}">
          <joint name="{side}_elbow" axis="0 -1 0" range="0 140"/>
          <geom type="capsule" fromto="0 0 0 0 0 {-FORE}" size="0.011" mass="0.022" class="fur"/>
          <geom name="{side}_fist" type="ellipsoid" pos="0 0 {-FORE}" euler="0 {HAND_ANGLE} 0" size="{HAND[0]} {HAND[1]} {HAND[2]}" mass="0.013" class="fist"/>
        </body>
      </body>
    </body>"""


# Each motor's order (ctrl) is the angle it should go to, in radians.
def xml(grip):
    return f"""
<mujoco model="monkey">
  <option timestep="0.0025" integrator="implicitfast" cone="elliptic" impratio="10"/>
  <visual><global offwidth="1280" offheight="720"/><headlight ambient=".45 .45 .45" diffuse=".5 .5 .5"/></visual>
  <asset>
    <texture name="g" type="2d" builtin="checker" rgb1=".80 .82 .85" rgb2=".68 .71 .75" width="256" height="256"/>
    <material name="g" texture="g" texrepeat="100 100"/>
    <texture type="skybox" builtin="gradient" rgb1=".75 .87 1" rgb2="1 1 1" width="64" height="64"/>
  </asset>
  <default>
    <joint damping="{SLOWS + 0.01}" armature="0.003" frictionloss="0.02"/>
    <default class="fur"><geom rgba=".27 .67 .15 1" friction="0.25 0.002 0.0001" priority="1"/></default>
    <default class="face"><geom rgba=".85 .85 .85 1" contype="0" conaffinity="0" mass="0"/></default>
    <default class="fist"><geom rgba=".2 .5 .12 1" friction="{grip} 0.003 0.0001" priority="2"/></default>
  </default>
  <worldbody>
    <light pos="0 0 3" dir="0 0 -1" castshadow="true"/>
    <geom name="floor" type="plane" size="100 100 0.1" material="g"/>
    <body name="body">
      <freejoint name="root"/>
      <site name="imu" pos="0 0 0.05"/>
      <geom name="base" type="ellipsoid" pos="0 0 0.034" size="0.033 0.038 0.032" mass="0.130" class="fur"/>
      <geom name="seat" type="box" pos="0 0 0.006" size="0.026 0.031 0.006" mass="0.020" class="fur"/>
      <geom name="torso" type="ellipsoid" pos="0 0 0.068" size="0.031 0.038 0.050" mass="0.155" class="fur"/>
      <geom type="ellipsoid" pos="0.010 0 0.055" size="0.0245 0.022 0.032" class="face"/>
      {_arm("r", -1)}{_arm("l", 1)}
      <body name="neck" pos="0 0 0.125">
        <joint name="head_turn" axis="0 0 1" range="-80 80"/>
        <geom type="sphere" size="0.010" mass="0.021" contype="0" conaffinity="0" class="fur"/>
        <body name="head">
          <joint name="head_nod" axis="0 1 0" range="-35 35"/>
          <geom name="skull" type="sphere" pos="0 0 0.045" size="0.043" mass="0.094" class="fur"/>
          <geom type="ellipsoid" pos="0.016 0 0.037" size="0.032 0.031 0.030" class="face"/>
          <geom type="sphere" pos="0.041 0.014 0.053" size="0.009" class="face" rgba=".05 .05 .05 1"/>
          <geom type="sphere" pos="0.041 -0.014 0.053" size="0.009" class="face" rgba=".05 .05 .05 1"/>
          <geom type="ellipsoid" pos="0 0.043 0.045" size="0.009 0.007 0.014" class="face"/>
          <geom type="ellipsoid" pos="0 -0.043 0.045" size="0.009 0.007 0.014" class="face"/>
        </body>
      </body>
    </body>
  </worldbody>
  <actuator>{"".join(f'<general name="{j}" joint="{j}" biastype="affine" gainprm="{KP}" biasprm="0 {-KP} {SLOWS - KD}" forcerange="{-STALL} {STALL}"/>' for j in JOINTS)}</actuator>
</mujoco>"""


def make_model(grip=PADS):
    return mujoco.MjModel.from_xml_string(xml(grip))


def joint_torque(d):
    """What each motor is giving right now, after what it loses to its own speed."""
    return d.actuator_force - SLOWS * d.qvel[6:]


def lowest(d, hand):
    """Height of the lowest point of a hand."""
    g = d.geom(hand)
    return g.xpos[2] - sum((a * r) ** 2 for a, r in zip(HAND, g.xmat[6:9])) ** 0.5
