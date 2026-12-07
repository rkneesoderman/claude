"""Materials for the four new pool levels (Ocean Pool, Lap Hall, Night Spa, Palm River).
Run inside the Unreal Editor (Python). Re-running rebuilds them in place. Everything is procedural (no textures)."""
import unreal
mel = unreal.MaterialEditingLibrary; eal = unreal.EditorAssetLibrary; at = unreal.AssetToolsHelpers.get_asset_tools()
FOLDER = "/Game/Gorillooms/Materials/Pool2"
eal.make_directory(FOLDER)
F1, F2, F3 = unreal.CustomMaterialOutputType.CMOT_FLOAT1, unreal.CustomMaterialOutputType.CMOT_FLOAT2, unreal.CustomMaterialOutputType.CMOT_FLOAT3
MP = unreal.MaterialProperty

COMMON = """
float H21(float2 p){ return frac(sin(dot(p, float2(12.9898, 78.233))) * 43758.5453); }
float H31(float3 p){ p = frac(p * 0.1031); p += dot(p, p.zyx + 31.32); return frac((p.x + p.y) * p.z); }
float VN3(float3 x){ float3 i = floor(x); float3 f = frac(x); f = f*f*(3.0-2.0*f);
  return lerp(lerp(lerp(H31(i), H31(i+float3(1,0,0)), f.x), lerp(H31(i+float3(0,1,0)), H31(i+float3(1,1,0)), f.x), f.y),
              lerp(lerp(H31(i+float3(0,0,1)), H31(i+float3(1,0,1)), f.x), lerp(H31(i+float3(0,1,1)), H31(i+float3(1,1,1)), f.x), f.y), f.z); }
float FBM(float3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += VN3(p) * a; p *= 2.03; a *= 0.5; } return s; }
float Vor(float2 p, float t){ float2 g = floor(p), f = frac(p); float d1 = 8.0, d2 = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float2 o = float2(x, y); float2 h = float2(H21(g + o), H21(g + o + 17.1));
    float2 r = o + 0.5 + 0.42 * sin(t + 6.2831 * h) - f; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return sqrt(d2) - sqrt(d1); }
float Caustics(float3 wp, float3 n, float t, float fp){
  float3 an = abs(n);
  float2 uv = (an.z > 0.6 ? wp.xy : (an.x > an.y ? wp.yz : wp.xz)) / 75.0;
  float k = an.z > 0.6 ? 1.0 : 0.45;
  float a = pow(saturate(1.0 - Vor(uv, t * 0.45) * 2.2), 3.0);
  float b = pow(saturate(1.0 - Vor(uv * 1.6 + 3.1, -t * 0.38) * 2.2), 3.0);
  return (0.35 * (a + b) + a * b) * k * saturate(1.0 - fp / 3.0); }
// world-aligned tile grid with rectangular tiles (sx along the first axis): (tile hash, grout mask)
float2 Tiles(float3 wp, float3 n, float sx, float sy, float gw, float fp) {
  float3 an = abs(n);
  float2 uv = an.z > max(an.x, an.y) ? wp.xy : (an.x > an.y ? wp.yz : wp.xz);
  float2 g = uv / float2(sx, sy);
  if (sy != sx) g.x += 0.5 * step(0.5, frac(floor(g.y) * 0.5));           // running bond for long tiles
  float2 f = frac(g);
  float2 e2 = min(f, 1.0 - f) * float2(sx, sy);                            // distance to the joint in cm
  float e = min(e2.x, e2.y);
  float w = fp;
  float grout = 1.0 - smoothstep(gw * 0.5 - w * 0.5, gw * 0.5 + w * 0.7, e);
  grout = lerp(grout, saturate(gw / min(sx, sy)) * 1.5, saturate(fp / min(sx, sy) * 3.0 - 0.3));
  return float2(H21(floor(g) + float2(n.x * 13.0 + 0.5, n.y * 7.0 + 0.25)), grout);
}
"""

