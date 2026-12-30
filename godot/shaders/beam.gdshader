// A laser on a strip (x across, z 0 → 1 along): white-hot core in a red glow, energy streaming out,
// two strands twisting round it and a bright head while it shoots out to `front`.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, depth_test_disabled, cull_disabled, fog_disabled, shadows_disabled;

#include "light.gdshaderinc"

uniform float intensity = 1.0;
uniform float front = 1.0;
uniform float beam_length = 40.0;
uniform float core_width = 0.33;
uniform vec3 core_color = vec3(1.0, 0.96, 0.94);
uniform vec3 glow_color = vec3(1.0, 0.165, 0.1);

float bell(float x) {
	return exp(-x * x);
}

void fragment() {
	float a = (UV.x - 0.5) * 2.0;
	float aa = abs(a);
	float s = UV.y * beam_length;
	float t = mod(TIME, 100.0);
	float energy = 0.6 + 0.4 * (value_noise(vec2(s * 0.9 - t * 46.0, a * 2.5)) * 0.6 + value_noise(vec2(s * 2.3 - t * 71.0, a * 6.0 + 4.0)) * 0.4);
	float pulse = 0.85 + 0.15 * sin(s * 1.7 - t * 60.0);
	float w = core_width;
	float inner = bell(aa / w);
	float tw = sin(s * 1.25 - t * 24.0) * w * 0.95;
	float strands = (bell((a - tw) / (w * 0.12)) + bell((a + tw) / (w * 0.12))) * 0.5;
	float past = 1.0 - smoothstep(front - 0.015, front, UV.y);
	float head = bell((UV.y - front) / 0.012) * step(front, 0.999);
	float ends = (1.0 - smoothstep(0.8, 1.0, UV.y)) * smoothstep(0.0, 0.004, UV.y);
	vec3 col = core_color * bell(aa / (w * 0.42)) * 1.6
			+ mix(glow_color, core_color, 0.45) * inner * energy * pulse
			+ glow_color * (bell(aa / 0.62) * 0.5 + exp(-aa * 3.2) * 0.22) * energy
			+ glow_color * strands * 0.9
			+ core_color * head * inner * 2.0;
	col *= 0.92 + 0.08 * sin(t * 140.0 + s * 3.0);
	ALBEDO = as_light(col * intensity * past * ends);
}
