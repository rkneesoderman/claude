// composite: soft liminal lighting for opaque surfaces + caustics under water.
#include "/lib/settings.glsl"
#include "/lib/common.glsl"

/*
const int colortex0Format = RGBA16F;
const int colortex2Format = RGBA16;
const int colortex3Format = RGBA8;
const int colortex4Format = RGBA8;
const int colortex5Format = RGBA16;
const int colortex6Format = RGBA16F;
*/

uniform sampler2D colortex0;
uniform sampler2D colortex2;
uniform sampler2D colortex3;
uniform sampler2D colortex5;
uniform sampler2D depthtex1;

uniform mat4 gbufferProjectionInverse;
uniform mat4 gbufferModelViewInverse;
uniform vec3 cameraPosition;
uniform vec3 sunPosition;
uniform vec3 upPosition;
uniform vec3 shadowLightPosition;
uniform vec3 skyColor;
uniform float frameTimeCounter;
uniform float rainStrength;
uniform float nightVision;
uniform int isEyeInWater;

varying vec2 texcoord;

void main() {
	vec3 albedo = texture2D(colortex0, texcoord).rgb;
	vec3 nraw = texture2D(colortex2, texcoord).xyz;
	if (dot(nraw, nraw) < 0.01) {
		/* DRAWBUFFERS:0 */
		gl_FragData[0] = vec4(albedo, 1.0); // sky, sun, stars
		return;
	}
	vec3 n = normalize(nraw * 2.0 - 1.0);
	vec3 lm = texture2D(colortex3, texcoord).rgb;

	float depth = texture2D(depthtex1, texcoord).r;
	vec4 vp = gbufferProjectionInverse * vec4(vec3(texcoord, depth) * 2.0 - 1.0, 1.0);
	vec3 viewPos = vp.xyz / vp.w;
	vec3 playerPos = (gbufferModelViewInverse * vec4(viewPos, 1.0)).xyz;
	vec3 worldPos = playerPos + cameraPosition;
	vec3 worldN = mat3(gbufferModelViewInverse) * n;

	// Bright, shadowless, slightly cyan light that comes from everywhere.
	float day = smoothstep(-0.12, 0.12, dot(normalize(sunPosition), normalize(upPosition)));
	#ifdef TIMELESS
	float timeLight = 1.0;
	#else
	float timeLight = mix(0.3, 1.0, day);
	#endif

	vec3 ambient = vec3(0.93, 1.0, 1.0) * BRIGHTNESS * timeLight;
	ambient *= 0.82 + 0.18 * (worldN.y * 0.5 + 0.5); // tops slightly brighter
	vec3 light = ambient * mix(INDOOR_LIGHT, 1.0, lm.y);
	light += vec3(1.0, 0.95, 0.85) * max(dot(n, normalize(shadowLightPosition)), 0.0) * SUN_STRENGTH * lm.y * day * (1.0 - rainStrength);
	light += vec3(1.0, 0.92, 0.8) * pow(lm.x, 3.0) * 0.6;
	light = max(light, vec3(0.12 + nightVision));

	vec3 color = albedo * light;

	// Caustics on anything under water.
	#ifdef CAUSTICS
	bool underWater = texture2D(colortex5, texcoord).a > 0.75 || isEyeInWater == 1;
	if (underWater) {
		vec2 cuv = abs(worldN.y) > 0.5 ? worldPos.xz : vec2(worldPos.x + worldPos.z, worldPos.y);
		float c = caustics(cuv * 0.22, frameTimeCounter * 0.6);
		float c2 = caustics(cuv * 0.22 + 0.37, frameTimeCounter * 0.6 + 1.7);
		float facing = abs(worldN.y) > 0.5 ? 1.0 : 0.55;
		color += albedo * vec3(0.75, 1.0, 1.0) * (c * 0.7 + c2 * 0.3) * CAUSTIC_STRENGTH * facing * mix(INDOOR_LIGHT, 1.0, lm.y);
	}
	#endif

	/* DRAWBUFFERS:0 */
	gl_FragData[0] = vec4(color, 1.0);
}
