// final: glow, overexposure, chromatic aberration, vignette, grain.
#include "/lib/settings.glsl"
#include "/lib/common.glsl"

uniform sampler2D colortex0;
uniform sampler2D colortex6;
uniform float frameTimeCounter;
uniform float viewWidth;
uniform float viewHeight;

varying vec2 texcoord;

vec3 sceneAt(vec2 uv) {
	vec3 c = texture2D(colortex0, uv).rgb;
	vec3 g = texture2D(colortex6, uv).rgb;
	return c + max(g - 0.55, 0.0) * BLOOM * 1.6 + g * BLOOM * 0.12;
}

void main() {
	vec2 fromCenter = texcoord - 0.5;
	vec2 ca = fromCenter * dot(fromCenter, fromCenter) * 0.012 * CHROMATIC_ABERRATION;
	vec3 color = vec3(sceneAt(texcoord + ca).r, sceneAt(texcoord).g, sceneAt(texcoord - ca).b);

	// Overexposed, washed-out camera look.
	color *= 1.08;
	color = 1.0 - exp(-color * 1.35);
	color = mix(vec3(luminance(color)), color, 0.9);
	color = color * 0.94 + vec3(0.03, 0.05, 0.05); // lifted, slightly cyan blacks

	color *= 1.0 - VIGNETTE * smoothstep(0.25, 0.85, length(fromCenter * vec2(viewWidth / viewHeight, 1.0)));

	float n = hash12(gl_FragCoord.xy + fract(frameTimeCounter * 7.13) * 400.0) - 0.5;
	color += n * 0.05 * GRAIN;

	gl_FragData[0] = vec4(clamp(color, 0.0, 1.0), 1.0);
}
