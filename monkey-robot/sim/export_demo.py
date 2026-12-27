"""Copy the monkey's body and what he has learned into the browser demo (../demo). Run it again after learning."""
import json, pathlib, shutil
import numpy as np
from monkey import BARE, FORE, PADS, SHOULDER_Y, UPPER, xml
from getup import SAVED, unpack
import bound as B
import handle as HA
import land as LAND
import ride as RIDE
import lift as L
import pull as P
from getup import AHEAD, OUT
from monkey import CRATE, PALM as HAND
from tricks import both, end
import catch as C
import ramp as RAMP
from tricks import HOME, SAVED as PRACTISED, TRICKS
from walk import CENTRE, CORNER, FEWEST, HIGH, LOW, MOST, NAMES, PIVOT, SCALE

# things to climb, as blocks: middle (u, v), half length a, half width b, height h (or n steps high), slope along u. Metres
level = lambda half, n: dict(u=0, v=0, a=half, b=half, n=n)
THINGS = dict(
    box=dict(away=.66, rest=[0, 0], blocks=[level(.30, 1)]), stairs=dict(away=.88, rest=[0, 0], blocks=[level(.48, 1), level(.34, 2), level(.20, 3)]),
    playground=dict(away=1.85, fixed=True, rest=[-.12, -.05], blocks=[
        dict(u=-.75, v=-.3, a=.45, b=.22, h=.03, slope=1 / 15), dict(u=-.4, v=.3, a=.1, b=.25, h=.03),                                      # a ramp and a step up
        dict(u=.1, v=0, a=.4, b=.55, h=.06), dict(u=.3, v=-.3, a=.2, b=.25, h=.09), dict(u=.95, v=.3, a=.45, b=.22, h=.03, slope=-1 / 15),      # the deck, a higher level, a ramp down the back
        dict(u=-1.0, v=.3, a=.05, b=.2, h=.14), dict(u=.12, v=.27, a=.05, b=.05, h=.16)]))                                                    # a wall and a post in the way
here = pathlib.Path(__file__).parent; demo = here.parent / "demo"
def move(name, side):
    keys, ahead, out = unpack(np.array(learned[name]), side)
    return dict(keys=[dict(q=q.tolist(), t=t) for q, t in keys], ahead=ahead, out=out)


def keys(k): return [dict(q=q.tolist(), t=t, reflex=r) for q, t, r in k]
def pulling(saved=P.SAVED):
    q = np.array(json.loads(saved.read_text())); a, b, c = q[:-2].reshape(3, P.K, 5)
    return dict(keys=P.KEYS.tolist(), a=a.tolist(), b=b.tolist(), c=c.tolist(), roam=P.ROAM.tolist(), top=P.TOP.tolist(), near=P.NEAR[:, 0].tolist(), least=P.LEAST.tolist(), most=P.MOST.tolist(), tallest=.085, drop=.105, gap=P.gap(q))
def lifting():
    q = np.array(json.loads(L.SAVED.read_text())); return dict(keys=np.clip(L.KEYS + L.ROAM * q[:-1].reshape(L.K, 5), L.LEAST, L.MOST).tolist(), near=L.NEAR.tolist(), far=L.far(q), off=.0, half=list(CRATE))


SCOOP = keys([both(AHEAD, OUT, .105, .45, nod=.5), both(AHEAD, OUT, .105, .25, nod=.5), end(.5)])      # he bends down to his hand
learned = json.loads(SAVED.read_text()); practised = json.loads(PRACTISED.read_text())
p = np.array(list(json.loads((here / "walk.json").read_text())["walk"].values()))
(demo / "monkey.json").write_text(json.dumps([dict(
    xml=xml(BARE, slabs=[(900 + 4 * i, 0, 0, b['a'], b['b'], 0, b.get('slope', 0)) for i, b in enumerate(b for t in THINGS.values() for b in t['blocks'])], crate=(950, 50), palm=(980, 50)), palm=HAND, things=THINGS, grip=dict(pads=PADS, bare=BARE), names=NAMES, walk=np.clip(CENTRE + SCALE * p, FEWEST, MOST).tolist(), turn=0.8, corner=CORNER, pivot=PIVOT,
    getup=dict(front=move('front', 'front'), back=move('back', 'back'), left=move('side', 'left'), right=move('side', 'right')),
    tricks={n: [dict(q=q.tolist(), t=t, reflex=r) for q, t, r in make(np.array(practised[n]))] for n, (make, _) in TRICKS.items()} | dict(grab=SCOOP, drop=SCOOP),
    stopAt=0.13, ease=0.03, bend=1.0, **{'pass': 0.16}, creep=0.5, bound=dict(p=json.loads(B.SAVED.read_text()), middle=B.MIDDLE.tolist(), roam=B.ROAM.tolist(), least=B.LEAST.tolist(), top=B.MOST.tolist(), width=B.WIDTH + .008 * json.loads(B.SAVED.read_text())[60], far=.11, rest=.3, near=.05, calm=.3, most=.045, **{'in': B.IN}),
    catch=dict(v={h: dict(zip(C.NAMES, C.numbers(q).tolist())) for h, q in json.loads(C.SAVED.read_text()).items()}, start=C.START_SPEED, calm=C.CALM_SPEED, reach=C.REACH), home={k: HOME[k] for k in ('ahead', 'width', 'height')},
    sit=keys(P.sit()), rise=keys([both(AHEAD, OUT, .085, .3, reflex=0), both(AHEAD, OUT, .15, .7), end(.8)]), pull=pulling() | dict(pads={k: v for k, v in pulling(P.PADS).items() if k in ('a', 'b', 'c', 'gap')} | dict(tallest=.065)),      # grip pads have their own flip
     lift=lifting(), ball=.018, away=keys([both(AHEAD, OUT + .02, .045, .5, reflex=0)]),
    throw=(HA.KEYS['throw'] + HA.QUICK * np.array(json.loads(HA.SAVED.read_text())['throw']).reshape(-1, 5)).tolist(),
    halt=.07, help=.6, ride=RIDE.numbers(np.array(json.loads(RIDE.SAVED.read_text()))), land={h: LAND.numbers(np.array(q), h) for h, q in json.loads(LAND.SAVED.read_text()).items()}, shove=dict(bare=.65, pads=.4),      # m/s, the hardest shove in the demo
    ramp=[RAMP.changes(json.loads(RAMP.SAVED.read_text()), k).tolist() for k in (.15, -.15)],
    low=LOW.tolist(), high=HIGH.tolist(), upper=UPPER, fore=FORE, shoulderY=SHOULDER_Y)]))
shutil.copy(here.parent.parent / "deep-monke" / "unreal" / "DeepMonkey.glb", demo / "monke.glb")
