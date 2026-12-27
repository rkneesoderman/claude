"""The simulated monkey: body, arms, head and motors. x is forward, y is left, z is up. Metres, kilograms, seconds."""
import mujoco
import numpy as np

PADS, BARE = 1.0, 0.3          # friction of soft TPU pads / bare printed plastic (typical values, not measured)
STALL = 1.471                  # N·m, HD-1910 at 7.4 V (15 kgf·cm)
RATED = 0.363                  # N·m it can hold continuously (3.7 kgf·cm)
TOP_SPEED = 11.9               # rad/s with no load (0.088 s per 60 degrees)
KP, KD = 12.0, 0.25            # how hard a motor chases its target
SLOWS = STALL / TOP_SPEED      # torque lost per rad/s: full torque when still, none at top speed
JOINTS = ["r_swing", "r_out", "r_elbow", "r_wrist", "l_swing", "l_out", "l_elbow", "l_wrist", "head_turn", "head_nod"]
SHOULDER_Z = 0.101             # shoulder height above the bottom of the base
SHOULDER_Y = 0.052
UPPER, FORE = 0.087, 0.087     # shoulder to elbow to wrist: the Deep Monke model at 0.32 scale, like everything here
BATTERY_X = 0.018              # battery and board (140 g) sit this far forward, so his hands can be under him
SOLE = 0.011                   # wrist to the bottom of the palm
PALM_TILT = 4.6                # degrees, so the palm lies flat with the hands a little inside the shoulders
HAND_GEOMS = ("palm", "index", "middle", "thumb")


def _arm(side, s):
    z = -SOLE + 0.006
    return f"""
    <body name="{side}_shoulder" pos="0 {s*SHOULDER_Y} {SHOULDER_Z}">
      <joint name="{side}_swing" axis="0 -1 0" range="-150 150"/>
      <geom type="sphere" size="0.016" mass="0.021" contype="0" conaffinity="0" class="fur"/>
      <body name="{side}_upper">
        <joint name="{side}_out" axis="{s} 0 0" range="-25 100"/>
        <geom name="{side}_upperfur" type="capsule" fromto="0 0 0 0 0 {-UPPER}" size="0.015" mass="0.034" class="fur"/>
        <body name="{side}_fore" pos="0 0 {-UPPER}">
          <joint name="{side}_elbow" axis="0 -1 0" range="0 140"/>
          <geom type="capsule" fromto="0 0 0 0 0 {-FORE + 0.006}" size="0.011" mass="0.043" contype="0" conaffinity="0" class="fur"/>
          <geom name="{side}_forefur" type="capsule" fromto="0 0 -0.004 0 0 {-FORE + 0.014}" size="0.015" mass="0" class="fur"/>
          <body name="{side}_hand" pos="0 0 {-FORE}">
            <joint name="{side}_wrist" axis="0 -1 0" range="-110 60"/>
            <body name="{side}_grip" euler="{s*PALM_TILT} 0 0">
              <geom name="{side}_palm" type="box" pos="0.009 0 {-SOLE + 0.007}" size="0.022 0.016 0.007" mass="0.009" class="hand"/>
              <geom name="{side}_index" type="capsule" fromto="0.030 {-s*0.0085} {z} 0.061 {-s*0.0095} {z}" size="0.006" mass="0.0015" class="hand"/>
              <geom name="{side}_middle" type="capsule" fromto="0.030 {s*0.0075} {z} 0.059 {s*0.0095} {z}" size="0.006" mass="0.0015" class="hand"/>
              <geom name="{side}_thumb" type="capsule" fromto="0.016 {-s*0.010} {z} 0.032 {-s*0.027} {z}" size="0.006" mass="0.001" class="hand"/>
              <geom name="{side}_palmfur" type="box" pos="0.009 0 0" size="0.019 0.015 0.011" mass="0" contype="0" conaffinity="0" class="fur"/>
              <geom name="{side}_indexfur" type="capsule" fromto="0.030 {-s*0.007} -0.001 0.0595 {-s*0.009} -0.0035" size="0.0075" mass="0" contype="0" conaffinity="0" class="fur"/>
              <geom name="{side}_middlefur" type="capsule" fromto="0.030 {s*0.007} -0.001 0.0575 {s*0.009} -0.0035" size="0.0075" mass="0" contype="0" conaffinity="0" class="fur"/>
              <geom name="{side}_thumbfur" type="capsule" fromto="0.018 {-s*0.012} -0.003 0.030 {-s*0.028} -0.008" size="0.0075" mass="0" contype="0" conaffinity="0" class="fur"/>
            </body>
          </body>
        </body>
      </body>
    </body>"""


