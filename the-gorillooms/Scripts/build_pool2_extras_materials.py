"""Extra materials for the pool-art levels' second pass (playtest fixes): a refracting waterfall, splash mist,
a starry night sky seen through windows and skylights, fire, cedar, towels, coloured tubes and a flamingo float.
Run inside the Unreal Editor (Python). Uses the helpers in build_pool2_materials.py (without rebuilding its materials)."""
import unreal
_src = open(r"C:\Users\gusse\Documents\Unreal Projects\TheGorillooms\Scripts\build_pool2_materials.py", encoding="utf-8").read()
exec(_src.split("# ---------------- Night Spa")[0])


def nosky_fog(m):
    for prop, val in (("use_translucency_vertex_fog", False), ("compute_fog_per_pixel", False), ("output_translucent_velocity", False)):
        try: m.set_editor_property(prop, val)
        except Exception as e: print("skip", prop, e)


def fall_water(name, tint=(0.75, 0.9, 1.0), gain=1.0):
    """Falling water curtain (mesh UV: u across, v down the fall). Clear water that bends what is behind it,
    with white aerated streaks that thicken toward the bottom, and a soft fade at the edges."""
    m, path = fresh(name, blend=unreal.BlendMode.BLEND_TRANSLUCENT, shading=unreal.MaterialShadingModel.MSM_UNLIT, two_sided=True)
    nosky_fog(m)
    uv = C(m, unreal.MaterialExpressionTextureCoordinate, -1300, 0); tm = C(m, unreal.MaterialExpressionTime, -1300, 150)
    st = custom(m, "struct PF {" + COMMON + """
float3 Run(float2 UV, float T){
  float v = UV.y, u = UV.x;
  float sp = 2.6;                                       // fall speed in UV per second
  float s1 = FBM(float3(u * 22.0, v * 2.2 - T * sp, 0.3));
  float s2 = VN3(float3(u * 70.0, v * 5.0 - T * sp * 1.4, 2.1));
  float s3 = VN3(float3(u * 140.0, v * 9.0 - T * sp * 1.9, 5.7));
  float streak = saturate(s1 * 1.3 - 0.35) * 0.6 + saturate(s2 * s3 * 2.2 - 0.45);
  float aer = streak * lerp(0.35, 1.0, smoothstep(0.0, 0.9, v)) + smoothstep(0.8, 1.0, v) * 0.5 * s2;
  float edge = smoothstep(0.0, 0.07, u) * smoothstep(1.0, 0.93, u);
  float lip = smoothstep(0.0, 0.03, v);
  return float3(saturate(aer), edge * lip, s1); } }; PF pf; return pf.Run(UV, T);""", F3, ["UV", "T"], -1000, 0)
    mel.connect_material_expressions(uv, "", st, "UV"); mel.connect_material_expressions(tm, "", st, "T")
    off = custom(m, "return float2((A.z - 0.5) * 0.05, 0.012) * A.y;", F2, ["A"], -700, 200); mel.connect_material_expressions(st, "", off, "A")
    sc = C(m, unreal.MaterialExpressionSceneColor, -450, 200)
    mel.connect_material_expressions(off, "", sc, "OffsetFraction") or mel.connect_material_expressions(off, "", sc, "Offset Fraction")
    sc0 = C(m, unreal.MaterialExpressionSceneColor, -450, 330)
    col = custom(m, """float l = max(dot(SC0, float3(0.3, 0.5, 0.2)), 0.02);
float3 clear = SC * float3(%f, %f, %f) * 1.05 + l * 0.25;
float3 white = float3(%f, %f, %f) * (0.9 + 1.2 * l) * %f;
float3 c = lerp(clear, white, saturate(0.28 + A.x * 1.1));
return lerp(SC0, c, A.y);""" % (tint + tint + (gain,)), F3, ["SC", "SC0", "A"], -200, 200)
    for s_, p_ in ((sc, "SC"), (sc0, "SC0"), (st, "A")): mel.connect_material_expressions(s_, "", col, p_)
    mel.connect_material_property(col, "", MP.MP_EMISSIVE_COLOR)
    mel.connect_material_property(const(m, 1.0, -200, 420), "", MP.MP_OPACITY)
    done(m, path)


