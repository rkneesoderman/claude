"""Materials for Jigokudani (the snow monkey valley). Procedural, no textures. Reuses the helpers of
build_pool2_materials.py (fresh/custom/inputs/water...) but writes into /Game/Gorillooms/Materials/Jigoku.
Run inside the Unreal Editor (Python). Re-running rebuilds them in place."""
import unreal
_P = r"C:\Users\gusse\Documents\Unreal Projects\TheGorillooms\Scripts"
exec(open(_P + r"\build_pool2_materials.py", encoding="utf8").read().split("# ---------------- Night Spa")[0])
_ex = open(_P + r"\build_pool2_extras_materials.py", encoding="utf8").read()
exec(_ex[_ex.index("def nosky_fog"):_ex.index("def night_sky")] if "def nosky_fog" in _ex else "")
FOLDER = "/Game/Gorillooms/Materials/Jigoku"
eal.make_directory(FOLDER)


def proc(name, col_code, rough_code="return 0.7;", two_sided=False, spec=0.4, normal_code=None):
    """Lit material from HLSL bodies using WP (world pos), N (world normal), FP (pixel footprint), TM (time)."""
    m, path = fresh(name, two_sided=two_sided)
    src = inputs(m)
    def body(ret, code, tag):
        return "struct P%s {" % tag + COMMON + "\n%s Run(float3 WP, float3 N, float FP, float TM) {\n%s\n} }; P%s p; return p.Run(WP, N, FP, TM);" % (ret, code, tag)
    c1 = custom(m, body("float3", col_code, "C"), F3, list(src), -350, 0); wire(src, c1)
    c2 = custom(m, body("float", rough_code, "R"), F1, list(src), -350, 220); wire(src, c2)
    mel.connect_material_property(c1, "", MP.MP_BASE_COLOR); mel.connect_material_property(c2, "", MP.MP_ROUGHNESS)
    mel.connect_material_property(const(m, spec, -350, 380), "", MP.MP_SPECULAR)
    if normal_code:
        c3 = custom(m, body("float3", normal_code, "N"), F3, list(src), -350, 520); wire(src, c3)
        mel.connect_material_property(c3, "", MP.MP_NORMAL)
    done(m, path)


SNOW = "float3(0.86, 0.89, 0.95) * lerp(0.92, 1.04, FBM(WP / 90.0))"
ROCK = "float3(0.20, 0.19, 0.18) * lerp(0.55, 1.25, FBM(WP / 60.0)) * lerp(0.8, 1.1, VN3(WP / 9.0))"
# mineral crust where the hot-spring water runs: rust-orange iron stain and white sinter, strongest at the waterline
MINERAL = """float mk = (1.0 - smoothstep(30.0, 85.0, WP.z + (FBM(WP / 50.0) - 0.5) * 40.0)) * smoothstep(0.35, 0.6, FBM(WP / 70.0 + 4.0) + 0.2);
float3 rust = lerp(float3(0.50, 0.24, 0.08), float3(0.66, 0.42, 0.18), VN3(WP / 11.0));
float3 sinter = float3(0.80, 0.78, 0.70) * lerp(0.85, 1.05, VN3(WP / 6.0));
float3 crust = lerp(rust, sinter, smoothstep(0.45, 0.65, FBM(WP / 45.0 + 9.0)));"""

# the valley: snow lies on everything flatter than ~45 deg, wet dark rock shows on the steep faces
proc("M3_SnowRock", """
float n = FBM(WP / 140.0);
float k = smoothstep(0.50, 0.72, N.z + (n - 0.5) * 0.35) * smoothstep(8.0, 40.0, WP.z + (n - 0.5) * 30.0);   // the riverbed and banks are wet rock
float3 rock = %s; float3 snow = %s;
float3 grass = float3(0.23, 0.20, 0.13) * lerp(0.7, 1.2, VN3(WP / 30.0));
rock = lerp(rock, grass, smoothstep(0.62, 0.8, FBM(WP / 400.0 + 3.0)) * 0.5);
%s
rock = lerp(rock, crust, mk * 0.9);
return lerp(rock, snow, k);""" % (ROCK, SNOW, MINERAL),
     "float k = smoothstep(0.50, 0.72, N.z) * smoothstep(8.0, 40.0, WP.z); return lerp(0.35, 0.62, k);", spec=0.35)