def fresh(name, blend=None, shading=None, two_sided=False):
    path = FOLDER + "/" + name
    if eal.does_asset_exist(path):
        m = unreal.load_asset(path); mel.delete_all_material_expressions(m)
    else:
        m = at.create_asset(name, FOLDER, unreal.Material, unreal.MaterialFactoryNew())
    m.set_editor_property("blend_mode", blend or unreal.BlendMode.BLEND_OPAQUE)
    m.set_editor_property("shading_model", shading or unreal.MaterialShadingModel.MSM_DEFAULT_LIT)
    m.set_editor_property("two_sided", two_sided)
    return m, path

def C(m, cls, x, y): return mel.create_material_expression(m, cls, x, y)

def custom(m, code, out_type, names, x, y):
    c = C(m, unreal.MaterialExpressionCustom, x, y)
    c.set_editor_property("code", code); c.set_editor_property("output_type", out_type)
    ins = []
    for nm in names:
        ci = unreal.CustomInput(); ci.set_editor_property("input_name", nm); ins.append(ci)
    c.set_editor_property("inputs", ins)
    return c

def const(m, v, x, y):
    if isinstance(v, (int, float)):
        k = C(m, unreal.MaterialExpressionConstant, x, y); k.set_editor_property("r", float(v))
    else:
        k = C(m, unreal.MaterialExpressionConstant3Vector, x, y); k.set_editor_property("constant", unreal.LinearColor(v[0], v[1], v[2], 1))
    return k

def inputs(m):
    wp = C(m, unreal.MaterialExpressionWorldPosition, -900, 0)
    nn = C(m, unreal.MaterialExpressionVertexNormalWS, -900, 150)
    tm = C(m, unreal.MaterialExpressionTime, -900, 300)
    fp = custom(m, "return length(DDX(W)) + length(DDY(W));", F1, ["W"], -700, 450)
    mel.connect_material_expressions(wp, "", fp, "W")
    return {"WP": wp, "N": nn, "TM": tm, "FP": fp}

def wire(src, c):
    for k, s in src.items():
        mel.connect_material_expressions(s, "", c, k)

def done(m, path):
    mel.recompile_material(m); eal.save_asset(path); print("material", path.split("/")[-1])

def palette_code(cols):
    """cols = [(weight, (r,g,b)), ...] -> HLSL picking a colour by the tile hash h."""
    tot = sum(w for w, _ in cols); acc = 0.0; s = "float3 base = float3(%f, %f, %f);\n" % cols[-1][1]
    for w, c in cols[:-1]:
        acc += w / tot
        s += "if (h < %f) base = float3(%f, %f, %f); else\n" % (acc, c[0], c[1], c[2])
    return s + "{}\n"

def tile_mat(name, sx, sy, cols, grout, gw=0.25, rough=(0.15, 0.6), spec=0.5, caustic=0.0, cau_col=(1, 1, 1), waterz=-15.5, vary=0.06, metal=0.0):
    """World-aligned tile with a colour palette per tile; optional animated caustics below the waterline."""
    m, path = fresh(name)
    src = inputs(m)
    head = "struct PT {" + COMMON + "\nfloat3 Run(float3 WP, float3 N, float FP, float TM) {\n"
    col = head + """float2 t = Tiles(WP, N, %f, %f, %f, FP); float h = frac(t.x * 7.31);
%s
float3 tile = base * (1.0 - %f + 2.0 * %f * frac(t.x * 3.7));
float3 c = lerp(tile, float3(%f, %f, %f) * lerp(0.9, 1.05, FBM(WP / 40.0)), t.y);
float under = saturate((%f - WP.z) / 4.0) * %f;
c *= 1.0 + Caustics(WP, N, TM, FP) * under * float3(%f, %f, %f);
return c; } }; PT pt; return pt.Run(WP, N, FP, TM);""" % (sx, sy, gw, palette_code(cols), vary, vary, grout[0], grout[1], grout[2], waterz, caustic, cau_col[0], cau_col[1], cau_col[2])
    rg = head.replace("float3 Run", "float Run") + "float2 t = Tiles(WP, N, %f, %f, %f, FP); return lerp(%f, %f, t.y); } }; PT pt; return pt.Run(WP, N, FP, TM);" % (sx, sy, gw, rough[0], rough[1])
    c1 = custom(m, col, F3, list(src), -350, 0); c2 = custom(m, rg, F1, list(src), -350, 220)
    wire(src, c1); wire(src, c2)
    mel.connect_material_property(c1, "", MP.MP_BASE_COLOR); mel.connect_material_property(c2, "", MP.MP_ROUGHNESS)
    mel.connect_material_property(const(m, spec, -350, 380), "", MP.MP_SPECULAR)
    if metal: mel.connect_material_property(const(m, metal, -350, 460), "", MP.MP_METALLIC)
    done(m, path)