def mist(name, color=(0.75, 0.88, 1.0), strength=0.35, rise=0.12):
    """Soft drifting spray for a vertical card (UV centred): fades out at every edge."""
    m, path = fresh(name, blend=unreal.BlendMode.BLEND_TRANSLUCENT, shading=unreal.MaterialShadingModel.MSM_UNLIT, two_sided=True)
    nosky_fog(m)
    uv = C(m, unreal.MaterialExpressionTextureCoordinate, -900, 0); tm = C(m, unreal.MaterialExpressionTime, -900, 150)
    c = custom(m, "struct PM {" + COMMON + """
float Run(float2 UV, float T){ float2 q = UV - 0.5;
  float r = saturate(1.0 - length(q * float2(2.0, 2.0)));
  float n = FBM(float3(UV.x * 4.0, UV.y * 3.0 + T * %f, T * 0.4));
  float n2 = VN3(float3(UV.x * 11.0, UV.y * 9.0 + T * %f, T));
  return saturate(r * r * (n * 1.4 - 0.2) * (0.6 + n2 * 0.8)); } }; PM pm; return pm.Run(UV, T);""" % (rise, rise * 2.5), F1, ["UV", "T"], -500, 0)
    mel.connect_material_expressions(uv, "", c, "UV"); mel.connect_material_expressions(tm, "", c, "T")
    o = custom(m, "return A * %f;" % strength, F1, ["A"], -250, 150); mel.connect_material_expressions(c, "", o, "A")
    mel.connect_material_property(const(m, color, -250, 0), "", MP.MP_EMISSIVE_COLOR); mel.connect_material_property(o, "", MP.MP_OPACITY)
    done(m, path)


def night_sky(name="M2_NightSky", bright=1.0):
    """Night sky by view direction: works on any surface (a dome, or a pane in a window or skylight acting as a
    portal). Deep blue gradient, three sizes of twinkling stars, a faint milky band, a moon with a halo."""
    m, path = fresh(name, shading=unreal.MaterialShadingModel.MSM_UNLIT, two_sided=True)
    nosky_fog(m)
    wp = C(m, unreal.MaterialExpressionWorldPosition, -900, 0); cp = C(m, unreal.MaterialExpressionCameraPositionWS, -900, 150)
    tm = C(m, unreal.MaterialExpressionTime, -900, 300)
    c = custom(m, "struct PN {" + COMMON + """
float Stars(float3 d, float sc, float thr, float T){
  float3 p = d * sc;                                   // a 3D grid on the unit sphere: round stars in every direction
  float3 g = floor(p), f = frac(p);
  float h = H31(g + 0.37); if (h < thr) return 0.0;
  float3 c = float3(H31(g + 3.1), H31(g + 7.7), H31(g + 11.3)) * 0.6 + 0.2;
  float3 q = f - c; q -= d * dot(q, d);                // distance across the sky, not along the view ray
  float k = saturate(1.0 - length(q) * 7.0);
  float tw = 0.7 + 0.3 * sin(T * (1.5 + h * 4.0) + h * 40.0);
  return k * k * k * tw * (h - thr) / (1.0 - thr); }
float3 Run(float3 WP, float3 CP, float T){
  float3 d = normalize(WP - CP); float e = saturate(d.z);
  float3 c = lerp(float3(0.020, 0.030, 0.075), float3(0.0025, 0.004, 0.016), pow(e, 0.6));
  c += float3(0.05, 0.035, 0.03) * pow(1.0 - e, 6.0);                       // warm glow low down (far city)
  float band = exp(-pow(dot(d, normalize(float3(0.3, 0.9, 0.35))) * 3.2, 2.0));
  c += float3(0.015, 0.018, 0.03) * band * FBM(d * 7.0) * 1.6;
  float s = Stars(d, 110.0, 0.9, T) * 1.2 + Stars(d, 50.0, 0.93, T) * 2.5 + Stars(d, 22.0, 0.97, T) * 6.0;
  c += float3(0.85, 0.9, 1.0) * s * smoothstep(-0.02, 0.12, d.z);
  float3 md = normalize(float3(0.55, -0.35, 0.6));
  float mo = dot(d, md);
  float disc = smoothstep(0.99955, 0.99965, mo);
  float spots = 0.8 + 0.2 * FBM(d * 900.0);
  c = lerp(c, float3(1.0, 0.97, 0.88) * 3.5 * spots, disc);
  c += float3(0.35, 0.38, 0.45) * pow(saturate(mo), 900.0) * 0.6 + float3(0.04, 0.05, 0.08) * pow(saturate(mo), 40.0);
  return c * %f; } }; PN pn; return pn.Run(WP, CP, T);""" % bright, F3, ["WP", "CP", "T"], -500, 0)
    for s_, p_ in ((wp, "WP"), (cp, "CP"), (tm, "T")): mel.connect_material_expressions(s_, "", c, p_)
    # authored as display values: undo the camera exposure so the sky looks the same in a bright or a dark level
    ea = C(m, unreal.MaterialExpressionEyeAdaptationInverse, -250, 0)
    ok = mel.connect_material_expressions(c, "", ea, "LightValueInput")
    mel.connect_material_expressions(const(m, 1.0, -450, 200), "", ea, "AlphaInput")
    mel.connect_material_property(ea if ok else c, "", MP.MP_EMISSIVE_COLOR)
    print("night sky exposure-compensated:", bool(ok))
    done(m, path)


