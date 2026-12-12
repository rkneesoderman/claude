"""A recording stand-in for Unreal's `unreal` Python module, so the editor scripts can run in plain Python.

It catches Python errors, wrong helper calls, and /Game assets loaded but never created. It cannot check
geometry or rendering: it only records what the scripts asked for.
"""
import math
import os
import re
import sys
import types

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SCRIPTS = os.path.join(ROOT, "Scripts")


class Recorder:
    def __init__(self):
        self.calls = []          # (dotted name, args)
        self.actors = []
        self.created = set()     # /Game asset paths created by the scripts run so far
        self.missing = []        # /Game asset paths loaded but never created
        self.saved = []
        self.meshes = {}         # asset path -> DynamicMesh saved there (its vertex list, where the fake knows it)


REC = Recorder()


class Stub:
    """Anything: callable, attribute access, iterable (empty), numeric zero."""

    def __init__(self, name="stub"):
        object.__setattr__(self, "_name", name)
        object.__setattr__(self, "_props", {})

    def __getattr__(self, k):
        if k.startswith("__"):
            raise AttributeError(k)
        return Stub(self._name + "." + k)

    def __setattr__(self, k, v):
        self._props[k] = v

    def __call__(self, *a, **kw):
        REC.calls.append((self._name, a))
        tail = self._name.rsplit(".", 1)[-1]
        if tail == "get_editor_property" and a and a[0] in self._props:
            return self._props[a[0]]
        if tail == "set_editor_property" and len(a) >= 2:
            self._props[a[0]] = a[1]
            return None
        return Stub(self._name + "()")

    def __iter__(self):
        return iter(())

    def __getitem__(self, k):
        return Stub(self._name + "[]")

    def __len__(self):
        return 0

    def __bool__(self):
        return True

    def __float__(self):
        return 0.0

    def __int__(self):
        return 0

    def __index__(self):
        return 0

    def _num(self, *_):
        return 0.0

    __add__ = __radd__ = __sub__ = __rsub__ = __mul__ = __rmul__ = __truediv__ = __rtruediv__ = _num
    __neg__ = _num


class Vector:
    def __init__(self, x=0.0, y=0.0, z=0.0):
        self.x, self.y, self.z = float(x), float(y), float(z)

    def __add__(self, o):
        return Vector(self.x + o.x, self.y + o.y, self.z + o.z)

    def __sub__(self, o):
        return Vector(self.x - o.x, self.y - o.y, self.z - o.z)

    def __mul__(self, k):
        return Vector(self.x * k, self.y * k, self.z * k)

    __rmul__ = __mul__

    def __eq__(self, o):
        return isinstance(o, Vector) and (self.x, self.y, self.z) == (o.x, o.y, o.z)

    def length(self):
        return math.sqrt(self.x ** 2 + self.y ** 2 + self.z ** 2)

    def __repr__(self):
        return "Vector(%g, %g, %g)" % (self.x, self.y, self.z)


class Vector2D:
    def __init__(self, x=0.0, y=0.0):
        self.x, self.y = float(x), float(y)


class IntVector(Vector):
    pass


class Rotator:
    def __init__(self, roll=0.0, pitch=0.0, yaw=0.0):
        self.roll, self.pitch, self.yaw = roll, pitch, yaw


class Transform:
    def __init__(self, location=None, rotation=None, scale=None):
        self.translation = location or Vector()
        self.rotation = rotation or Rotator()
        self.scale3d = scale or Vector(1, 1, 1)


class LinearColor:
    def __init__(self, r=0.0, g=0.0, b=0.0, a=1.0):
        self.r, self.g, self.b, self.a = r, g, b, a


class Color:
    def __init__(self, r=0, g=0, b=0, a=255):
        self.r, self.g, self.b, self.a = r, g, b, a


class _Meta(type):
    def __getattr__(cls, k):
        if k.startswith("__"):
            raise AttributeError(k)
        return _static(cls.__name__ + "." + k)


class FakeObj(metaclass=_Meta):
    """Instances of any unreal class (DynamicMesh, options structs, ...)."""

    def __init__(self, *a, **kw):
        self._props = {}
        self._name = type(self).__name__

    def __getattr__(self, k):
        if k.startswith("__"):
            raise AttributeError(k)
        return Stub(self._name + "." + k)

    def set_editor_property(self, k, v):
        self._props[k] = v

    def get_editor_property(self, k):
        return self._props.get(k, Stub(self._name + "." + k))


class DynamicMesh(FakeObj):
    def __init__(self, *a, **kw):
        super().__init__()
        self.verts = []


class Actor(FakeObj):
    def __init__(self, cls_name, loc, rot):
        super().__init__()
        self.cls_name, self.location, self.rotation = cls_name, loc, rot
        self.label, self.folder, self.tags, self.scale = None, None, [], Vector(1, 1, 1)
        self.static_mesh_component = Stub("smc")

    def set_actor_label(self, s):
        self.label = s

    def set_folder_path(self, s):
        self.folder = s

    def set_actor_scale3d(self, v):
        self.scale = v

    def actor_has_tag(self, t):
        return t in self.tags

    def destroy_actor(self):
        pass