def plain(name, color, rough, metal=0.0, spec=0.5, noise=0.0, two_sided=False):
    m, path = fresh(name, two_sided=two_sided)
    if noise:
        src = inputs(m)
        c = custom(m, "struct PN {" + COMMON + "float3 Run(float3 WP, float3 N, float FP, float TM){ return float3(%f, %f, %f) * lerp(1.0 - %f, 1.0 + %f, FBM(WP / 25.0)); } }; PN pn; return pn.Run(WP, N, FP, TM);" % (color[0], color[1], color[2], noise, noise), F3, list(src), -350, 0)
        wire(src, c); mel.connect_material_property(c, "", MP.MP_BASE_COLOR)
    else:
        mel.connect_material_property(const(m, color, -350, 0), "", MP.MP_BASE_COLOR)
    mel.connect_material_property(const(m, rough, -350, 150), "", MP.MP_ROUGHNESS)
    mel.connect_material_property(const(m, metal, -350, 230), "", MP.MP_METALLIC)
    mel.connect_material_property(const(m, spec, -350, 310), "", MP.MP_SPECULAR)
    done(m, path)

def emissive(name, color):
    m, path = fresh(name, shading=unreal.MaterialShadingModel.MSM_UNLIT)
    mel.connect_material_property(const(m, color, -350, 0), "", MP.MP_EMISSIVE_COLOR)
    done(m, path)

def water(name, absorb, glow, sheen=(1.04, 1.04, 1.0), sheen_k=0.5, ripple=0.03, refl=None):
    """Unlit translucent water relative to the scene behind it (no fog, no velocity: these made it flash before)."""
    m, path = fresh(name, blend=unreal.BlendMode.BLEND_TRANSLUCENT, shading=unreal.MaterialShadingModel.MSM_UNLIT)
    for prop, val in (("use_translucency_vertex_fog", False), ("compute_fog_per_pixel", False), ("output_translucent_velocity", False)):
        try: m.set_editor_property(prop, val)
        except Exception as e: print("skip", prop, e)
    wp = C(m, unreal.MaterialExpressionWorldPosition, -1200, 0); tm = C(m, unreal.MaterialExpressionTime, -1200, 120)
    nrm = custom(m, "struct PW {" + COMMON + """
float H(float2 p, float t) { return FBM(float3(p, t * 0.18)) + 0.4 * FBM(float3(p * 2.3 + 5.0, t * 0.3)); }
float3 Run(float3 WP, float T) { float2 p = WP.xy / 60.0; float e = 0.02; float h0 = H(p, T);
  return normalize(float3((h0 - H(p + float2(e, 0), T)) / e * 0.03, (h0 - H(p + float2(0, e), T)) / e * 0.03, 1.0)); } }; PW pw; return pw.Run(WP, T);""", F3, ["WP", "T"], -900, 0)
    mel.connect_material_expressions(wp, "", nrm, "WP"); mel.connect_material_expressions(tm, "", nrm, "T")
    pd = C(m, unreal.MaterialExpressionPixelDepth, -1200, 260); sd = C(m, unreal.MaterialExpressionSceneDepth, -1200, 340)
    off = custom(m, "float d = max(SD - PD, 0.0); return N.xy * %f * saturate(d / 60.0);" % ripple, F2, ["N", "SD", "PD"], -700, 200)
    for s, p in ((nrm, "N"), (sd, "SD"), (pd, "PD")): mel.connect_material_expressions(s, "", off, p)
    sc = C(m, unreal.MaterialExpressionSceneColor, -450, 200)
    mel.connect_material_expressions(off, "", sc, "OffsetFraction") or mel.connect_material_expressions(off, "", sc, "Offset Fraction")
    sc0 = C(m, unreal.MaterialExpressionSceneColor, -450, 330)
    cv = C(m, unreal.MaterialExpressionCameraVectorWS, -450, 420)
    code = """float d = max(SD - PD, 0.0);
float3 tr = exp(-d * float3(%f, %f, %f));
float3 c = SC * tr;
float l = dot(SC0, float3(0.3, 0.5, 0.2));
c += l * float3(%f, %f, %f) * (1.0 - exp(-d * 0.006));
float f = 0.02 + 0.98 * pow(1.0 - saturate(abs(V.z)), 5.0);
""" % (absorb + glow)
    if refl:   # an open-air pool: the surface reflects the sky colour, broken up by the ripples
        code += "return lerp(c, float3(%f, %f, %f) * (0.8 + 3.0 * length(N.xy)), saturate(f * %f + 0.06));" % (tuple(refl) + (sheen_k,))
    else:
        code += "return lerp(c, l * float3(%f, %f, %f), f * %f);" % (tuple(sheen) + (sheen_k,))
    col = custom(m, code, F3, ["SC", "SC0", "SD", "PD", "V", "N"], -200, 200)
    for s, p in ((sc, "SC"), (sc0, "SC0"), (sd, "SD"), (pd, "PD"), (cv, "V"), (nrm, "N")): mel.connect_material_expressions(s, "", col, p)
    mel.connect_material_property(col, "", MP.MP_EMISSIVE_COLOR)
    mel.connect_material_property(const(m, 1.0, -200, 500), "", MP.MP_OPACITY)
    done(m, path)