def fire(name="M2_Fire"):
    """Flames on a vertical card (UV v = 0 at the top): additive, licking upward."""
    m, path = fresh(name, blend=unreal.BlendMode.BLEND_ADDITIVE, shading=unreal.MaterialShadingModel.MSM_UNLIT, two_sided=True)
    nosky_fog(m)
    uv = C(m, unreal.MaterialExpressionTextureCoordinate, -900, 0); tm = C(m, unreal.MaterialExpressionTime, -900, 150)
    c = custom(m, "struct PX {" + COMMON + """
float3 Run(float2 UV, float T){ float h = 1.0 - UV.y; float x = UV.x - 0.5;
  float n = FBM(float3(UV.x * 6.0, h * 3.0 - T * 2.2, T * 0.6));
  float n2 = VN3(float3(UV.x * 14.0, h * 7.0 - T * 3.5, T));
  float w = (0.42 - h * 0.32) * (0.75 + 0.5 * n2);
  float body = saturate(1.0 - abs(x + (n - 0.5) * 0.25 * h) / max(w, 0.01));
  float f = saturate(body * (1.3 - h * 1.1 + n * 0.6) - 0.15) * smoothstep(0.0, 0.08, h);
  float3 col = lerp(float3(1.0, 0.18, 0.02), float3(1.0, 0.75, 0.35), saturate(f * 1.4));
  return col * f * 9.0; } }; PX px; return px.Run(UV, T);""", F3, ["UV", "T"], -500, 0)
    mel.connect_material_expressions(uv, "", c, "UV"); mel.connect_material_expressions(tm, "", c, "T")
    mel.connect_material_property(c, "", MP.MP_EMISSIVE_COLOR)
    done(m, path)


def translucent_tint(name, color, opacity, rough=0.05):
    """Lit glass: thin tinted translucent surface."""
    m, path = fresh(name, blend=unreal.BlendMode.BLEND_TRANSLUCENT, two_sided=True)
    try: m.set_editor_property("translucency_lighting_mode", unreal.TranslucencyLightingMode.TLM_SURFACE)
    except Exception as e: print("skip tlm", e)
    nosky_fog(m)
    mel.connect_material_property(const(m, color, -350, 0), "", MP.MP_BASE_COLOR)
    mel.connect_material_property(const(m, opacity, -350, 150), "", MP.MP_OPACITY)
    mel.connect_material_property(const(m, rough, -350, 230), "", MP.MP_ROUGHNESS)
    mel.connect_material_property(const(m, 1.0, -350, 310), "", MP.MP_SPECULAR)
    done(m, path)


