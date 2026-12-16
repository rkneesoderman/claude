// Opaque geometry stores albedo / normal / lightmap+material; composite lights it.
//   colortex0 albedo, colortex2 view normal (0 = unlit), colortex3 (block, sky, material)
// Translucent geometry (WATER) writes its own buffers instead:
//   colortex4 glass colour (or water lightmap), colortex5 normal + kind (1 water, 0.5 glass)

#include "/lib/settings.glsl"
#include "/lib/common.glsl"

uniform sampler2D texture;
uniform vec4 entityColor;
uniform mat4 gbufferModelView;
uniform float frameTimeCounter;

varying vec2 texcoord;
varying vec2 lmcoord;
varying vec4 glcolor;
varying vec3 normal;
varying vec3 worldPos;
varying vec3 worldNormal;
varying float blockId;

void main() {
	#ifdef NO_TEXTURE
	vec4 albedo = glcolor;
	#else
	vec4 albedo = texture2D(texture, texcoord) * glcolor;
	#endif

	#ifdef ENTITY
	albedo.rgb = mix(albedo.rgb, entityColor.rgb, entityColor.a);
	#endif

	vec2 lm = clamp((lmcoord - 1.0 / 32.0) * (16.0 / 15.0), 0.0, 1.0);

	#ifdef WATER
	bool isWater = abs(blockId - 10002.0) < 0.5;
	if (!isWater && albedo.a < 0.02) discard;
	vec3 n = normal;
	if (isWater && worldNormal.y > 0.5) {
		float t = frameTimeCounter;
		vec2 p = worldPos.xz;
		float e = 0.05;
		float h  = waveHeight(p, t);
		float hx = waveHeight(p + vec2(e, 0.0), t);
		float hz = waveHeight(p + vec2(0.0, e), t);
		vec3 wn = normalize(vec3(-(hx - h) / e, 1.0, -(hz - h) / e) * vec3(0.06 * WATER_WAVES, 1.0, 0.06 * WATER_WAVES));
		n = normalize(mat3(gbufferModelView) * wn);
	}
	/* DRAWBUFFERS:45 */
	gl_FragData[0] = isWater ? vec4(lm, 0.0, 1.0) : albedo;
	gl_FragData[1] = vec4(n * 0.5 + 0.5, isWater ? 1.0 : 0.5);
	#else

	if (albedo.a < 0.1) discard;

	float material = 0.0;
	#if defined TERRAIN && defined TILES
	if (abs(blockId - 10001.0) < 0.5) {
		material = 1.0;
		// Whiten towards clean pool tile, then cut a grout grid in world space.
		albedo.rgb = mix(albedo.rgb, vec3(0.94, 0.97, 0.97) * glcolor.rgb, 0.75);
		vec3 a = abs(worldNormal);
		vec2 uv = a.y > 0.5 ? worldPos.xz : (a.x > 0.5 ? worldPos.zy : worldPos.xy);
		vec2 g = abs(fract(uv * float(TILES_PER_BLOCK) + 0.5) - 0.5);
		float grout = 1.0 - smoothstep(GROUT_WIDTH * 0.5, GROUT_WIDTH * 0.5 + 0.02, min(g.x, g.y));
		albedo.rgb = mix(albedo.rgb, vec3(0.62, 0.70, 0.70) * glcolor.rgb, grout);
		material = grout > 0.5 ? 0.0 : 1.0;
	}
	#endif

	#ifdef COLOR_ONLY
	/* DRAWBUFFERS:0 */
	gl_FragData[0] = albedo;
	#else
	/* DRAWBUFFERS:023 */
	gl_FragData[0] = albedo;
	#ifdef UNLIT
	gl_FragData[1] = vec4(0.0, 0.0, 0.0, 1.0);
	#else
	gl_FragData[1] = vec4(normalize(normal) * 0.5 + 0.5, 1.0);
	#endif
	gl_FragData[2] = vec4(lm, material, 1.0);
	#endif
	#endif
}
