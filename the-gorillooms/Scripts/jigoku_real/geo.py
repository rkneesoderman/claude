"""Coordinates for Jigokudani (Real).

Local metres: origin lat 36.7325 N, lon 138.4620 E; x = east, y = north.
Unreal: X = x*100, Y = -y*100, Z = (elevation - 800 m)*100.
"""
import math

LAT0, LON0 = 36.7325, 138.4620
MX = 111320.0 * math.cos(math.radians(LAT0))   # metres per degree of longitude
MY = 110574.0                                  # metres per degree of latitude
Z_BASE_M = 800.0


def to_local(lat, lon):
    return (lon - LON0) * MX, (lat - LAT0) * MY


def to_latlon(x, y):
    return LAT0 + y / MY, LON0 + x / MX


def to_unreal(x, y, elev):
    return (round(x * 100, 4), round(-y * 100, 4), round((elev - Z_BASE_M) * 100, 4))


class Dem:
    """GSI elevation grid (web-mercator pixels at zoom z), sampled bilinearly in local metres."""

    def __init__(self, h, tx0, ty0, z, row0=0, col0=0):
        self.hgrid, self.tx0, self.ty0, self.z = h, int(tx0), int(ty0), int(z)
        self.row0, self.col0 = int(row0), int(col0)

    @classmethod
    def load(cls, path):
        import numpy as np
        d = np.load(path)
        return cls(d["h"].astype("float64"), d["tx0"], d["ty0"], d["z"], d["row0"], d["col0"])

    def pix(self, x, y):
        lat, lon = to_latlon(x, y)
        n = 2 ** self.z
        px = ((lon + 180.0) / 360.0 * n - self.tx0) * 256.0 - self.col0
        py = ((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n - self.ty0) * 256.0 - self.row0
        return px - 0.5, py - 0.5          # GSI values are pixel centres

    def h(self, x, y):
        px, py = self.pix(x, y)
        g = self.hgrid
        j = min(max(int(math.floor(px)), 0), g.shape[1] - 2)
        i = min(max(int(math.floor(py)), 0), g.shape[0] - 2)
        fx = min(max(px - j, 0.0), 1.0)
        fy = min(max(py - i, 0.0), 1.0)
        return float(g[i, j] * (1 - fx) * (1 - fy) + g[i, j + 1] * fx * (1 - fy)
                     + g[i + 1, j] * (1 - fx) * fy + g[i + 1, j + 1] * fx * fy)

    def h_many(self, xs, ys):
        """Vectorised h() for numpy arrays."""
        import numpy as np
        lat = LAT0 + ys / MY
        lon = LON0 + xs / MX
        n = 2 ** self.z
        px = ((lon + 180.0) / 360.0 * n - self.tx0) * 256.0 - self.col0 - 0.5
        py = ((1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * n - self.ty0) * 256.0 - self.row0 - 0.5
        g = self.hgrid
        j = np.clip(np.floor(px).astype(int), 0, g.shape[1] - 2)
        i = np.clip(np.floor(py).astype(int), 0, g.shape[0] - 2)
        fx = np.clip(px - j, 0, 1)
        fy = np.clip(py - i, 0, 1)
        return (g[i, j] * (1 - fx) * (1 - fy) + g[i, j + 1] * fx * (1 - fy)
                + g[i + 1, j] * (1 - fx) * fy + g[i + 1, j + 1] * fx * fy)