def ocean():
    """Open sea for the Ocean Pool: dark glossy blue, rolling swell normals, lit by the sky."""
    m, path = fresh("M2_Ocean")
    src = inputs(m)
    n = custom(m, "struct PO {" + COMMON + """
float H(float2 p, float t){ return sin(p.x * 0.9 + t * 0.6) * 0.5 + sin(p.y * 0.7 - t * 0.45 + p.x * 0.3) * 0.4 + FBM(float3(p * 1.7, t * 0.25)) * 0.9; }
float3 Run(float3 WP, float3 N, float FP, float TM){ float2 p = WP.xy / 220.0; float e = 0.03; float h0 = H(p, TM);
  float k = 0.35 * saturate(1.0 - FP / 60.0);
  return normalize(float3((h0 - H(p + float2(e, 0), TM)) / e * k, (h0 - H(p + float2(0, e), TM)) / e * k, 1.0)); } }; PO po; return po.Run(WP, N, FP, TM);""", F3, list(src), -350, 0)
    wire(src, n)
    mel.connect_material_property(n, "", MP.MP_NORMAL)
    mel.connect_material_property(const(m, (0.012, 0.05, 0.19), -350, 200), "", MP.MP_BASE_COLOR)
    mel.connect_material_property(const(m, 0.06, -350, 280), "", MP.MP_ROUGHNESS)
    mel.connect_material_property(const(m, 0.5, -350, 360), "", MP.MP_SPECULAR)
    done(m, path)

