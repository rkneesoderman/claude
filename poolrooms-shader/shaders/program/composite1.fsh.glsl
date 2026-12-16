// composite1: water (refraction, absorption, reflection), glass, glossy tiles, haze.
#include "/lib/settings.glsl"
#include "/lib/common.glsl"

uniform sampler2D colortex0;
uniform sampler2D colortex2;
uniform sampler2D colortex3;
uniform sampler2D colortex4;
uniform sampler2D colortex5;
uniform sampler2D depthtex0;
uniform sampler2D depthtex1;

uniform mat4 gbufferProjection;
uniform mat4 gbufferProjectionInverse;
uniform mat4 gbufferModelViewInverse;
uniform vec3 upPosition;
uniform vec3 skyColor;
uniform vec3 fogColor;
uniform float near;
uniform float far;
uniform int isEyeInWater;

varying vec2 texcoord;

vec3 viewPosAt(vec2 uv, float d) {
	vec4 p = gbufferProjectionInverse * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0);
	return p.xyz / p.w;
}

vec3 skyGuess(vec3 dir, float skyLight) {
	float up = dot(dir, normalize(upPosition));
	vec3 horizon = mix(fogColor, vec3(0.92, 0.98, 1.0), 0.6);
	vec3 sky = mix(horizon, skyColor * 1.1, smoothstep(-0.05, 0.6, up));
	// Indoors there is no sky: reflect the bright pale room instead.
	return mix(vec3(0.85, 0.95, 0.95) * INDOOR_LIGHT * BRIGHTNESS, sky, skyLight);
}

vec3 reflection(vec3 vpos, vec3 n, float skyLight) {
	vec3 r = normalize(reflect(normalize(vpos), n));
	vec3 miss = skyGuess(r, skyLight);
	#ifdef REFLECTIONS
	float stepLen = 0.15 + length(vpos) * 0.02;
	vec3 p = vpos + n * 0.05;
	for (int i = 0; i < SSR_STEPS; i++) {
		p += r * stepLen;
		stepLen *= 1.18;
		vec4 cp = gbufferProjection * vec4(p, 1.0);
		if (cp.w <= 0.0) break;
		vec3 sp = cp.xyz / cp.w * 0.5 + 0.5;
		if (any(lessThan(sp.xy, vec2(0.0))) || any(greaterThan(sp.xy, vec2(1.0)))) break;
		float sceneD = texture2D(depthtex1, sp.xy).r;
		if (sceneD >= 1.0) continue;
		float sceneZ = viewPosAt(sp.xy, sceneD).z;
		float diff = sceneZ - p.z; // > 0: ray went behind the surface
		if (diff > 0.0 && diff < stepLen * 2.0 + 0.3) {
			// A few bisection steps to sharpen the hit.
			vec3 a = p - r * stepLen, b = p;
			for (int j = 0; j < 4; j++) {
				vec3 m = (a + b) * 0.5;
				vec4 mc = gbufferProjection * vec4(m, 1.0);
				vec2 muv = mc.xy / mc.w * 0.5 + 0.5;
				if (viewPosAt(muv, texture2D(depthtex1, muv).r).z > m.z) b = m; else a = m;
			}
			vec4 bc = gbufferProjection * vec4(b, 1.0);
			vec2 huv = bc.xy / bc.w * 0.5 + 0.5;
			vec2 edge = smoothstep(0.0, 0.08, huv) * smoothstep(0.0, 0.08, 1.0 - huv);
			return mix(miss, texture2D(colortex0, huv).rgb, edge.x * edge.y);
		}
	}
	#endif
	return miss;
}

float fresnel(vec3 vpos, vec3 n, float f0) {
	float c = clamp(dot(-normalize(vpos), n), 0.0, 1.0);
	return f0 + (1.0 - f0) * pow(1.0 - c, 5.0);
}

void main() {
	vec3 color = texture2D(colortex0, texcoord).rgb;
	float d0 = texture2D(depthtex0, texcoord).r;
	float d1 = texture2D(depthtex1, texcoord).r;
	vec3 vp0 = viewPosAt(texcoord, d0);
	vec3 vp1 = viewPosAt(texcoord, d1);
	vec4 trans = texture2D(colortex5, texcoord);

	// --- Glossy tiles -------------------------------------------------
	vec3 lm = texture2D(colortex3, texcoord).rgb;
	if (lm.z > 0.5 && d1 < 1.0 && TILE_GLOSS > 0.0) {
		vec3 n = normalize(texture2D(colortex2, texcoord).xyz * 2.0 - 1.0);
		float f = fresnel(vp1, n, 0.04) * TILE_GLOSS * 2.0;
		color = mix(color, reflection(vp1, n, lm.y), clamp(f, 0.0, 0.6));
	}

	// --- Water ----------------------------------------------------------
	if (trans.a > 0.75) {
		vec3 n = normalize(trans.xyz * 2.0 - 1.0);
		vec2 wlm = texture2D(colortex4, texcoord).rg;

		// Refraction: bend the view of the floor with the waves.
		vec2 ruv = texcoord + n.xy * 0.025 * WATER_WAVES;
		float rd1 = texture2D(depthtex1, ruv).r;
		if (rd1 < d0 || any(lessThan(ruv, vec2(0.0))) || any(greaterThan(ruv, vec2(1.0)))) { ruv = texcoord; rd1 = d1; }
		vec3 under = texture2D(colortex0, ruv).rgb;

		if (isEyeInWater == 0) {
			float waterDepth = rd1 >= 1.0 ? 8.0 : distance(vp0, viewPosAt(ruv, rd1));
			under *= exp(-waterDepth * WATER_ABSORB / WATER_CLARITY);
			under = mix(under, WATER_TINT * 0.55 * mix(INDOOR_LIGHT, 1.0, wlm.y) * BRIGHTNESS, 1.0 - exp(-waterDepth * 0.12 / WATER_CLARITY));
			float f = fresnel(vp0, n, 0.03);
			color = mix(under, reflection(vp0, n, wlm.y), f);
		} else {
			color = under; // looking up at the surface from below
		}
	} else if (trans.a > 0.25) {
		// Glass, ice, slime... simple tinted blend.
		vec4 glass = texture2D(colortex4, texcoord);
		color = mix(color, glass.rgb * BRIGHTNESS, glass.a);
	}

	// --- Haze -----------------------------------------------------------
	if (d0 < 1.0) {
		float dist = length(vp0);
		vec3 hazeCol = mix(vec3(0.88, 0.97, 0.97) * BRIGHTNESS, fogColor, 0.25);
		float haze;
		if (isEyeInWater == 1) {
			hazeCol = WATER_TINT * 0.45 * BRIGHTNESS;
			haze = 1.0 - exp(-dist * 0.07 / WATER_CLARITY);
		} else if (isEyeInWater == 2) {
			hazeCol = vec3(1.0, 0.35, 0.05);
			haze = 1.0 - exp(-dist * 0.9);
		} else {
			haze = (1.0 - exp(-dist * 0.010 * HAZE)) * 0.85 + smoothstep(far * 0.7, far, dist) * 0.15;
		}
		color = mix(color, hazeCol, clamp(haze, 0.0, 1.0));
	} else if (isEyeInWater == 1) {
		color = mix(color, WATER_TINT * 0.45 * BRIGHTNESS, 0.85);
	}

	/* DRAWBUFFERS:0 */
	gl_FragData[0] = vec4(color, 1.0);
}