# ---- water, spray, sky, fire
fall_water("M2_FallWater", gain=1.0)
mist("M2_Mist", (0.7, 0.85, 1.0), 0.45)
mist("M2_Steam", (1.6, 1.62, 1.66), 1.4, rise=0.05)        # playtest: steam was too wispy
night_sky("M2_NightSky", 3.0)
night_sky("M2_NightSkyBright", 4.5)
fire("M2_Fire")
# the spa pool: milkier, glowing blue from its lights (the playtest called the old one flat)
water("M2_SpaWater", (0.022, 0.012, 0.007), (0.16, 0.32, 0.55), sheen=(0.3, 0.4, 0.55), sheen_k=0.45, ripple=0.045)
# ---- spa surfaces
tile_mat("M2_Cedar", 140.0, 9.0, [(3, (0.32, 0.16, 0.075)), (2, (0.38, 0.2, 0.095)), (1, (0.26, 0.13, 0.06))], (0.08, 0.04, 0.02), gw=0.35, rough=(0.55, 0.8), spec=0.3, vary=0.12)
tile_mat("M2_Slate", 30.0, 60.0, [(1, (0.035, 0.034, 0.033)), (1, (0.045, 0.043, 0.04))], (0.015, 0.015, 0.015), gw=0.3, rough=(0.45, 0.7), spec=0.4, vary=0.2)
plain("M2_Towel", (0.72, 0.7, 0.65), 1.0, spec=0.2, noise=0.08)
plain("M2_TowelGrey", (0.18, 0.18, 0.19), 1.0, spec=0.2, noise=0.08)
plain("M2_LockerWood", (0.16, 0.095, 0.05), 0.45, noise=0.15)
plain("M2_Rock", (0.08, 0.075, 0.07), 0.8, noise=0.45)
plain("M2_Brass", (0.75, 0.55, 0.3), 0.25, metal=1.0)
plain("M2_Ceramic", (0.75, 0.74, 0.7), 0.2)
plain("M2_PlantPot", (0.05, 0.05, 0.05), 0.6)
emissive("M2_Candle", (16.0, 7.5, 2.4))
emissive("M2_Ember", (12.0, 2.5, 0.4))
emissive("M2_GlowOrb", (30.0, 22.0, 12.0))
emissive("M2_GlowCool", (6.0, 7.5, 10.0))
emissive("M2_GlowOrbHot", (320.0, 230.0, 120.0))
emissive("M2_GlowCoolHot", (90.0, 115.0, 150.0))
emissive("M2_LampHot", (160.0, 110.0, 55.0))
translucent_tint("M2_SaunaGlass", (0.35, 0.25, 0.15), 0.22)
translucent_tint("M2_ClearGlass", (0.6, 0.7, 0.75), 0.12)
# ---- floats
plain("M2_TubeRed", (0.75, 0.05, 0.04), 0.25, spec=0.6)
plain("M2_TubeYellow", (0.9, 0.62, 0.03), 0.25, spec=0.6)
plain("M2_TubeGreen", (0.08, 0.55, 0.15), 0.25, spec=0.6)
plain("M2_TubePink", (0.95, 0.25, 0.5), 0.25, spec=0.6)
plain("M2_TubeOrange", (0.95, 0.28, 0.03), 0.25, spec=0.6)
plain("M2_FlamingoPink", (0.95, 0.24, 0.42), 0.3, spec=0.6)
plain("M2_Black", (0.015, 0.015, 0.015), 0.35)
plain("M2_NavyLine", (0.02, 0.035, 0.16), 0.2)
plain("M2_UmbrellaPink", (0.9, 0.35, 0.6), 0.7, two_sided=True)
plain("M2_UmbrellaWhite", (0.8, 0.8, 0.82), 0.7, two_sided=True)
print("extras done")