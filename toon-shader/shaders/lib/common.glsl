// Shared helpers.

// Step a 0..1 value into `n` flat bands, with a thin soft edge so the
// steps don't shimmer.
float toonBand(float x, float n) {
	float t = clamp(x, 0.0, 1.0) * n;
	float f = floor(t);
	float edge = BAND_SOFTNESS * n;
	float s = edge > 0.0 ? smoothstep(1.0 - edge, 1.0, fract(t)) : 0.0;
	return min((f + s) / n, 1.0);
}

// Shadow-map distortion: more resolution near the player.
vec3 distortShadow(vec3 p) {
	float f = length(p.xy) * 0.9 + 0.1;
	return vec3(p.xy / f, p.z * 0.5);
}

float luminance(vec3 c) {
	return dot(c, vec3(0.2126, 0.7152, 0.0722));
}
