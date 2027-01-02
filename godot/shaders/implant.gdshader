// The prologue out of Fagatka's own eye: what she sees, still blurred, the interference of the
// implant and a cold impulse running down it.
shader_type canvas_item;

uniform sampler2D seen : hint_screen_texture, filter_linear_mipmap, repeat_disable;
uniform float age = 0.0;
uniform float blur = 0.0;
uniform float noise = 0.0;
uniform float pulse = -1.0;

float h(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5);
}

void fragment() {
	float t = floor(age * 24.0);
	vec2 at = SCREEN_UV;
	// Rows that jump sideways
	float row = floor(at.y * 34.0);
	at.x += step(0.86, h(vec2(row, t))) * (h(vec2(row, t + 2.0)) - 0.5) * 0.14 * noise;
	// Her own pulse shakes the picture a little
	at = (at - 0.5) * (1.0 - 0.012 * sin(age * 9.0)) + 0.5;
	float split = 0.0015 + 0.009 * noise;
	float soft = blur * 4.2;
	vec3 c = vec3(textureLod(seen, at + vec2(split, 0.0), soft).r, textureLod(seen, at, soft).g, textureLod(seen, at - vec2(split, 0.0), soft).b);
	c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))) * vec3(1.15, 0.8, 0.82), 0.25 + 0.3 * blur);
	// Lines of the picture, grain, torn bars
	c *= 0.86 + 0.14 * step(0.34, fract(FRAGCOORD.y / 3.0));
	c += (h(floor(FRAGCOORD.xy / 2.0) + t) - 0.5) * (0.05 + 0.2 * noise);
	float bar = step(0.93, h(vec2(row, t + 9.0))) * noise;
	c += mix(vec3(1.0, 0.16, 0.25), vec3(0.15, 0.8, 0.95), step(0.5, h(vec2(row, t + 5.0)))) * bar * 0.45;
	// The cold impulse
	float near = abs(UV.y - pulse);
	c += vec3(0.16, 0.62, 0.95) * (exp(-near * near * 420.0) * 0.75 + exp(-near * 16.0) * 0.14) * step(-0.09, pulse) * step(pulse, 1.09);
	// It darkens towards the edge
	vec2 m = UV - 0.5;
	COLOR = vec4(c * 1.25 * (1.0 - dot(m, m) * 1.15), 1.0);
}
