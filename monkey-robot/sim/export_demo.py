"""Copy the monkey's body and what he has learned into the browser demo (../demo). Run it again after learning."""
import json, pathlib, shutil
import numpy as np
from monkey import BARE, FORE, PADS, SHOULDER_Y, UPPER, xml
from getup import SAVED, unpack
import bound as B
from tricks import SAVED as PRACTISED, TRICKS
from walk import CENTRE, CORNER, FEWEST, HIGH, LOW, MOST, NAMES, PIVOT, SCALE

THINGS = dict(box=[.30], stairs=[.48, .34, .20])      # half the width of each level, metres
here = pathlib.Path(__file__).parent; demo = here.parent / "demo"
def move(name, side):
    keys, ahead, out = unpack(np.array(learned[name]), side)
    return dict(keys=[dict(q=q.tolist(), t=t) for q, t in keys], ahead=ahead, out=out)


learned = json.loads(SAVED.read_text()); practised = json.loads(PRACTISED.read_text())
p = np.array(list(json.loads((here / "walk.json").read_text())["walk"].values()))
(demo / "monkey.json").write_text(json.dumps([dict(
    xml=xml(BARE, slabs=[(900 + 2 * i, 0, 0, half, half, 0) for i, half in enumerate(h for t in THINGS.values() for h in t)]), things=THINGS, grip=dict(pads=PADS, bare=BARE), names=NAMES, walk=np.clip(CENTRE + SCALE * p, FEWEST, MOST).tolist(), turn=0.8, corner=CORNER, pivot=PIVOT,
    getup=dict(front=move('front', 'front'), back=move('back', 'back'), left=move('side', 'left'), right=move('side', 'right')),
    tricks={n: [dict(q=q.tolist(), t=t, reflex=r) for q, t, r in make(np.array(practised[n]))] for n, (make, _) in TRICKS.items()},
    stopAt=0.13, ease=0.03, bend=1.0, **{'pass': 0.16}, creep=0.5, bound=dict(p=json.loads(B.SAVED.read_text()), middle=B.MIDDLE.tolist(), roam=B.ROAM.tolist(), least=B.LEAST.tolist(), top=B.MOST.tolist(), width=B.WIDTH + .008 * json.loads(B.SAVED.read_text())[60], far=.11, rest=.3, near=.05, calm=.3, most=.045, **{'in': B.IN}),
    low=LOW.tolist(), high=HIGH.tolist(), upper=UPPER, fore=FORE, shoulderY=SHOULDER_Y)]))
shutil.copy(here.parent.parent / "deep-monke" / "unreal" / "DeepMonkey.glb", demo / "monke.glb")