proc("M3_Snow", "return %s;" % SNOW, "return 0.6;", spec=0.35)
proc("M3_Rock", "return %s;" % ROCK, "return 0.45;", spec=0.5)
proc("M3_RiverRockMin", """float3 r = %s;
%s
return lerp(r, crust, mk);""" % (ROCK, MINERAL), "return 0.4;", spec=0.5)
# trodden path: packed grey-white snow with a muddy brown track down the middle (local UV-free: by noise bands)
proc("M3_Path", """
float n = FBM(WP / 70.0); float m = smoothstep(0.55, 0.75, FBM(WP / 160.0 + 7.0));
float3 packed = float3(0.74, 0.75, 0.78) * lerp(0.9, 1.05, n);
float3 mud = float3(0.30, 0.24, 0.18) * lerp(0.7, 1.1, VN3(WP / 12.0));
return lerp(packed, mud, m * 0.85);""", "return 0.5;")
# dry stone wall with dark mortar and moss (Korakukan's retaining wall, the monkey pool's walls)
proc("M3_StoneWall", """
float3 an = abs(N); float2 uv = (an.z > 0.6 ? WP.xy : (an.x > an.y ? WP.yz : WP.xz)) / 34.0;
float v = Vor(uv, 0.0); float h = H21(floor(uv * 1.3));
float3 s = float3(0.24, 0.23, 0.22) * lerp(0.6, 1.25, h) * lerp(0.85, 1.1, VN3(WP / 7.0));
float moss = smoothstep(0.5, 0.8, FBM(WP / 90.0 + 2.0)) * saturate(0.4 + N.z);
s = lerp(s, float3(0.13, 0.16, 0.08), moss * 0.7);
return lerp(float3(0.05, 0.05, 0.05), s, smoothstep(0.03, 0.12, v));""", "return 0.75;")
# weathered wooden boards (old inn, hut, bridge, fences): grey-brown, vertical grain, plank seams every 18 cm
WOOD = """
float3 an = abs(N); float2 uv = an.x > an.y ? WP.yz : WP.xz; if (an.z > 0.7) uv = WP.xy;
float seam = smoothstep(0.0, 0.06, abs(frac(uv.x / 18.0) - 0.5) * 2.0 - 0.9) ;
float plank = H21(floor(uv.x / 18.0).xx);
float grain = VN3(float3(uv.x * 0.9, uv.y * 0.04, plank * 10.0));
float3 c = float3(%f, %f, %f) * lerp(0.75, 1.15, plank) * lerp(0.85, 1.1, grain);
return c * lerp(1.0, 0.45, saturate(seam));"""
proc("M3_WoodOld", WOOD % (0.33, 0.27, 0.21), "return 0.8;")
proc("M3_WoodDark", WOOD % (0.17, 0.13, 0.10), "return 0.75;")
proc("M3_WoodNew", WOOD % (0.52, 0.38, 0.24), "return 0.7;")
plain("M3_Glass", (0.03, 0.035, 0.04), 0.08, spec=0.9)
plain("M3_RoofTin", (0.11, 0.12, 0.13), 0.5, metal=0.6, noise=0.12)
plain("M3_Plaster", (0.62, 0.6, 0.55), 0.85, noise=0.08)
plain("M3_Concrete", (0.42, 0.41, 0.39), 0.85, noise=0.15)
plain("M3_Metal", (0.35, 0.36, 0.38), 0.4, metal=0.8)
plain("M3_BlueTarp", (0.05, 0.22, 0.55), 0.6)
# the monkeys: grey-brown fur with a little noise, red faces and bottoms, black eyes
proc("M3_Fur", "return float3(0.36, 0.31, 0.26) * lerp(0.8, 1.15, VN3(WP / 1.5)) * lerp(0.9, 1.08, FBM(WP / 12.0));", "return 0.95;", spec=0.2)
plain("M3_MonkeyFace", (0.62, 0.17, 0.15), 0.55, spec=0.4)
plain("M3_Eye", (0.01, 0.01, 0.01), 0.15, spec=0.8)
# trees: cedar needles, bark, the snow on the boughs uses M3_Snow
proc("M3_Cedar", "return float3(0.05, 0.10, 0.06) * lerp(0.7, 1.2, VN3(WP / 14.0));", "return 0.85;", two_sided=True)
proc("M3_Bark", "return float3(0.20, 0.13, 0.09) * lerp(0.7, 1.15, VN3(float3(WP.x / 3.0, WP.y / 3.0, WP.z / 40.0)));", "return 0.9;")
# the bus (Nagaden-style colours are NOT used: a generic cream and green coach)
plain("M3_BusCream", (0.78, 0.75, 0.66), 0.35, spec=0.6)
plain("M3_BusGreen", (0.05, 0.28, 0.16), 0.35, spec=0.6)
plain("M3_Tyre", (0.02, 0.02, 0.02), 0.8)
emissive("M3_LampWarm", (6.0, 3.6, 1.6))
# water: the cold clear mountain river, and the milky jade hot spring
# the Yokoyu is fed by the hot springs: milky, mineral-heavy, blue-green grey
water("M3_RiverWater", (0.030, 0.022, 0.022), (0.36, 0.46, 0.42), sheen=(0.8, 0.85, 0.9), sheen_k=0.6, ripple=0.06)
water("M3_OnsenWater", (0.012, 0.008, 0.009), (0.09, 0.14, 0.12), sheen=(0.8, 0.85, 0.85), sheen_k=0.5, ripple=0.04)   # clear enough to see the stones on the bottom
print("Jigokudani materials done")