def water_sheet(name="M2_WaterSheet", gain=1.0):
    """Falling sheet of water (waterfall): streaks run down the mesh UV v; translucent, unlit, no fog."""
    m, path = fresh(name, blend=unreal.BlendMode.BLEND_TRANSLUCENT, shading=unreal.MaterialShadingModel.MSM_UNLIT, two_sided=True)
    for prop, val in (("use_translucency_vertex_fog", False), ("output_translucent_velocity", False)):
        try: m.set_editor_property(prop, val)
        except Exception as e: print("skip", prop, e)
    uv = C(m, unreal.MaterialExpressionTextureCoordinate, -900, 0); tm = C(m, unreal.MaterialExpressionTime, -900, 150)
    code = "struct PS {" + COMMON + """
float2 Run(float2 UV, float T){ float s = FBM(float3(UV.x * 40.0, UV.y * 3.0 - T * 2.2, 0.0));
  float s2 = VN3(float3(UV.x * 90.0, UV.y * 6.0 - T * 3.1, 1.0));
  float a = saturate(0.35 + 0.6 * s * s2 + 0.3 * smoothstep(0.85, 1.0, UV.y));
  float edge = smoothstep(0.0, 0.04, UV.x) * smoothstep(1.0, 0.96, UV.x);
  return float2(a * edge, s); } }; PS ps; return ps.Run(UV, T);"""
    c = custom(m, code, F2, ["UV", "T"], -500, 0)
    mel.connect_material_expressions(uv, "", c, "UV"); mel.connect_material_expressions(tm, "", c, "T")
    e = custom(m, "return float3(0.55, 0.75, 1.0) * (0.6 + 1.6 * A.y) * %f;" % (1.6 * gain), F3, ["A"], -250, 0); mel.connect_material_expressions(c, "", e, "A")
    o = custom(m, "return A.x * 0.75;", F1, ["A"], -250, 150); mel.connect_material_expressions(c, "", o, "A")
    mel.connect_material_property(e, "", MP.MP_EMISSIVE_COLOR); mel.connect_material_property(o, "", MP.MP_OPACITY)
    done(m, path)

def foam(name="M2_Foam", gain=1.0, milky=False):
    """Jacuzzi foam: churning white blobs on a disc (UVs centred on 0.5), lit blue from the underwater lights."""
    m, path = fresh(name, blend=unreal.BlendMode.BLEND_TRANSLUCENT, shading=unreal.MaterialShadingModel.MSM_UNLIT)
    for prop, val in (("use_translucency_vertex_fog", False), ("output_translucent_velocity", False)):
        try: m.set_editor_property(prop, val)
        except Exception as e: print("skip", prop, e)
    wp = C(m, unreal.MaterialExpressionWorldPosition, -900, 0); tm = C(m, unreal.MaterialExpressionTime, -900, 150)
    code = "struct PF {" + COMMON + """
float Run(float3 WP, float T){ float2 p = WP.xy / 9.0;
  float a = 1.0 - saturate(Vor(p, T * 3.0) * 2.5);
  float b = 1.0 - saturate(Vor(p * 2.1 + 7.0, -T * 4.0) * 2.5);
  float n = FBM(float3(WP.xy / 30.0, T * 0.8));
  return saturate((a * 0.6 + b * 0.5) * (0.4 + n)); } }; PF pf; return pf.Run(WP, T);"""
    c = custom(m, code, F1, ["WP", "T"], -500, 0)
    mel.connect_material_expressions(wp, "", c, "WP"); mel.connect_material_expressions(tm, "", c, "T")
    e = custom(m, "return float3(0.75, 0.9, 1.0) * (0.5 + A) * %f;" % (1.4 * gain), F3, ["A"], -250, 0); mel.connect_material_expressions(c, "", e, "A")
    if milky:   # soft glowing round patch: a milky base plus the churn, fading out towards the rim
        uv = C(m, unreal.MaterialExpressionTextureCoordinate, -500, 250)
        o = custom(m, "float r = length(UV - 0.5) * 2.0; return saturate(0.35 + A * 0.9) * (1.0 - smoothstep(0.35, 1.0, r));", F1, ["A", "UV"], -250, 150)
        mel.connect_material_expressions(c, "", o, "A"); mel.connect_material_expressions(uv, "", o, "UV")
    else:
        o = custom(m, "return saturate(A * 1.1);", F1, ["A"], -250, 150); mel.connect_material_expressions(c, "", o, "A")
    mel.connect_material_property(e, "", MP.MP_EMISSIVE_COLOR); mel.connect_material_property(o, "", MP.MP_OPACITY)
    done(m, path)