# The shapes named ...fur, side and face have no weight. They are the size of the furry model, so he can't go into himself.
def self_pairs():
    """Every two parts of him that could run into each other, and how close they may come (metres)."""
    arm = lambda s: [f"{s}_{p}" for p in ("forefur", "palmfur", "indexfur", "middlefur", "thumbfur")]
    trunk = ["side_r", "side_l", "seat", "face"]
    out = [(a, b, 0.002) for s in "rl" for a in arm(s) for b in trunk]
    out += [(a, f"{s}_upperfur", 0) for s in "rl" for a in arm(s)[1:]]                    # hand on its own upper arm
    out += [(a, b, 0.001) for a in arm("r") for b in arm("l") + ["l_upperfur"]] + [(a, "r_upperfur", 0.001) for a in arm("l")]
    out += [(f"{s}_upperfur", b, 0) for s in "rl" for b in ("side_r", "side_l", "face")]
    return out


def _solid():
    return "".join(f'<pair geom1="{a}" geom2="{b}" margin="{gap}" condim="3" friction="0.25 0.25 0.002 0.0001 0.0001" solref="0.005 1" solimp="0.98 0.999 0.0005"/>' for a, b, gap in self_pairs())


# Each motor's order (ctrl) is the angle it should go to, in radians.
def _slabs(slabs):
    """Things to walk on: (middle x, middle y, yaw, half length, half width, height of the top in the middle, slope along its length)."""
    out = ""
    for i, (x, y, yaw, a, b, h, *slope) in enumerate(slabs):
        up = np.arctan(slope[0]) if slope else 0.0; c, s, n = np.cos(yaw), np.sin(yaw), .1 * np.sin(up)      # 20 cm thick, the top through (x, y, h)
        q = np.array([np.cos(yaw / 2) * np.cos(up / 2), np.sin(yaw / 2) * np.sin(up / 2), -np.cos(yaw / 2) * np.sin(up / 2), np.sin(yaw / 2) * np.cos(up / 2)])
        out += f'<body name="slab{i}" mocap="true" pos="{x + n * c} {y + n * s} {h - .1 * np.cos(up)}" quat="{q[0]} {q[1]} {q[2]} {q[3]}"><geom name="slab{i}" type="box" size="{a / np.cos(up)} {b} 0.1" contype="0" conaffinity="1" friction="0.6 0.003 0.0001" rgba=".55 .36 .2 1"/></body>'
    return out


CRATE = (.026, .027, .025)     # half length, width and height of the crate he can pick up


def _crate(at):
    if at is None: return ""
    return f'<body name="crate" pos="{at[0]} {at[1]} {CRATE[2]}"><freejoint name="crate"/><geom name="crate" type="box" size="{CRATE[0]} {CRATE[1]} {CRATE[2]}" mass="0.045" contype="1" conaffinity="1" friction="0.5 0.003 0.0001" rgba=".8 .55 .25 1"/></body>'


PALM = (.076, .078, .010)     # your hand in VR: half length, half width, half thickness of the palm. Fingers: two pieces each, moved by the demo


def _hand(at):
    """A real-sized open hand he can stand on (he is seen 1.5 times smaller in VR). The demo moves it, nothing holds it up here."""
    if at is None: return ""
    look = 'contype="0" conaffinity="1" friction="1.5 0.003 0.0001" priority="3"'; a, b, c = PALM
    fingers = "".join(f'<geom name="your_{n}{k}" type="capsule" size="0.0125 0.03" pos="{a + .03 + .05 * k} {b * (.75 - .5 * n)} {-c}" euler="0 90 0" mass="0.1" {look}/>' for n in range(5) for k in range(2))
    return f'<body name="your_palm" gravcomp="1" pos="{at[0]} {at[1]} 0"><freejoint name="your_palm"/><geom name="your_palm" type="box" size="{a} {b} {c}" mass="600" {look}/>{fingers}</body>'


