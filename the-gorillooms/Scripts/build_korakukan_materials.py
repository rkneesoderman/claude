"""Extra materials for Korakukan's walk-in rooms and its outdoor bath (tatami, shoji, ceiling boards, white plaster,
the beige concrete rim of the rotenburo, its orange-stained floor, curtains). Run inside the Unreal Editor after
build_jigokudani_materials.py: it reuses that file's helpers (proc, plain, emissive) without rebuilding its materials."""
import unreal
_P = r"C:\Users\gusse\Documents\Unreal Projects\TheGorillooms\Scripts"
_src = open(_P + r"\build_jigokudani_materials.py", encoding="utf8").read()
exec(_src[:_src.index("# the valley: snow lies")])

# tatami: woven rush, pale straw-green, dark cloth borders where the 90 x 180 cm mats meet
proc("M3_Tatami", """
float2 uv = WP.xy;
float weave = 0.5 + 0.5 * sin(uv.x * 2.6);
float3 c = float3(0.60, 0.55, 0.33) * lerp(0.86, 1.04, weave) * lerp(0.9, 1.06, VN3(WP / 25.0));
float2 m = abs(frac(uv / float2(180.0, 90.0)) - 0.5) * float2(180.0, 90.0);
float border = step(87.0, m.x) + step(42.0, m.y);
return lerp(c, float3(0.07, 0.06, 0.05), saturate(border));""", "return 0.8;", spec=0.3)
# shoji: white paper in a thin wooden lattice, a little light shining through it
proc("M3_Shoji", """
float3 an = abs(N); float2 uv = an.x > an.y ? WP.yz : WP.xz;
float2 g = abs(frac(uv / float2(30.0, 24.0)) - 0.5) * float2(30.0, 24.0);
float bar = step(13.8, g.x) + step(10.8, g.y);
return lerp(float3(0.92, 0.90, 0.84), float3(0.42, 0.32, 0.22), saturate(bar));""", "return 0.85;", two_sided=True, spec=0.2)
emissive("M3_ShojiGlow", (1.25, 1.18, 1.02))           # paper with daylight behind it
emissive("M3_WindowDay", (3.4, 3.7, 3.5))             # the bright green-white view through a window, seen from inside
# ceiling: long pale boards
proc("M3_Ceiling", """
float u = WP.x; float seam = step(0.96, frac(u / 30.0));
float3 c = float3(0.55, 0.44, 0.31) * lerp(0.85, 1.1, H21(floor(u / 30.0).xx)) * lerp(0.92, 1.05, VN3(float3(u * 0.8, WP.y * 0.03, 0.0)));
return lerp(c, float3(0.2, 0.15, 0.1), seam);""", "return 0.7;")
plain("M3_PlasterWhite", (0.82, 0.81, 0.77), 0.85, noise=0.06)
plain("M3_Fusuma", (0.76, 0.72, 0.62), 0.8, noise=0.05)
plain("M3_Curtain", (0.10, 0.30, 0.30), 0.9, noise=0.08)
plain("M3_Lacquer", (0.09, 0.05, 0.035), 0.3, spec=0.6)
plain("M3_Cushion", (0.30, 0.10, 0.12), 0.9)
plain("M3_Heater", (0.80, 0.79, 0.74), 0.5)
plain("M3_ShrineRed", (0.55, 0.08, 0.05), 0.6)
plain("M3_GreenGrate", (0.25, 0.55, 0.40), 0.5, noise=0.1)
# the rotenburo: smooth beige poured concrete rim, and a floor stained orange by the iron in the water
proc("M3_ConcreteBeige", "return float3(0.74, 0.66, 0.52) * lerp(0.82, 1.06, FBM(WP / 40.0)) * lerp(0.92, 1.04, VN3(WP / 5.0));", "return 0.7;")
proc("M3_RustFloor", """
float3 stone = float3(0.30, 0.27, 0.22) * lerp(0.6, 1.2, FBM(WP / 30.0));
float3 rust = lerp(float3(0.55, 0.25, 0.07), float3(0.75, 0.45, 0.15), VN3(WP / 14.0));
return lerp(stone, rust, smoothstep(0.35, 0.65, FBM(WP / 60.0 + 3.0)));""", "return 0.55;")
print("Korakukan materials done")

# clear window glass you can see through (lit translucent: a faint green-grey tint and sharp reflections)
def clear_glass(name, tint, opacity):
    m, path = fresh(name, blend=unreal.BlendMode.BLEND_TRANSLUCENT, two_sided=True)
    try: m.set_editor_property("translucency_lighting_mode", unreal.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
    except Exception as e: print("tlm", e)
    mel.connect_material_property(const(m, tint, -350, 0), "", MP.MP_BASE_COLOR)
    mel.connect_material_property(const(m, opacity, -350, 120), "", MP.MP_OPACITY)
    mel.connect_material_property(const(m, 0.05, -350, 200), "", MP.MP_ROUGHNESS)
    mel.connect_material_property(const(m, 0.9, -350, 280), "", MP.MP_SPECULAR)
    done(m, path)
clear_glass("M3_GlassClear", (0.55, 0.62, 0.6), 0.14)
# futons: white mattress, a blue and white checked quilt, a buckwheat pillow
plain("M3_Futon", (0.86, 0.85, 0.80), 0.9, noise=0.04)
proc("M3_Duvet", """
float2 g = floor(WP.xy / 12.0); float ch = frac((g.x + g.y) * 0.5) * 2.0;
return lerp(float3(0.10, 0.18, 0.38), float3(0.80, 0.80, 0.78), ch) * lerp(0.9, 1.05, VN3(WP / 8.0));""", "return 0.9;", spec=0.2)
plain("M3_Pillow", (0.70, 0.60, 0.42), 0.9, noise=0.06)
plain("M3_Noren", (0.08, 0.12, 0.30), 0.9, noise=0.05)
plain("M3_BathWood", (0.30, 0.22, 0.14), 0.6, noise=0.12)
print("Korakukan extra materials done")
plain("M3_BucketYellow", (0.85, 0.70, 0.05), 0.4)
# the sliding shoji door panels move, so their lattice is drawn in the panel's own (local) space and slides with it:
# a 3 x 6 grid of paper panes in a dark wooden frame on the unit cube the doors are made from
m, path = fresh("M3_ShojiDoor", two_sided=True)
lp = C(m, unreal.MaterialExpressionLocalPosition, -900, 0)
c = custom(m, """float2 uv = float2(LP.x, LP.z) / 100.0 + 0.5;
float2 g = abs(frac(uv * float2(3.0, 6.0)) - 0.5);
float bar = step(0.465, g.x) + step(0.46, g.y);
float frame = step(0.465, abs(uv.x - 0.5)) + step(0.48, abs(uv.y - 0.5));
return lerp(float3(0.92, 0.90, 0.84), float3(0.36, 0.26, 0.17), saturate(bar + frame));""", F3, ["LP"], -500, 0)
mel.connect_material_expressions(lp, "", c, "LP")
mel.connect_material_property(c, "", MP.MP_BASE_COLOR)
mel.connect_material_property(const(m, 0.85, -350, 200), "", MP.MP_ROUGHNESS)
done(m, path)
# the indoor bath: very mineral-rich water, near black, you can't see the bottom
water("M3_BathWaterDark", (0.10, 0.11, 0.12), (0.014, 0.011, 0.007), sheen=(0.75, 0.75, 0.72), sheen_k=0.6, ripple=0.02)
print("door and dark water materials done")
