"""The body: 23 joints, 50 muscles that can only pull. Builds the MuJoCo model."""
import numpy as np

DT, SUB = 0.005, 5                      # physics step, physics steps per brain step (40 a second)
HIP_Z = 0.925                           # hip height when standing straight

# Positive angles are the anatomical direction (flex, abduct, turn out), so left and right share signs.
TRUNK = ["trunk_pitch", "trunk_roll", "trunk_yaw", "neck_pitch", "neck_roll"]
LEG = ["hip_pitch", "hip_roll", "hip_yaw", "knee", "ankle_pitch", "ankle_roll"]
ARM = ["shoulder_pitch", "shoulder_roll", "elbow"]
JOINTS = TRUNK + [s + j for s in "RL" for j in LEG] + [s + j for s in "RL" for j in ARM]
NJ = len(JOINTS)
J = {n: i for i, n in enumerate(JOINTS)}

# name, {joint: moment arm in metres, + means the muscle gets longer as the angle grows}, max force N, stiffness Nm/rad
LEG_M = [
    ("iliopsoas",  {"hip_pitch": -.05}, 2200, 130), ("glute_max", {"hip_pitch": .065}, 2300, 200),
    ("glute_med",  {"hip_roll": -.055}, 2600, 220), ("adductors", {"hip_roll": .055}, 2000, 180),
    ("rotator_out", {"hip_yaw": -.03}, 1500, 70),   ("rotator_in", {"hip_yaw": .03}, 1500, 70),
    ("rectus_fem", {"hip_pitch": -.04, "knee": .045}, 1400, 60), ("vasti", {"knee": .05}, 4200, 200),
    ("hamstrings", {"hip_pitch": .06, "knee": -.04}, 1900, 90),
    ("gastroc",    {"knee": -.02, "ankle_pitch": .05}, 1800, 90), ("soleus", {"ankle_pitch": .05}, 2800, 130),
    ("tibialis",   {"ankle_pitch": -.04}, 1300, 60),
    ("peroneals",  {"ankle_roll": -.03}, 1300, 45), ("tib_post", {"ankle_roll": .03}, 1300, 45)]
TRUNK_M = [
    ("abs", {"trunk_pitch": -.09}, 1800, 250),     ("erectors", {"trunk_pitch": .06}, 3500, 300),
    ("oblique_L", {"trunk_roll": -.09}, 1600, 250), ("oblique_R", {"trunk_roll": .09}, 1600, 250),
    ("twist_L", {"trunk_yaw": -.07}, 1200, 120),   ("twist_R", {"trunk_yaw": .07}, 1200, 120),
    ("neck_front", {"neck_pitch": -.03}, 500, 25), ("neck_back", {"neck_pitch": .035}, 900, 30),
    ("neck_L", {"neck_roll": -.03}, 500, 25),      ("neck_R", {"neck_roll": .03}, 500, 25)]
ARM_M = [
    ("delt_front", {"shoulder_pitch": -.035}, 1100, 40), ("delt_back", {"shoulder_pitch": .035}, 1100, 40),
    ("delt_mid", {"shoulder_roll": -.035}, 1100, 40),    ("lats", {"shoulder_roll": .035}, 1100, 40),
    ("biceps", {"elbow": -.035}, 900, 30),               ("triceps", {"elbow": .03}, 900, 30)]
MUSCLES = [(n, a, f, k) for n, a, f, k in TRUNK_M]
for group in (LEG_M, ARM_M):
    for s in "RL":
        MUSCLES += [(s + n, {s + j: r for j, r in a.items()}, f, k) for n, a, f, k in group]
NM = len(MUSCLES)
ARMS = np.zeros((NM, NJ))                # muscle length = ARMS @ joint angles
for i, (_, a, _, _) in enumerate(MUSCLES):
    for j, r in a.items():
        ARMS[i, J[j]] = r

STAND = np.zeros(NJ)                     # relaxed standing pose
for s in "RL":
    STAND[J[s + "hip_pitch"]], STAND[J[s + "knee"]], STAND[J[s + "ankle_pitch"]] = .12, .22, .10
    STAND[J[s + "shoulder_roll"]], STAND[J[s + "elbow"]] = .12, .3
