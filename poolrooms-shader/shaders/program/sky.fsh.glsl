// Pale, hazy sky that fades to a bright white horizon.
#include "/lib/settings.glsl"

uniform mat4 gbufferProjectionInverse;
uniform mat4 gbufferModelView;
uniform vec3 skyColor;
uniform vec3 fogColor;
uniform float viewWidth;
uniform float viewHeight;

varying vec4 glcolor;
varying float isStar;

void main() {
	vec3 color;
	if (isStar > 0.5) {
		color = glcolor.rgb;
	} else {
		vec4 p = gbufferProjectionInverse * vec4(gl_FragCoord.xy / vec2(viewWidth, viewHeight) * 2.0 - 1.0, 1.0, 1.0);
		float up = dot(normalize(p.xyz / p.w), gbufferModelView[1].xyz);
		vec3 horizon = mix(fogColor, vec3(0.92, 0.98, 1.0), 0.6);
		color = mix(horizon, skyColor * 1.1, smoothstep(-0.05, 0.6, up));
	}
	/* DRAWBUFFERS:0 */
	gl_FragData[0] = vec4(color, 1.0);
}
