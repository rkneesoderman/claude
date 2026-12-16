attribute vec4 mc_Entity;

uniform mat4 gbufferModelViewInverse;
uniform vec3 cameraPosition;

varying vec2 texcoord;
varying vec2 lmcoord;
varying vec4 glcolor;
varying vec3 normal;
varying vec3 worldPos;
varying vec3 worldNormal;
varying float blockId;

void main() {
	vec4 viewPos = gl_ModelViewMatrix * gl_Vertex;
	gl_Position = gl_ProjectionMatrix * viewPos;
	worldPos = (gbufferModelViewInverse * viewPos).xyz + cameraPosition;

	texcoord = (gl_TextureMatrix[0] * gl_MultiTexCoord0).xy;
	lmcoord  = (gl_TextureMatrix[1] * gl_MultiTexCoord1).xy;
	glcolor  = gl_Color;

	vec3 n = gl_NormalMatrix * gl_Normal;
	normal = dot(n, n) > 1e-4 ? normalize(n) : vec3(0.0, 0.0, 1.0);
	worldNormal = mat3(gbufferModelViewInverse) * normal;

	#if defined TERRAIN || defined WATER
	blockId = mc_Entity.x;
	#else
	blockId = 0.0;
	#endif

	#ifdef CLOUDS
	lmcoord = vec2(0.0, 1.0);
	#endif
}
