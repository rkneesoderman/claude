#define WATER_TINT vec3(0.35, 0.92, 0.95)
#define WATER_ABSORB vec3(0.28, 0.055, 0.045)

float luminance(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

float hash12(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * 0.1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}

// Height of the water surface waves at world position p.
float waveHeight(vec2 p, float t) {
	return sin(p.x * 1.3 + t * 1.1) * 0.50
	     + sin(p.y * 1.7 - t * 0.9) * 0.40
	     + sin((p.x + p.y) * 2.3 + t * 1.7) * 0.25
	     + sin((p.x - p.y) * 3.1 - t * 2.1) * 0.15
	     + sin((p.x * 0.7 - p.y * 1.9) * 4.7 + t * 2.6) * 0.08;
}

// Tileable rippling caustic pattern; uv repeats every 1.0.
float caustics(vec2 uv, float time) {
	vec2 p = mod(uv * 6.28318, 6.28318) - 250.0;
	vec2 i = p;
	float c = 1.0;
	float inten = 0.005;
	for (int n = 0; n < 4; n++) {
		float t = time * (1.0 - (3.5 / float(n + 1)));
		i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
		c += 1.0 / length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten)));
	}
	c /= 4.0;
	c = 1.17 - pow(c, 1.4);
	return clamp(pow(abs(c), 8.0), 0.0, 3.0);
}
