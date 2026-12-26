"""Copy the monkey's body and what it has learned into the browser demo (../demo/monkey.json). Run it again after learning."""
import json, pathlib
from monkey import BARE, PADS, xml
from walk import CENTRE, HIGH, LOW, SCALE

here = pathlib.Path(__file__).parent
walks = {n: json.loads((here / "walks" / f"{n}.json").read_text()) for n in ("pads", "bare")}
(here.parent / "demo" / "monkey.json").write_text(json.dumps([dict(
    xml=xml(PADS), grip=dict(pads=PADS, bare=BARE), centre=CENTRE.tolist(), scale=SCALE.tolist(), low=LOW.tolist(), high=HIGH.tolist(),
    walks={n: dict(hold=w["hold"], go=w["go"]) for n, w in walks.items()})]))