SCALE = np.full(NJ, .35)                 # how far one unit of brain output moves a joint target
for s in "RL":
    for j, v in dict(hip_pitch=.6, knee=.7, ankle_pitch=.5, shoulder_pitch=.4, elbow=.4).items():
        SCALE[J[s + j]] = v

# Mirror image of a joint vector: swap sides, flip lean and twist.
MIRROR = np.array([J[("L" if n[0] == "R" else "R") + n[1:]] if n[0] in "RL" else J[n] for n in JOINTS])
MIRROR_SIGN = np.array([-1. if n in ("trunk_roll", "trunk_yaw", "neck_roll") else 1. for n in JOINTS])


def xml(kind="flat", hfield=None, practice=False):
    """practice: only the feet touch the ground, which is faster (falling ends a try anyway).
    kind: flat | rough | treadmill. hfield: (heights in metres, half size in metres)."""
    def hinge(n, axis, lo, hi, damp, arma):
        return f'<joint name="{n}" axis="{axis}" range="{lo} {hi}" damping="{damp}" armature="{arma}"/>'

    def leg(s):
        o = 1 if s == "L" else -1
        return f'''<body name="{s}thigh" pos="0 {.09*o} 0">
{hinge(s+"hip_pitch","0 -1 0",-.6,2,1.5,.03)}{hinge(s+"hip_roll",f"{o} 0 0",-.4,.8,1.5,.03)}{hinge(s+"hip_yaw",f"0 0 {o}",-.6,.8,1,.02)}
<geom type="capsule" fromto="0 0 -.05 0 0 -.38" size=".065" mass="8"/>
<body name="{s}shin" pos="0 0 -.43">{hinge(s+"knee","0 1 0",0,2.4,1,.02)}
<geom type="capsule" fromto="0 0 -.04 0 0 -.36" size=".045" mass="3.5"/>
<body name="{s}foot" pos="0 0 -.42">{hinge(s+"ankle_pitch","0 -1 0",-.9,.6,1,.015)}{hinge(s+"ankle_roll",f"{o} 0 0",-.4,.4,1,.01)}
<geom type="capsule" fromto="-.05 .032 -.045 .16 .032 -.045" size=".03" mass=".55" friction="1.1" contype="1" conaffinity="2"/>
<geom type="capsule" fromto="-.05 -.032 -.045 .16 -.032 -.045" size=".03" mass=".55" friction="1.1" contype="1" conaffinity="2"/>
<site name="{s}sole" pos=".055 0 -.075"/><site name="{s}pad" type="box" size=".16 .08 .06" pos=".055 0 -.045"/>
</body></body></body>'''

    def arm(s):
        o = 1 if s == "L" else -1
        return f'''<body name="{s}arm" pos="0 {.2*o} .40">{hinge(s+"shoulder_pitch","0 -1 0",-1.2,2.8,.6,.01)}{hinge(s+"shoulder_roll",f"{o} 0 0",-.1,2,.6,.01)}
<geom type="capsule" fromto="0 0 -.02 0 0 -.26" size=".042" mass="2"/>
<body name="{s}fore" pos="0 0 -.29">{hinge(s+"elbow","0 -1 0",0,2.4,.4,.008)}
<geom type="capsule" fromto="0 0 -.03 0 0 -.24" size=".034" mass="1.2"/><geom type="sphere" pos="0 0 -.3" size=".045" mass=".4"/></body></body>'''

    asset, ground, extra = "", '<geom name="ground" type="plane" size="0 0 1" contype="2" conaffinity="1"/>', ""
    if kind == "rough":
        h, half = hfield
        top = float(h.max()) + 1e-6
        el = " ".join(f"{v:.4f}" for v in (h / top).ravel())
        asset = f'<asset><hfield name="hf" nrow="{h.shape[0]}" ncol="{h.shape[1]}" size="{half} {half} {top} 1" elevation="{el}"/></asset>'
        ground = '<geom name="ground" type="hfield" hfield="hf" contype="2" conaffinity="1"/>'
    if kind == "treadmill":  # a heavy slab; the page keeps its speed set and its place fixed
        ground = '<geom name="ground" type="plane" size="0 0 1" pos="0 0 -.3" contype="2" conaffinity="1"/>'
        extra = '''<body name="belt" pos="0 0 -.1"><joint name="belt" type="slide" axis="1 0 0" damping="0" limited="false"/>
<geom type="box" size="1.5 .6 .1" mass="5000" contype="2" conaffinity="1"/></body>'''
    tendons = "".join(f'<fixed name="{n}">' + "".join(f'<joint joint="{j}" coef="{r}"/>' for j, r in a.items()) + "</fixed>"
                      for n, a, _, _ in MUSCLES)
    acts = ""
    for n, a, f, k in MUSCLES:
        kp = k / max(abs(r) for r in a.values()) ** 2
        acts += f'<general name="{n}" tendon="{n}" gaintype="fixed" biastype="affine" gainprm="{kp:.1f}" biasprm="0 {-kp:.1f} {-kp*.06:.2f}" forcerange="{-f} 0"/>'
    body = 'contype="0" conaffinity="0"' if practice else 'contype="1" conaffinity="2"'
    return f'''<mujoco model="walker"><compiler angle="radian"/><option timestep="{DT}" integrator="implicitfast" iterations="6" ls_iterations="8"><flag island="disable"/></option>
<size memory="4M"/><default><geom {body} friction=".9" condim="3"/><joint limited="true" solreflimit=".02 1"/></default>{asset}
<worldbody>{ground}
<body name="pelvis" pos="0 0 {HIP_Z}"><freejoint name="root"/>
<geom type="capsule" fromto="0 -.07 .03 0 .07 .03" size=".09" mass="10"/>
<body name="torso" pos="0 0 .10">{hinge("trunk_pitch","0 1 0",-.4,1,3,.05)}{hinge("trunk_roll","-1 0 0",-.5,.5,3,.05)}{hinge("trunk_yaw","0 0 1",-.7,.7,2,.04)}
<geom type="capsule" fromto="0 -.03 .08 0 .03 .08" size=".095" mass="8"/><geom type="capsule" fromto="0 -.08 .30 0 .08 .30" size=".115" mass="16"/>
<body name="head" pos="0 0 .48">{hinge("neck_pitch","0 1 0",-.7,.9,.4,.01)}{hinge("neck_roll","-1 0 0",-.6,.6,.4,.01)}
<geom type="sphere" pos=".015 0 .15" size=".11" mass="5"/><site name="face" pos=".015 0 .15"/></body>
{arm("R")}{arm("L")}</body>
{leg("R")}{leg("L")}</body>{extra}</worldbody>
<tendon>{tendons}</tendon><actuator>{acts}</actuator>
<sensor><touch site="Rpad"/><touch site="Lpad"/><framepos objtype="site" objname="Rsole"/><framepos objtype="site" objname="Lsole"/>
<framezaxis objtype="site" objname="face"/><framexaxis objtype="site" objname="face"/>
<framelinvel objtype="site" objname="Rsole"/><framelinvel objtype="site" objname="Lsole"/><framezaxis objtype="xbody" objname="torso"/></sensor></mujoco>'''


def terrain(level, seed, n=161, half=8.0):
    """Bumps, slopes and low blocks. level 0..1. Returns heights in metres (row = y, column = x)."""
    r = np.random.default_rng(seed)
    ax = np.linspace(-half, half, n)
    x, y = np.meshgrid(ax, ax)
    h = np.zeros((n, n))
    for wave, amp in ((5., .16), (2.2, .07), (1.0, .03), (.5, .012)):
        for _ in range(5):
            a, p = r.uniform(0, 2 * np.pi, 2)
            h += amp * level / 2 * np.sin(2 * np.pi / wave * (x * np.cos(a) + y * np.sin(a)) + p)
    for _ in range(int(70 * level)):
        cx, cy = r.uniform(-half, half, 2)
        w, d = r.uniform(.3, .9, 2)
        h[(abs(x - cx) < w) & (abs(y - cy) < d)] += r.uniform(.02, .07) * level
    return h - h.min()
