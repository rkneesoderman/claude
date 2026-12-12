"""Materials for Jigokudani (Real): the things the old Jigokudani materials don't cover (varnished cedar boards,
the teahouse's green roof, rust-brown bridge steel, galvanised trailhead pipe...). Procedural, no textures.
Everything else reuses /Game/Gorillooms/Materials/Jigoku (run build_jigokudani_materials.py first).
Run inside the Unreal Editor (Python). Re-running rebuilds them in place."""
import os
import unreal

_P = os.path.join(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()), "Scripts")
exec(open(os.path.join(_P, "build_pool2_materials.py"), encoding="utf8").read().split("# ---------------- Night Spa")[0])
_jm = open(os.path.join(_P, "build_jigokudani_materials.py"), encoding="utf8").read()
exec(_jm[_jm.index("def proc("):_jm.index("\nSNOW = ")])          # proc(): lit material from HLSL bodies
FOLDER = "/Game/Gorillooms/Materials/JigokuReal"
eal.make_directory(FOLDER)

# boards: vertical planks (seams every `w` cm), a grain along them, per-plank tone
BOARDS = """
float3 an = abs(N); float2 uv = an.x > an.y ? WP.yz : WP.xz; if (an.z > 0.7) uv = WP.xy;
float seam = saturate(smoothstep(0.0, 0.06, abs(frac(uv.x / %(w)f) - 0.5) * 2.0 - 0.9));
float plank = H21(floor(uv.x / %(w)f).xx);
float grain = VN3(float3(uv.x * 0.9, uv.y * 0.05, plank * 10.0));
float3 c = float3(%(r)f, %(g)f, %(b)f) * lerp(0.82, 1.12, plank) * lerp(0.85, 1.1, grain);
return c * lerp(1.0, %(dark)f, seam);"""
# the park building and its hut: warm varnished orange-brown cedar
proc("MR_Varnish", BOARDS % dict(w=15.0, r=0.50, g=0.25, b=0.10, dark=0.55), "return 0.35;", spec=0.55)
# Korakukan: dark weathered timber
proc("MR_InnWood", BOARDS % dict(w=20.0, r=0.16, g=0.11, b=0.08, dark=0.5), "return 0.8;")
# the teahouse's white walls
proc("MR_WhiteWall", """return float3(0.78, 0.77, 0.73) * lerp(0.92, 1.03, FBM(WP / 40.0));""", "return 0.85;")
# mortared stone retaining wall: squarish blocks, light mortar
proc("MR_Mortar", """
float3 an = abs(N); float2 uv = (an.z > 0.6 ? WP.xy : (an.x > an.y ? WP.yz : WP.xz)) / float2(55.0, 38.0);
uv.x += floor(uv.y) * 0.5;
float2 f = abs(frac(uv) - 0.5); float joint = smoothstep(0.44, 0.48, max(f.x, f.y));
float h = H21(floor(uv));
float3 s = float3(0.33, 0.31, 0.28) * lerp(0.7, 1.2, h) * lerp(0.85, 1.1, VN3(WP / 8.0));
s = lerp(s, float3(0.15, 0.17, 0.10), smoothstep(0.55, 0.8, FBM(WP / 90.0)) * 0.5);
return lerp(s, float3(0.55, 0.54, 0.5), joint);""", "return 0.85;")
plain("MR_RoofGrey", (0.07, 0.075, 0.08), 0.45, metal=0.5, noise=0.1)
plain("MR_RoofGreen", (0.07, 0.20, 0.12), 0.5, metal=0.4, noise=0.12)
plain("MR_SteelRust", (0.16, 0.07, 0.04), 0.55, metal=0.3, noise=0.15)
plain("MR_Galv", (0.55, 0.57, 0.58), 0.35, metal=0.9, noise=0.08)
plain("MR_YellowClamp", (0.75, 0.55, 0.04), 0.45, metal=0.2)
plain("MR_Banner", (0.85, 0.85, 0.82), 0.7, two_sided=True)
plain("MR_SignBrown", (0.20, 0.11, 0.06), 0.6, noise=0.1)
# pale riverbed gravel
proc("MR_Gravel", """float v = Vor(WP.xy / 9.0, 0.0);
float3 c = float3(0.62, 0.60, 0.56) * lerp(0.7, 1.1, H21(floor(WP.xy / 9.0))) * lerp(0.85, 1.05, FBM(WP / 60.0));
return c * lerp(0.6, 1.0, smoothstep(0.0, 0.15, v));""", "return 0.85;")
# the trail: trodden snow and ice, darker and muddier down the middle where people walk
proc("MR_Trail", """float n = FBM(WP / 50.0);
float3 snow = float3(0.80, 0.81, 0.84) * lerp(0.9, 1.04, n);
float3 trod = float3(0.42, 0.38, 0.34) * lerp(0.75, 1.1, VN3(WP / 10.0));
float m = smoothstep(0.45, 0.75, FBM(WP / 120.0 + 3.0));
return lerp(snow, trod, m * 0.7);""", "return lerp(0.25, 0.6, FBM(WP / 80.0));", spec=0.5)
# the geyser's ice dome: blue-white, glassy
proc("MR_IceBlue", "return float3(0.62, 0.74, 0.82) * lerp(0.85, 1.05, FBM(WP / 30.0));", "return 0.12;", spec=0.8)
# the valley ground: like M3_SnowRock (snow on everything flatter than ~45 deg, dark rock on the steep faces) but
# without its height bands, which assume the old level's river at z = 0
proc("MR_Valley", """
float n = FBM(WP / 140.0);
float k = smoothstep(0.50, 0.72, N.z + (n - 0.5) * 0.35);
float3 rock = float3(0.20, 0.19, 0.18) * lerp(0.55, 1.25, FBM(WP / 60.0)) * lerp(0.8, 1.1, VN3(WP / 9.0));
float3 grass = float3(0.23, 0.20, 0.13) * lerp(0.7, 1.2, VN3(WP / 30.0));
rock = lerp(rock, grass, smoothstep(0.62, 0.8, FBM(WP / 400.0 + 3.0)) * 0.5);
float3 snow = float3(0.86, 0.89, 0.95) * lerp(0.92, 1.04, FBM(WP / 90.0));
return lerp(rock, snow, k);""", "float k = smoothstep(0.50, 0.72, N.z); return lerp(0.35, 0.62, k);", spec=0.35)
print("Jigokudani (Real) materials done")
