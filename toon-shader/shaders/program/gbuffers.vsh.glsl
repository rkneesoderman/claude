// Shared vertex shader for every gbuffers program.

varying vec2 texcoord;
varying vec2 lmcoord;
varying vec4 glcolor;
varying vec3 normal;

void main() {
	gl_Position = ftransform();
	texcoord = (gl_TextureMatrix[0] * gl_MultiTexCoord0).xy;
	lmcoord  = (gl_TextureMatrix[1] * gl_MultiTexCoord1).xy;
	glcolor  = gl_Color;

	vec3 n = gl_NormalMatrix * gl_Normal;
	// Particles and some lines have no normal: face the camera instead.
	normal = dot(n, n) > 1e-4 ? normalize(n) : vec3(0.0, 0.0, 1.0);

	#ifdef CLOUDS
	lmcoord = vec2(0.0, 1.0);
	#endif
}
