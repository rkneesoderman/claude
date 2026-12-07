"""Volumetric steam for Jigokudani: M3_SteamVol, a Volume-domain material for HeterogeneousVolume actors.
The steam is real ray-marched volume (lit by the sun, self-shadowed), not camera cards: rising, swirling noise that
thins out towards the top and the sides of its box. Run inside the Unreal Editor (Python)."""
import unreal
_P = r"C:\Users\gusse\Documents\Unreal Projects\TheGorillooms\Scripts"
exec(open(_P + r"\build_pool2_materials.py", encoding="utf8").read().split("# ---------------- Night Spa")[0])
FOLDER = "/Game/Gorillooms/Materials/Jigoku"

STEAM = """
float3 p = LP / float3(48.0, 48.0, 60.0) - 0.5;  // -0.5..0.5 inside the volume's box (local position is in voxels; every steam volume is 48x48x60)
float h = p.z + 0.5;                             // 0 at the water, 1 at the top
float r = length(p.xy * 2.0);
float3 q = WP / 85.0;
q.z -= T * 0.55;                                 // rising
q.xy += float2(sin(T * 0.21 + WP.z / 300.0), cos(T * 0.17 + WP.z / 260.0)) * 0.35;   // drifting, curling
float3 w = float3(FBM(WP / 240.0 + float3(0, 0, -T * 0.08)), FBM(WP / 240.0 + float3(5.2, 1.3, -T * 0.07)), 0.0);
q += w * 1.8;                                    // domain warp: wisps instead of blobs
float n = FBM(q) * 0.7 + FBM(q * 2.7 + 11.0) * 0.3;
float d = saturate((n - 0.33 - h * 0.15) * 3.0);
d *= smoothstep(0.95, 0.35, r);                   // round column, soft sides
d *= smoothstep(0.0, 0.06, h) * (1.0 - smoothstep(0.35, 1.0, h));   // starts at the surface, fades as it rises
return d * DENS;"""

def steam_volume(name, dens, amb=(0.9, 0.95, 1.02)):
    m, path = fresh(name, blend=unreal.BlendMode.BLEND_ADDITIVE, shading=unreal.MaterialShadingModel.MSM_DEFAULT_LIT)
    m.set_editor_property("material_domain", unreal.MaterialDomain.MD_VOLUME)
    try: m.set_editor_property("used_with_heterogeneous_volumes", True)
    except Exception as e: print("flag", e)
    wp = C(m, unreal.MaterialExpressionWorldPosition, -900, 0)
    lp = C(m, unreal.MaterialExpressionLocalPosition, -900, 120)      # ObjectBounds / ObjectPosition are not available to heterogeneous volumes
    tm = C(m, unreal.MaterialExpressionTime, -900, 360)
    code = "struct PS {" + COMMON + "\nfloat Run(float3 WP, float3 LP, float T) {" + STEAM.replace("DENS", "%f" % dens) + "\n} }; PS ps; return ps.Run(WP, LP, T);"
    c = custom(m, code, F1, ["WP", "LP", "T"], -500, 100)
    for s, k in ((wp, "WP"), (lp, "LP"), (tm, "T")): mel.connect_material_expressions(s, "", c, k)
    ext = custom(m, "return D.xxx;", F3, ["D"], -250, 200); mel.connect_material_expressions(c, "", ext, "D")
    alb = const(m, 0.0, -250, 0)
    col = C(m, unreal.MaterialExpressionConstant3Vector, -250, -100); col.set_editor_property("constant", unreal.LinearColor(0.92, 0.94, 0.96, 1.0))
    mel.connect_material_property(col, "", MP.MP_BASE_COLOR)
    mel.connect_material_property(ext, "", MP.MP_SUBSURFACE_COLOR)      # the Extinction pin of a Volume material
    # heterogeneous volumes get no sky light: an emission that follows the density stands in for the bright overcast sky
    emi = custom(m, "return D * float3(%f, %f, %f);" % amb, F3, ["D"], -250, 320); mel.connect_material_expressions(c, "", emi, "D")
    mel.connect_material_property(emi, "", MP.MP_EMISSIVE_COLOR)
    done(m, path)

steam_volume("M3_SteamVol", 0.28)
steam_volume("M3_SteamVolDense", 0.7)       # the geyser's column
steam_volume("M3_SteamVolLight", 0.12)      # a faint mist over the small pools
RES = (48, 48, 60)    # the voxel grid every steam volume uses (the material assumes it)
print("steam material done")