def palm_leaf():
    """Palm / fern frond: two-sided foliage, leaflets cut from the mesh UV (u along the frond, v across it)."""
    m, path = fresh("M2_PalmLeaf", blend=unreal.BlendMode.BLEND_MASKED, shading=unreal.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE, two_sided=True)
    uv = C(m, unreal.MaterialExpressionTextureCoordinate, -900, 0)
    wp = C(m, unreal.MaterialExpressionWorldPosition, -900, 150)
    mask = custom(m, """float u = UV.x, v = UV.y - 0.5; float av = abs(v) * 2.0;
float rib = step(av, 0.05);
// leaflets: thin blades angled toward the tip, separated by gaps; ragged ends near the edge
float s = frac(u * 46.0 - av * 1.6);
float blade = step(s, 0.62);
float tipcut = step(av, 0.92 - 0.25 * frac(sin(floor(u * 46.0 - av * 1.6) * 91.7) * 437.5));
float base = step(0.06, u);
return max(rib * step(u, 0.97), blade * tipcut * base);""", F1, ["UV"], -500, 0)
    mel.connect_material_expressions(uv, "", mask, "UV")
    col = custom(m, "struct PL {" + COMMON + """float3 Run(float2 UV, float3 WP){ float v = abs(UV.y - 0.5) * 2.0;
  float3 g = lerp(float3(0.045, 0.09, 0.025), float3(0.09, 0.14, 0.035), FBM(WP / 90.0));
  g = lerp(g, float3(0.12, 0.13, 0.05), smoothstep(0.85, 1.0, UV.x) * 0.6);   // dry yellowed tips
  return lerp(g * 1.25, g, v); } }; PL pl; return pl.Run(UV, WP);""", F3, ["UV", "WP"], -500, 200)
    mel.connect_material_expressions(uv, "", col, "UV"); mel.connect_material_expressions(wp, "", col, "WP")
    mel.connect_material_property(mask, "", MP.MP_OPACITY_MASK)
    mel.connect_material_property(col, "", MP.MP_BASE_COLOR)
    mel.connect_material_property(const(m, (0.07, 0.11, 0.02), -500, 380), "", MP.MP_SUBSURFACE_COLOR)
    mel.connect_material_property(const(m, 0.55, -500, 460), "", MP.MP_ROUGHNESS)
    done(m, path)

def palm_trunk():
    """Palm trunk: grey-brown bark with a woven diamond pattern of old leaf bases (object space, so it bends with the trunk)."""
    m, path = fresh("M2_PalmTrunk")
    lp = C(m, unreal.MaterialExpressionLocalPosition, -900, 0)
    code = "struct PK {" + COMMON + """float3 Run(float3 P){ float ang = atan2(P.y, P.x) / 6.2831 * 14.0; float z = P.z / 14.0;
  float d1 = frac(ang + z), d2 = frac(ang - z);
  float ridge = smoothstep(0.0, 0.18, min(min(d1, 1.0 - d1), min(d2, 1.0 - d2)));
  float3 bark = lerp(float3(0.13, 0.11, 0.085), float3(0.3, 0.26, 0.2), ridge);
  return bark * lerp(0.8, 1.15, FBM(P / 20.0)); } }; PK pk; return pk.Run(P);"""
    c = custom(m, code, F3, ["P"], -500, 0); mel.connect_material_expressions(lp, "", c, "P")
    mel.connect_material_property(c, "", MP.MP_BASE_COLOR)
    mel.connect_material_property(const(m, 0.85, -500, 200), "", MP.MP_ROUGHNESS)
    done(m, path)

