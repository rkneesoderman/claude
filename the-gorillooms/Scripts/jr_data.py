"""Jigokudani (Real) data for the Unreal scripts, without numpy: layout.json and the 2 m height grid.
Local metres: x = east, y = north. Unreal cm: X = x*100, Y = -y*100, Z = (elev - 800)*100."""
import array
import json
import os
import sys

Z_BASE_M = 800.0


def data_dir(scripts_dir):
    return os.path.join(scripts_dir, "jigoku_real_data")


def layout(ddir):
    with open(os.path.join(ddir, "layout.json"), encoding="utf-8") as f:
        return json.load(f)


def U(x, y, elev):
    """Local metres + elevation -> Unreal cm."""
    return (x * 100.0, -y * 100.0, (elev - Z_BASE_M) * 100.0)


class Heights:
    def __init__(self, ddir):
        with open(os.path.join(ddir, "heights.json")) as f:
            hd = json.load(f)
        self.x0, self.y0, self.d, self.nx, self.ny = hd["x0"], hd["y0"], hd["d"], hd["nx"], hd["ny"]
        self.base, self.scale = hd["base_m"], hd["scale_m"]
        a = array.array("H")
        with open(os.path.join(ddir, "heights.bin"), "rb") as f:
            a.frombytes(f.read())
        if sys.byteorder == "big":
            a.byteswap()
        self.v = a

    def node(self, j, i):
        """Height (m) at grid column j (east), row i (north)."""
        j = min(max(j, 0), self.nx - 1)
        i = min(max(i, 0), self.ny - 1)
        return self.base + self.v[i * self.nx + j] * self.scale

    def h(self, x, y):
        fx = min(max((x - self.x0) / self.d, 0.0), self.nx - 1.000001)
        fy = min(max((y - self.y0) / self.d, 0.0), self.ny - 1.000001)
        j, i = int(fx), int(fy)
        tx, ty = fx - j, fy - i
        return (self.node(j, i) * (1 - tx) * (1 - ty) + self.node(j + 1, i) * tx * (1 - ty)
                + self.node(j, i + 1) * (1 - tx) * ty + self.node(j + 1, i + 1) * tx * ty)
