import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))
import mujoco, numpy as np
from monkey import *


def test_weight_and_motor_count():
    m = make_model()
    assert abs(m.body_mass.sum() - 0.642) < 1e-3
    assert m.nu == 10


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
    assert [m.joint(i + 1).name for i in range(10)] == JOINTS
    assert [m.actuator(i).name for i in range(10)] == JOINTS


def test_left_and_right_match():
    m = make_model(); d = mujoco.MjData(m)
    d.qpos[7:] = [.3, .4, .5, -.6, .3, .4, .5, -.6, 0, 0]; mujoco.mj_forward(m, d)
    for part in HAND_GEOMS:
        assert np.allclose(d.geom("r_" + part).xpos * [1, -1, 1], d.geom("l_" + part).xpos)


def test_sits_upright_by_himself_with_arms_held_clear():
    m = make_model(); d = mujoco.MjData(m)
    q = np.radians([20, 15, 100, 0] * 2 + [0, 0])
    d.qpos[7:] = q; d.ctrl[:] = q
    mujoco.mj_step(m, d, 1200)
    assert d.xmat[1][8] > 0.95