def terrazzo():
    m, path = fresh("M2_Terrazzo")
    src = inputs(m)
    code = "struct PZ {" + COMMON + """float3 Run(float3 WP, float3 N, float FP, float TM){ float3 an = abs(N);
  float2 uv = an.z > max(an.x, an.y) ? WP.xy : (an.x > an.y ? WP.yz : WP.xz);
  float3 c = float3(0.42, 0.42, 0.41);
  float a = Vor(uv / 0.9, 0.0); float h = H21(floor(uv / 0.9));
  float chip = 1.0 - smoothstep(0.15, 0.35, a);
  float3 chipc = h < 0.45 ? float3(0.12, 0.12, 0.12) : (h < 0.8 ? float3(0.75, 0.75, 0.72) : float3(0.3, 0.29, 0.27));
  c = lerp(c, chipc, chip * 0.85);
  return c * lerp(0.9, 1.08, FBM(float3(uv / 30.0, 0.0))); } }; PZ pz; return pz.Run(WP, N, FP, TM);"""
    c = custom(m, code, F3, list(src), -350, 0); wire(src, c)
    mel.connect_material_property(c, "", MP.MP_BASE_COLOR)
    mel.connect_material_property(const(m, 0.55, -350, 200), "", MP.MP_ROUGHNESS)
    done(m, path)

def sky_gradient(name, zenith, horizon, below, sharp=0.35):
    """Unlit sky dome colour from the view elevation (for a big inverted sphere)."""
    m, path = fresh(name, shading=unreal.MaterialShadingModel.MSM_UNLIT, two_sided=True)
    for prop, val in (("use_translucency_vertex_fog", False),):
        try: m.set_editor_property(prop, val)
        except Exception: pass
    wp = C(m, unreal.MaterialExpressionWorldPosition, -900, 0); cp = C(m, unreal.MaterialExpressionCameraPositionWS, -900, 150)
    c = custom(m, """float3 d = normalize(WP - CP); float e = d.z;
float3 up = lerp(float3(%f, %f, %f), float3(%f, %f, %f), pow(saturate(e / 0.9), %f));
float3 dn = float3(%f, %f, %f);
return e >= 0.0 ? up : lerp(float3(%f, %f, %f), dn, saturate(-e * 20.0));""" % (horizon + zenith + (sharp,) + below + horizon), F3, ["WP", "CP"], -500, 0)
    mel.connect_material_expressions(wp, "", c, "WP"); mel.connect_material_expressions(cp, "", c, "CP")
    mel.connect_material_property(c, "", MP.MP_EMISSIVE_COLOR)
    done(m, path)
