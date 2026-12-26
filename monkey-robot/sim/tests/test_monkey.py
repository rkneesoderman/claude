import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))
import mujoco, numpy as np
from monkey import *


def run(m, target, secs, d=None, ramp=0.5):
    d = d or mujoco.MjData(m); start = d.qpos[7:].copy(); t0 = d.time
    while d.time < t0 + secs:
        k = min(1, (d.time - t0) / ramp)
        d.ctrl[:] = start + k * (target - start)
        mujoco.mj_step(m, d)
    return d


def test_weight_and_motor_count():
    m = make_model()
    assert abs(m.body_mass.sum() - 0.600) < 1e-3
    assert m.nu == 8


def test_motor_matches_data_sheet():
    m = make_model(); d = mujoco.MjData(m)
    m.opt.gravity[:] = 0
    d.ctrl[:] = 9; mujoco.mj_forward(m, d)
    assert np.allclose(joint_torque(d), 1.471)                  # stall
    d.qvel[6:] = 11.9; mujoco.mj_forward(m, d)
    assert (np.abs(joint_torque(d)) < 1e-6).all()               # no push left at top speed
    d.qvel[6:] = 5.95; mujoco.mj_forward(m, d)
    assert np.allclose(joint_torque(d), 1.471 / 2)


def test_motors_drive_their_own_joints():
    m = make_model()
    assert [m.joint(i + 1).name for i in range(8)] == JOINTS
    assert [m.actuator(i).name for i in range(8)] == JOINTS


def test_left_and_right_match():
    m = make_model(); d = mujoco.MjData(m)
    d.qpos[7:] = [.3, .4, .5, .3, .4, .5, 0, 0]; mujoco.mj_forward(m, d)
    r, l = d.geom("r_fist").xpos, d.geom("l_fist").xpos
    assert np.allclose(r * [1, -1, 1], l) and l[1] > 0.06 and l[0] > 0


def test_sits_upright_by_itself_with_arms_held_clear():
    m = make_model(); d = mujoco.MjData(m)
    up = np.radians([20, 15, 100] * 2 + [0, 0])
    d.qpos[7:] = up; mujoco.mj_forward(m, d)
    d = run(m, up, 3, d)
    assert d.xmat[1][8] > 0.95
