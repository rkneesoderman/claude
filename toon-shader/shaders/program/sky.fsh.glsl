// Sky: a stepped gradient between the sky colour and the horizon fog.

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
		vec3 dir = normalize(p.xyz / p.w);
		float up = dot(dir, gbufferModelView[1].xyz);
		float t = clamp(up * 2.2 + 0.08, 0.0, 1.0);
		#ifdef CEL_SKY
		t = floor(t * float(SKY_BANDS) + 0.5) / float(SKY_BANDS);
		#endif
		color = mix(fogColor, skyColor, t);
	}
	/* DRAWBUFFERS:0 */
	gl_FragData[0] = vec4(color, 1.0);
}