# ---------------- Night Spa (black glass mosaic, black stone, blue light)
tile_mat("M2_SpaMosaic", 2.5, 2.5, [(5, (0.008, 0.008, 0.010)), (3, (0.013, 0.013, 0.016)), (2, (0.02, 0.02, 0.024)), (0.15, (0.05, 0.05, 0.056))], (0.02, 0.02, 0.022), gw=0.2, rough=(0.08, 0.5), spec=0.6, vary=0.15)
tile_mat("M2_SpaStone", 60.0, 60.0, [(1, (0.016, 0.016, 0.018))], (0.01, 0.01, 0.01), gw=0.3, rough=(0.18, 0.5), spec=0.5, vary=0.2)
tile_mat("M2_SpaPoolTile", 2.5, 2.5, [(3, (0.16, 0.21, 0.27)), (2, (0.2, 0.26, 0.33)), (1, (0.12, 0.17, 0.24))], (0.22, 0.26, 0.3), gw=0.2, rough=(0.1, 0.5), caustic=1.2, cau_col=(0.6, 0.85, 1.0), waterz=-15.5)
water("M2_SpaWater", (0.03, 0.017, 0.011), (0.10, 0.17, 0.22), sheen=(0.35, 0.42, 0.5), sheen_k=0.6)
foam("M2_SpaFoam", 4.0, milky=True)
water_sheet("M2_SpaSheet", 4.0)
emissive("M2_LEDWarm", (14.0, 8.0, 3.2))
emissive("M2_SpaBlueLight", (0.6, 2.6, 9.0))
emissive("M2_LEDGreen", (0.2, 5.0, 0.6)); emissive("M2_LEDRed", (5.0, 0.2, 0.6))
emissive("M2_WallWash", (5.0, 5.2, 5.6))
plain("M2_Steel", (0.82, 0.82, 0.84), 0.18, metal=1.0)
plain("M2_LoungerWood", (0.09, 0.055, 0.035), 0.5, noise=0.2)
plain("M2_Cushion", (0.55, 0.52, 0.47), 0.9)
water_sheet(); foam()
# ---------------- Ocean Pool (blue tile, pink coping, open sea)
tile_mat("M2_OceanPoolTile", 25.0, 25.0, [(1, (0.17, 0.21, 0.62))], (0.27, 0.29, 0.66), gw=0.8, rough=(0.2, 0.6), caustic=1.6, cau_col=(1.0, 0.5, 1.0), waterz=-6.0, vary=0.03)
plain("M2_PinkCoping", (0.95, 0.38, 0.72), 0.8, spec=0.3)   # matte: glossy coping threw sun glare under the loungers
plain("M2_ChairWhite", (0.55, 0.6, 0.72), 0.45)
water("M2_OceanPoolWater", (0.014, 0.0095, 0.0026), (0.10, 0.06, 0.22), sheen=(0.5, 0.48, 1.0), sheen_k=1.0, ripple=0.09, refl=(0.22, 0.34, 1.15))
ocean()
sky_gradient("M2_SkyOcean", (0.006, 0.02, 0.28), (0.20, 0.36, 0.85), (0.01, 0.03, 0.12), 0.30)
# ---------------- Lap Hall (taupe plaster, limestone, aqua mosaic, terrazzo)
plain("M2_PlasterTaupe", (0.34, 0.34, 0.335), 0.92, noise=0.04)
plain("M2_PlasterWhite", (0.80, 0.80, 0.78), 0.9, noise=0.03)
tile_mat("M2_Limestone", 60.0, 60.0, [(1, (0.60, 0.55, 0.47))], (0.55, 0.5, 0.43), gw=0.2, rough=(0.5, 0.65), vary=0.04)
tile_mat("M2_LapTile", 2.5, 2.5, [(3, (0.40, 0.66, 0.64)), (2, (0.33, 0.6, 0.6)), (1, (0.5, 0.74, 0.72))], (0.6, 0.7, 0.68), gw=0.2, rough=(0.12, 0.5), caustic=1.0, cau_col=(1, 1, 1), waterz=-12.0)
water("M2_LapWater", (0.016, 0.0040, 0.0050), (0.05, 0.42, 0.40), sheen=(0.85, 1.0, 1.0), sheen_k=0.8, ripple=0.05)
emissive("M2_DownLight", (40.0, 39.0, 37.0))
emissive("M2_EndGlow", (1.4, 2.6, 3.6))
terrazzo()
# ---------------- Palm River (white tile, blue mosaic planters, palms)
tile_mat("M2_BlueMosaic", 8.0, 8.0, [(3, (0.01, 0.04, 0.4)), (2, (0.05, 0.2, 0.62)), (2, (0.3, 0.55, 0.8)), (3, (0.82, 0.85, 0.86))], (0.7, 0.72, 0.72), gw=0.35, rough=(0.1, 0.55), vary=0.04)
tile_mat("M2_RiverMosaic", 2.5, 2.5, [(3, (0.03, 0.18, 0.3)), (3, (0.07, 0.35, 0.45)), (2, (0.02, 0.07, 0.22)), (1, (0.25, 0.55, 0.6))], (0.4, 0.5, 0.52), gw=0.2, rough=(0.12, 0.5), caustic=1.3, cau_col=(1.0, 1.0, 0.9), waterz=-15.5, vary=0.05)
water("M2_RiverWater", (0.011, 0.0018, 0.0035), (0.01, 0.09, 0.08))
plain("M2_TubeBlue", (0.04, 0.32, 0.85), 0.25, spec=0.6)
plain("M2_Soil", (0.06, 0.045, 0.03), 1.0, noise=0.3)
tile_mat("M2_WhiteTile", 12.0, 12.0, [(1, (0.80, 0.80, 0.78))], (0.62, 0.64, 0.64), gw=0.5, rough=(0.15, 0.5), spec=0.5, vary=0.03)
emissive("M2_SkyPane", (5.0, 4.2, 3.0))
palm_leaf(); palm_trunk()
print("pool2 materials done")