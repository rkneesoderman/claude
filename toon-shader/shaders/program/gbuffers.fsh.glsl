// Shared fragment shader for every gbuffers program.
//
// Lit geometry stores its unlit colour, normal and lightmap; the
// composite pass does all the cel lighting and outlines afterwards.
//
//   colortex0  albedo
//   colortex2  view-space normal (0,0,0 = unlit, e.g. sky)
//   colortex3  block light, sky light, ambient occlusion

#include "/lib/settings.glsl"

uniform sampler2D texture;
uniform vec4 entityColor;

varying vec2 texcoord;
varying vec2 lmcoord;
varying vec4 glcolor;
varying vec3 normal;

void main() {
	#ifdef NO_TEXTURE
	vec4 albedo = glcolor;
	#else
	vec4 albedo = texture2D(texture, texcoord);
	#endif

	float ao = 1.0;
	#ifdef TERRAIN
	// separateAo=true puts vanilla AO in the vertex alpha.
	albedo.rgb *= glcolor.rgb;
	ao = glcolor.a;
	#ifdef FLAT_AO
	ao = mix(0.72, 1.0, smoothstep(0.62, 0.68, ao));
	#endif
	#elif !defined NO_TEXTURE
	albedo *= glcolor;
	#endif

	#ifdef ENTITY
	albedo.rgb = mix(albedo.rgb, entityColor.rgb, entityColor.a); // hurt flash
	#endif

	if (albedo.a < 0.1) discard;

	#ifdef COLOR_ONLY
	/* DRAWBUFFERS:0 */
	gl_FragData[0] = albedo;
	#else
	vec2 lm = clamp((lmcoord - 1.0 / 32.0) * (16.0 / 15.0), 0.0, 1.0);

	/* DRAWBUFFERS:023 */
	gl_FragData[0] = albedo;
	#ifdef UNLIT
	gl_FragData[1] = vec4(0.0, 0.0, 0.0, 1.0);
	#else
	gl_FragData[1] = vec4(normalize(normal) * 0.5 + 0.5, 1.0);
	#endif
	gl_FragData[2] = vec4(lm, ao, 1.0);
	#endif
}