def xml(grip, slabs=(), crate=None, palm=None):
    return f"""
<mujoco model="monkey">
  <option timestep="0.0025" integrator="implicitfast" cone="elliptic" impratio="10"><flag midphase="disable"/></option>
  <visual><global offwidth="1280" offheight="720"/><headlight ambient=".45 .45 .45" diffuse=".5 .5 .5"/></visual>
  <asset>
    <texture name="g" type="2d" builtin="checker" rgb1=".80 .82 .85" rgb2=".68 .71 .75" width="256" height="256"/>
    <material name="g" texture="g" texrepeat="100 100"/>
    <texture type="skybox" builtin="gradient" rgb1=".75 .87 1" rgb2="1 1 1" width="64" height="64"/>
  </asset>
  <default>
    <joint damping="{SLOWS + 0.01}" armature="0.003" frictionloss="0.02"/>
    <geom contype="1" conaffinity="0"/>
    <default class="fur"><geom rgba=".27 .67 .15 1" friction="0.25 0.002 0.0001" priority="1"/></default>
    <default class="face"><geom rgba=".85 .85 .85 1" contype="0" conaffinity="0" mass="0"/></default>
    <default class="hand"><geom rgba=".45 .47 .45 1" friction="{grip} 0.003 0.0001" priority="2"/></default>
  </default>
  <worldbody>
    <light pos="0 0 3" dir="0 0 -1" castshadow="true"/>
    <geom name="floor" contype="0" conaffinity="1" type="plane" size="100 100 0.1" material="g"/>
    <body name="body">
      <freejoint name="root"/>
      <site name="imu" pos="0 0 0.05"/>
      <geom name="base" type="ellipsoid" pos="0 0 0.034" size="0.033 0.038 0.032" mass="0.070" contype="0" conaffinity="0" class="fur"/>
      <geom name="seat" type="box" pos="0 0 0.006" size="0.020 0.025 0.006" mass="0.020" class="fur"/>
      <geom name="torso" type="ellipsoid" pos="0 0 0.068" size="0.031 0.038 0.050" mass="0.075" contype="0" conaffinity="0" class="fur"/>
      <geom name="side_r" type="capsule" fromto="0.001 -0.004 0.035 0.001 -0.004 0.103" size="0.033" mass="0" class="fur"/>
      <geom name="side_l" type="capsule" fromto="0.001 0.004 0.035 0.001 0.004 0.103" size="0.033" mass="0" class="fur"/>
      <geom name="battery" type="box" pos="{BATTERY_X} 0 0.053" size="0.010 0.017 0.030" mass="0.140" contype="0" conaffinity="0" class="fur"/>
      <geom type="ellipsoid" pos="0.010 0 0.055" size="0.0245 0.022 0.032" class="face"/>
      {_arm("r", -1)}{_arm("l", 1)}
      <body name="neck" pos="0 0 0.125">
        <joint name="head_turn" axis="0 0 1" range="-80 80"/>
        <geom type="sphere" size="0.010" mass="0.021" contype="0" conaffinity="0" class="fur"/>
        <body name="head">
          <joint name="head_nod" axis="0 1 0" range="-35 35"/>
          <geom name="skull" type="sphere" pos="0 0 0.045" size="0.043" mass="0.094" contype="0" conaffinity="0" class="fur"/>
          <geom name="face" type="ellipsoid" pos="0.014 0 0.045" size="0.046 0.045 0.046" mass="0" class="fur"/>
          <geom type="ellipsoid" pos="0.016 0 0.037" size="0.032 0.031 0.030" class="face"/>
          <geom type="sphere" pos="0.041 0.014 0.053" size="0.009" class="face" rgba=".05 .05 .05 1"/>
          <geom type="sphere" pos="0.041 -0.014 0.053" size="0.009" class="face" rgba=".05 .05 .05 1"/>
          <geom type="ellipsoid" pos="0 0.043 0.045" size="0.009 0.007 0.014" class="face"/>
          <geom type="ellipsoid" pos="0 -0.043 0.045" size="0.009 0.007 0.014" class="face"/>
        </body>
      </body>
    </body>
    {_slabs(slabs)}{_crate(crate)}{_hand(palm)}
  </worldbody>
  <contact>{_solid()}</contact>
  <actuator>{"".join(f'<general name="{j}" joint="{j}" biastype="affine" gainprm="{KP}" biasprm="0 {-KP} {SLOWS - KD}" forcerange="{-STALL} {STALL}"/>' for j in JOINTS)}</actuator>
</mujoco>"""


def make_model(grip=PADS, slabs=(), crate=None):
    return mujoco.MjModel.from_xml_string(xml(grip, slabs, crate))


def joint_torque(d):
    """What each motor is giving right now, after what it loses to its own speed."""
    return d.actuator_force - SLOWS * d.qvel[6:]


def hand_geoms(m):
    """Geom number -> which hand (0 right, 1 left)."""
    return {m.geom(f"{side}_{g}").id: h for h, side in enumerate("rl") for g in HAND_GEOMS}


def overlap(d):
    """How deep any part of him is inside another right now, in millimetres. The floor and boxes don't count."""
    c = d.contact; mine = (d.model.geom_conaffinity[c.geom[:d.ncon]] == 0).all(1) if d.ncon else np.zeros(0, bool)
    return float(max(0, -1000 * c.dist[:d.ncon][mine].min())) if mine.any() else 0.0
