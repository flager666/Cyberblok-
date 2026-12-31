shader_type canvas_item;
// The net rushing up from below: a grid on a tilted plane, `at` 0..1 through the transition.
uniform float at = 0.0;
uniform vec2 size = vec2(1280.0, 720.0);

void fragment() {
	float p = at * at * (1.6 - 0.6 * at);
	float s = mix(0.4, 3.2, p);
	vec2 px = (UV - vec2(0.5, 0.7)) * size;
	// Undo the perspective of a plane tilted by 62 degrees, 500 pixels away
	float sn = sin(radians(62.0));
	float cs = cos(radians(62.0));
	float y = px.y * 500.0 / (500.0 * cs + px.y * sn);
	float w = (500.0 - y * sn) / 500.0;
	vec2 plane = vec2(px.x * w, y) / s;
	plane.y -= 0.3 * p * size.y;
	vec2 cell = abs(fract(plane / 44.0 + 0.5) - 0.5) * 44.0;
	vec2 wide = fwidth(plane) * 0.9;
	vec2 l = 1.0 - smoothstep(wide * 0.5, wide * 1.5, cell);
	vec2 halo = exp(-cell * cell / (wide * wide * 14.0 + 0.01));
	float k = max(l.x, l.y) * 0.75 + max(halo.x, halo.y) * 0.22;
	float inside = step(abs(plane.x), size.x * 0.5) * step(plane.y, size.y * 0.3 ) * step(-size.y * 0.7, plane.y) * step(0.0, w);
	COLOR = vec4(0.133, 0.827, 0.933, k * inside * clamp(at / 0.2, 0.0, 1.0));
}
