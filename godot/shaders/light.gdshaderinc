// Additive colours are picked by eye (sRGB, as in the old game) and turned into light here.
vec3 as_light(vec3 srgb) {
	return pow(max(srgb, vec3(0.0)), vec3(2.2));
}

float value_hash(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

float value_noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(value_hash(i), value_hash(i + vec2(1.0, 0.0)), u.x),
			mix(value_hash(i + vec2(0.0, 1.0)), value_hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
