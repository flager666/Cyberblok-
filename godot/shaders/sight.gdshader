// The line that warns of a laser: dashes and a scan pulse running out while it aims, solid and hot
// once it has locked.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, depth_test_disabled, cull_disabled, fog_disabled, shadows_disabled;

#include "light.gdshaderinc"

uniform float intensity = 1.0;
uniform float locked = 0.0;
uniform float beam_length = 40.0;
uniform vec3 color = vec3(1.0, 0.14, 0.14);

void fragment() {
	float a = abs(UV.x - 0.5) * 2.0;
	float s = UV.y * beam_length;
	float t = mod(TIME, 100.0);
	float line = exp(-a * a * 7.0);
	float core = exp(-a * a * 55.0);
	float ph = fract(s * 0.55 - t * 3.2);
	float pattern = mix(0.3 + 0.7 * smoothstep(0.3, 0.42, ph) * (1.0 - smoothstep(0.88, 1.0, ph)), 1.0, locked);
	float scan = exp(-pow(fract(s * 0.045 - t * 0.85) - 0.5, 2.0) * 70.0) * (1.0 - locked);
	float ends = (1.0 - smoothstep(0.72, 1.0, UV.y)) * smoothstep(0.0, 0.006, UV.y);
	vec3 col = color * line * pattern
			+ vec3(1.0, 0.86, 0.84) * core * pattern * (0.55 + 0.45 * locked)
			+ color * scan * line * 1.4;
	ALBEDO = as_light(col * intensity * ends);
}
