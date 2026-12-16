// composite2: soft dreamy glow from blurred mip levels.
#include "/lib/settings.glsl"

const bool colortex0MipmapEnabled = true;

uniform sampler2D colortex0;
uniform float viewWidth;
uniform float viewHeight;

varying vec2 texcoord;

void main() {
	vec2 px = 1.0 / vec2(viewWidth, viewHeight);
	vec3 glow = vec3(0.0);
	float total = 0.0;
	for (int lod = 3; lod <= 6; lod++) {
		float r = exp2(float(lod)) * 0.75;
		float w = 1.0 / float(lod - 2);
		vec3 s = texture2D(colortex0, texcoord + vec2( r,  r) * px, float(lod)).rgb
		       + texture2D(colortex0, texcoord + vec2(-r,  r) * px, float(lod)).rgb
		       + texture2D(colortex0, texcoord + vec2( r, -r) * px, float(lod)).rgb
		       + texture2D(colortex0, texcoord + vec2(-r, -r) * px, float(lod)).rgb;
		glow += s * 0.25 * w;
		total += w;
	}
	glow /= total;
	/* DRAWBUFFERS:6 */
	gl_FragData[0] = vec4(glow, 1.0);
}
