// WITEK's interference at the sides of the screen.
shader_type canvas_item;
render_mode blend_add;

uniform float amount = 0.0;

float h(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5);
}

void fragment() {
	float side = min(UV.x, 1.0 - UV.x);
	float t = floor(mod(TIME, 50.0) * 14.0);
	float row = floor((1.0 - UV.y) * 46.0);
	float bar = step(0.78, h(vec2(row, t))) * step(side, 0.15 * h(vec2(row, t + 3.0)));
	float grain = h(floor(UV * vec2(150.0, 230.0)) + t);
	vec3 tint = mix(vec3(1.0, 0.16, 0.14), vec3(0.2, 0.85, 1.0), step(0.6, h(vec2(row, t + 7.0))));
	COLOR = vec4(tint * (bar * 0.6 + grain * 0.12) * (1.0 - smoothstep(0.02, 0.15, side)) * amount, 1.0);
}
