// A data firewall: humming cells between two rails, with arrows running toward the gap.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, depth_test_disabled, cull_disabled, fog_disabled, shadows_disabled;

#include "light.gdshaderinc"

uniform float opacity = 1.0;
uniform float width = 1.0;
// 1 when the gap is at the far end of u, −1 when at its start
uniform float gap_side = 1.0;
uniform vec3 color = vec3(1.0, 0.23, 0.36);

float h(float n) {
	return fract(sin(n * 91.7) * 43758.5);
}

void fragment() {
	float t = mod(TIME, 50.0);
	float v = abs(UV.y - 0.5) * 2.0;
	float cell = floor(UV.x * width * 3.2);
	float bit = step(0.4, h(cell + floor(t * 7.0 + h(cell) * 9.0)));
	float rails = exp(-pow((v - 0.72) / 0.1, 2.0));
	float body = (0.3 + 0.4 * bit) * step(v, 0.66);
	float run = fract((UV.x * width * gap_side + v * 0.42) * 0.55 - t * 1.6);
	float arrow = smoothstep(0.0, 0.06, run) * (1.0 - smoothstep(0.2, 0.28, run)) * step(v, 0.6);
	vec3 col = color * (body + exp(-v * v * 1.6) * 0.22) + mix(color, vec3(1.0), 0.55) * rails;
	col += vec3(1.0, 0.82, 0.78) * arrow * 0.6;
	ALBEDO = as_light(col * opacity) * 1.15;
}
