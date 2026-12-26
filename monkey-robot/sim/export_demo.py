"""Copy the monkey's body and what he has learned into the browser demo (../demo). Run it again after learning."""
import json, pathlib, shutil
import numpy as np
from monkey import BARE, FORE, PADS, SHOULDER_Y, UPPER, xml
from getup import SAVED, unpack
from tricks import SAVED as PRACTISED, TRICKS
from walk import CENTRE, CORNER, FEWEST, HIGH, LOW, MOST, NAMES, PIVOT, SCALE

here = pathlib.Path(__file__).parent; demo = here.parent / "demo"
def move(name, side):
    keys, ahead, out = unpack(np.array(learned[name]), side)
    return dict(keys=[dict(q=q.tolist(), t=t) for q, t in keys], ahead=ahead, out=out)


learned = json.loads(SAVED.read_text()); practised = json.loads(PRACTISED.read_text())
p = np.array(list(json.loads((here / "walk.json").read_text())["walk"].values()))
(demo / "monkey.json").write_text(json.dumps([dict(
    xml=xml(BARE), grip=dict(pads=PADS, bare=BARE), names=NAMES, walk=np.clip(CENTRE + SCALE * p, FEWEST, MOST).tolist(), turn=0.8, corner=CORNER, pivot=PIVOT,
    getup=dict(front=move('front', 'front'), back=move('back', 'back'), left=move('side', 'left'), right=move('side', 'right')),
    tricks={n: [dict(q=q.tolist(), t=t, reflex=r) for q, t, r in make(np.array(practised[n]))] for n, (make, _) in TRICKS.items()},
    low=LOW.tolist(), high=HIGH.tolist(), upper=UPPER, fore=FORE, shoulderY=SHOULDER_Y)]))
shutil.copy(here.parent.parent / "deep-monke" / "unreal" / "DeepMonkey.glb", demo / "monke.glb")
