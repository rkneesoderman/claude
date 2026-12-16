// Final: saturation, soft tonemap, optional posterize.

#include "/lib/settings.glsl"
#include "/lib/common.glsl"

uniform sampler2D colortex0;
varying vec2 texcoord;

void main() {
	vec3 color = texture2D(colortex0, texcoord).rgb;

	// Gentle roll-off so bright torch light doesn't clip.
	color = color / (1.0 + max(color - 0.85, 0.0));

	float l = luminance(color);
	color = max(mix(vec3(l), color, SATURATION), 0.0);

	#if POSTERIZE_LEVELS > 0
	color = floor(color * float(POSTERIZE_LEVELS) + 0.5) / float(POSTERIZE_LEVELS);
	#endif

	gl_FragData[0] = vec4(clamp(color, 0.0, 1.0), 1.0);
}
