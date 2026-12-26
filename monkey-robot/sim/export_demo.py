"""Copy the monkey's body and what he has learned into the browser demo (../demo). Run it again after learning."""
import json, pathlib, shutil
import numpy as np
from monkey import BARE, FORE, PADS, SHOULDER_Y, UPPER, xml
from getup import SAVED, unpack
import bound as B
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


learned = json.loads(SAVED.read_text()); practised = json.loads(PRACTISED.read_text())
p = np.array(list(json.loads((here / "walk.json").read_text())["walk"].values()))
(demo / "monkey.json").write_text(json.dumps([dict(
    xml=xml(BARE, slabs=[(900 + 4 * i, 0, 0, b['a'], b['b'], 0, b.get('slope', 0)) for i, b in enumerate(b for t in THINGS.values() for b in t['blocks'])]), things=THINGS, grip=dict(pads=PADS, bare=BARE), names=NAMES, walk=np.clip(CENTRE + SCALE * p, FEWEST, MOST).tolist(), turn=0.8, corner=CORNER, pivot=PIVOT,
    getup=dict(front=move('front', 'front'), back=move('back', 'back'), left=move('side', 'left'), right=move('side', 'right')),
    tricks={n: [dict(q=q.tolist(), t=t, reflex=r) for q, t, r in make(np.array(practised[n]))] for n, (make, _) in TRICKS.items()},
    stopAt=0.13, ease=0.03, bend=1.0, **{'pass': 0.16}, creep=0.5, bound=dict(p=json.loads(B.SAVED.read_text()), middle=B.MIDDLE.tolist(), roam=B.ROAM.tolist(), least=B.LEAST.tolist(), top=B.MOST.tolist(), width=B.WIDTH + .008 * json.loads(B.SAVED.read_text())[60], far=.11, rest=.3, near=.05, calm=.3, most=.045, **{'in': B.IN}),
    catch=dict(v={h: dict(zip(C.NAMES, C.numbers(q).tolist())) for h, q in json.loads(C.SAVED.read_text()).items()}, start=C.START_SPEED, calm=C.CALM_SPEED, reach=C.REACH), home={k: HOME[k] for k in ('ahead', 'width', 'height')},
    shove=dict(bare=.65, pads=.4),      # m/s, the hardest shove in the demo
    ramp=[RAMP.changes(json.loads(RAMP.SAVED.read_text()), k).tolist() for k in (.15, -.15)],
    low=LOW.tolist(), high=HIGH.tolist(), upper=UPPER, fore=FORE, shoulderY=SHOULDER_Y)]))
shutil.copy(here.parent.parent / "deep-monke" / "unreal" / "DeepMonkey.glb", demo / "monke.glb")
