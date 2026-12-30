// The line the cannon burned into the deck: embers along a glowing band, cooling with `heat`.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled, shadows_disabled;

#include "light.gdshaderinc"

uniform float heat = 0.0;
uniform float beam_length = 40.0;

void fragment() {
	float a = abs(UV.x - 0.5) * 2.0;
	float s = UV.y * beam_length;
	float n = value_noise(vec2(s * 1.3, a * 3.0 + 1.0)) * 0.6 + value_noise(vec2(s * 4.1, a * 7.0)) * 0.4;
	float band = exp(-pow(a / (0.3 + 0.18 * n), 2.0));
	float embers = smoothstep(0.62, 0.9, n) * exp(-a * a * 6.0);
	vec3 col = mix(vec3(0.55, 0.06, 0.02), vec3(1.0, 0.5, 0.14), clamp(heat * 1.2 - 0.2 + embers * 0.5, 0.0, 1.0)) * band * (0.45 + 0.55 * n) * heat;
	col += vec3(1.0, 0.78, 0.45) * embers * heat * heat * (0.7 + 0.3 * sin(TIME * 20.0 + s * 9.0));
	ALBEDO = as_light(col * (1.0 - smoothstep(0.75, 1.0, UV.y)) * smoothstep(0.0, 0.02, UV.y));
}
