// Composite: cel lighting, cartoon shadows, rim light, ink outlines, fog.

#include "/lib/settings.glsl"
#include "/lib/common.glsl"

/*
const int colortex0Format = RGBA16F;
const int colortex2Format = RGBA16;
const int colortex3Format = RGBA8;
const bool shadowHardwareFiltering = false;
*/

uniform sampler2D colortex0;
uniform sampler2D colortex2;
uniform sampler2D colortex3;
uniform sampler2D depthtex0;
uniform sampler2D shadowtex0;

uniform mat4 gbufferProjectionInverse;
uniform mat4 gbufferModelViewInverse;
uniform mat4 shadowModelView;
uniform mat4 shadowProjection;

uniform vec3 shadowLightPosition;
uniform vec3 sunPosition;
uniform vec3 upPosition;
uniform vec3 skyColor;
uniform vec3 fogColor;
uniform float rainStrength;
uniform float nightVision;
uniform float near;
uniform float far;
uniform float viewWidth;
uniform float viewHeight;
uniform int isEyeInWater;

varying vec2 texcoord;

float linearDepth(float d) {
	return (2.0 * near * far) / (far + near - (d * 2.0 - 1.0) * (far - near));
}

vec3 viewPosAt(vec2 uv, float d) {
	vec4 p = gbufferProjectionInverse * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0);
	return p.xyz / p.w;
}

vec3 normalAt(vec2 uv) {
	vec3 n = texture2D(colortex2, uv).xyz;
	return dot(n, n) < 0.01 ? vec3(0.0) : normalize(n * 2.0 - 1.0);
}

#if defined SHADOWS && !defined NO_SKY_LIGHT
float shadowAt(vec3 viewPos, vec3 n, float NdotL) {
	vec3 playerPos = (gbufferModelViewInverse * vec4(viewPos, 1.0)).xyz;
	vec3 worldN = mat3(gbufferModelViewInverse) * n;
	float dist = length(playerPos);
	// Normal offset keeps surfaces from shadowing themselves.
	playerPos += worldN * (0.05 + dist * 0.004);

	vec3 sp = (shadowProjection * (shadowModelView * vec4(playerPos, 1.0))).xyz;
	sp = distortShadow(sp) * 0.5 + 0.5;
	if (any(lessThan(sp, vec3(0.0))) || any(greaterThan(sp, vec3(1.0)))) return 1.0;

	float lit = step(sp.z - 0.0004, texture2D(shadowtex0, sp.xy).r);
	// Fade out at the edge of the shadow distance.
	float fade = smoothstep(shadowDistance * 0.8, shadowDistance, dist);
	return mix(lit, 1.0, fade);
}
#endif

void main() {
	vec3 albedo = texture2D(colortex0, texcoord).rgb;
	vec3 n = normalAt(texcoord);

	if (dot(n, n) < 0.5) {
		// Sky, sun, moon, stars: no lighting.
		/* DRAWBUFFERS:0 */
		gl_FragData[0] = vec4(albedo, 1.0);
		return;
	}

	float depth = texture2D(depthtex0, texcoord).r;
	bool isHand = depth < 0.56;
	vec3 viewPos = viewPosAt(texcoord, depth);
	vec3 viewDir = normalize(-viewPos);
	vec3 lm = texture2D(colortex3, texcoord).rgb; // block, sky, ao

	// --- Time of day --------------------------------------------------
	float sunUp = dot(normalize(sunPosition), normalize(upPosition));
	float day = smoothstep(-0.12, 0.12, sunUp);
	float sunset = clamp(1.0 - abs(sunUp) * 3.0, 0.0, 1.0);

	vec3 sunCol  = mix(vec3(1.0, 0.95, 0.85), vec3(1.0, 0.6, 0.35), sunset);
	vec3 moonCol = vec3(0.30, 0.38, 0.60);
	vec3 lightCol = mix(moonCol, sunCol, day) * (1.0 - rainStrength * 0.7);

	vec3 ambientCol = mix(vec3(0.10, 0.12, 0.20), mix(vec3(0.55, 0.62, 0.78), skyColor, 0.4), day);
	vec3 torchCol = vec3(1.0, 0.72, 0.42);

	// --- Cel lighting -------------------------------------------------
	vec3 L = normalize(shadowLightPosition);
	float NdotL = dot(n, L);
	float skyLight = toonBand(lm.y, float(LIGHT_BANDS));
	float blockLight = toonBand(lm.x * lm.x * 1.1, float(LIGHT_BANDS));

	#ifdef NO_SKY_LIGHT
	vec3 light = vec3(0.45, 0.38, 0.40);
	#else
	float shadow = 1.0;
	#ifdef SHADOWS
	if (!isHand && NdotL > 0.0) shadow = shadowAt(viewPos, n, NdotL);
	#endif
	float direct = toonBand(max(NdotL, 0.0) * 1.3, float(LIGHT_BANDS - 1)) * shadow;
	direct *= smoothstep(0.55, 0.85, lm.y); // no sun in caves

	vec3 light = ambientCol * (0.35 + 0.65 * skyLight) * skyLight
	           + lightCol * direct;

	#ifdef RIM_LIGHT
	float rim = smoothstep(0.62, 0.68, 1.0 - max(dot(n, viewDir), 0.0));
	light += lightCol * rim * RIM_STRENGTH * step(0.0, NdotL) * shadow * skyLight;
	#endif
	#endif

	light += torchCol * blockLight * 1.1;
	light *= lm.z; // flat ambient occlusion
	light = max(light, vec3(0.06 + nightVision * 0.5));

	vec3 color = albedo * light;

	// --- Ink outlines -------------------------------------------------
	#ifdef OUTLINES
	vec2 px = OUTLINE_WIDTH / vec2(viewWidth, viewHeight);
	float ld = linearDepth(depth);
	float edge = 0.0;
	vec2 offs[4];
	offs[0] = vec2( px.x, 0.0);
	offs[1] = vec2(-px.x, 0.0);
	offs[2] = vec2(0.0,  px.y);
	offs[3] = vec2(0.0, -px.y);
	for (int i = 0; i < 4; i++) {
		vec2 uv = texcoord + offs[i];
		float nd = linearDepth(texture2D(depthtex0, uv).r);
		// Only the nearer side of a depth jump gets the line.
		float dEdge = (nd - ld) / ld * 6.0 * OUTLINE_DEPTH_SENSITIVITY;
		vec3 nn = normalAt(uv);
		float nEdge = dot(nn, nn) < 0.5 ? 0.0 : (1.0 - dot(n, nn)) * 2.0 * OUTLINE_NORMAL_SENSITIVITY;
		edge = max(edge, max(dEdge, nEdge));
	}
	edge = smoothstep(0.35, 0.6, edge);
	edge *= 1.0 - smoothstep(far * 0.5, far * 0.9, ld); // calm the distance
	color = mix(color, albedo * OUTLINE_DARKNESS, edge);
	#endif

	// --- Fog ----------------------------------------------------------
	float dist = length(viewPos);
	float fog;
	vec3 fogCol = fogColor;
	if (isEyeInWater == 1) {
		fog = 1.0 - exp(-dist * 0.06);
		fogCol = fogColor * 0.8;
	} else if (isEyeInWater == 2) {
		fog = 1.0 - exp(-dist * 0.9);
	} else {
		fog = smoothstep(far * 0.55, far, dist);
	}
	color = mix(color, fogCol, clamp(fog, 0.0, 1.0));

	/* DRAWBUFFERS:0 */
	gl_FragData[0] = vec4(color, 1.0);
}
