// Bolts of energy: a white-hot thread in a violet glow (UV.x across, the vertex's red its brightness).
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, depth_test_disabled, cull_disabled, fog_disabled, shadows_disabled;

void fragment() {
	float a = abs(UV.x - 0.5) * 2.0;
	float core = exp(-a * a * 20.0);
	ALBEDO = mix(vec3(0.82, 0.57, 1.0), vec3(1.0), core) * (core * 2.0 + exp(-a * a * 3.0) * 0.4) * COLOR.r;
}