def _static(name):
    def f(*a, **kw):
        REC.calls.append((name, a))
        tail = name.rsplit(".", 1)[-1]
        if tail == "create_new_static_mesh_asset_from_mesh":
            REC.created.add(a[1])
            REC.meshes[a[1]] = a[0]
            return FakeObj(), Stub("outcome")
        if tail == "append_rectangle_xy":                 # (dm, opts, xf, w, h, nx, ny)
            dm, w, h, nx, ny = a[0], a[3], a[4], a[5], a[6]
            dm.verts += [Vector(-w / 2 + w * i / nx, -h / 2 + h * j / ny, 0) for j in range(ny + 1) for i in range(nx + 1)]
            return dm
        if tail == "get_all_vertex_positions":
            return a[0], list(a[0].verts)
        if tail in ("convert_vector_list_to_array", "convert_array_to_vector_list"):
            return list(a[0]) if isinstance(a[0], list) else a[0]
        if tail == "set_all_mesh_vertex_positions":
            a[0].verts = list(a[1])
            return a[0]
        if tail == "create_new_volume_from_mesh":
            v = Actor("Volume", Vector(), Rotator())
            REC.actors.append(v)
            return v
        if tail == "does_asset_exist":
            return a[0] in REC.created
        if tail in ("save_asset",):
            REC.saved.append(a[0])
            return True
        if tail == "get_asset_tools":
            return _AssetTools()
        if tail in ("project_dir",):
            return ROOT.replace("\\", "/") + "/"
        if tail == "convert_relative_path_to_full":
            return a[0]
        return Stub(name + "()")
    return f


class _AssetTools:
    def create_asset(self, name, folder, cls, factory):
        REC.created.add(folder + "/" + name)
        return FakeObj()


class _EAS:
    def spawn_actor_from_class(self, cls, loc, rot=None):
        n = getattr(cls, "__name__", None) or getattr(cls, "_name", str(cls))
        a = Actor(n, loc, rot)
        REC.actors.append(a)
        return a

    def get_all_level_actors(self):
        return list(REC.actors)

    def __getattr__(self, k):
        return Stub("EditorActorSubsystem." + k)


_classes = {}


def _module():
    m = types.ModuleType("unreal")
    for c in (Vector, Vector2D, IntVector, Rotator, Transform, LinearColor, Color, DynamicMesh):
        setattr(m, c.__name__, c)
    eas = _EAS()

    def get_editor_subsystem(cls):
        return eas if getattr(cls, "__name__", "") == "EditorActorSubsystem" else Stub(getattr(cls, "__name__", "sub"))

    def load_asset(path):
        p = path.split(".")[0]
        if p.startswith("/Game/") and p not in REC.created:
            REC.missing.append(p)
        o = Stub("asset:" + p)
        if "Blueprints/" in p:
            o = _BP(p)
        return o

    m.get_editor_subsystem = get_editor_subsystem
    m.load_asset = load_asset
    m.log = m.log_warning = m.log_error = lambda *a: None

    def ga(k):
        if k in _classes:
            return _classes[k]
        if k[:1].isupper():
            _classes[k] = _Meta(k, (FakeObj,), {})
            return _classes[k]
        raise AttributeError(k)

    m.__getattr__ = ga
    return m


class _BP(Stub):
    def generated_class(self):
        name = self._name.split("/")[-1]
        return _Meta(name, (FakeObj,), {})


PRE_EXISTING_SOURCES = ["build_jigokudani_materials.py", "build_jigokudani_steam.py", "build_jigokudani_meshes.py",
                        "build_pool2_materials.py", "build_collectibles.py"]


def pre_existing():
    """Assets that the project's earlier scripts make (listed by name from their source)."""
    out = set()
    for f, folder in (("build_jigokudani_materials.py", "/Game/Gorillooms/Materials/Jigoku"),
                      ("build_jigokudani_steam.py", "/Game/Gorillooms/Materials/Jigoku")):
        src = open(os.path.join(SCRIPTS, f), encoding="utf8").read()
        out |= {folder + "/" + n for n in re.findall(r'^\s*(?:proc|plain|emissive|water|steam_volume)\("(\w+)"', src, re.M)}
    src = open(os.path.join(SCRIPTS, "build_jigokudani_meshes.py"), encoding="utf8").read()
    out |= {"/Game/Gorillooms/Meshes/Jigoku/" + n for n in re.findall(r'"(SM3_\w+)"', src)}
    out |= {"/Game/Gorillooms/Blueprints/BP_Monkey", "/Game/Gorillooms/Blueprints/BP_Collectible",
            "/Game/Gorillooms/Meshes/Collectibles/SM_Cryman", "/Game/Gorillooms/Meshes/Collectibles/SM_LemonadeCan",
            "/Game/Gorillooms/Meshes/Collectibles/SM_ScoopersBag", "/Game/FirstPerson/Blueprints/BP_FirstPersonGameMode"}
    return out


def install(fresh=True):
    global REC
    if fresh:
        REC = Recorder()
        REC.created |= pre_existing()
    sys.modules["unreal"] = _module()
    for k in [k for k in sys.modules if k in ("pool2_common", "jr_kit", "jr_data")]:
        del sys.modules[k]
    if SCRIPTS not in sys.path:
        sys.path.insert(0, SCRIPTS)
    return REC


def run_script(name, fresh=True):
    """Execute Scripts/<name> as the editor would, with the fake module. Returns the Recorder."""
    rec = install(fresh)
    path = os.path.join(SCRIPTS, name)
    g = {"__name__": "__main__", "__file__": path}
    exec(compile(open(path, encoding="utf8").read(), path, "exec"), g)
    return rec
