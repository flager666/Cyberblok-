// Flat marks: where a ball is over the floor, and the spot of the ship that takes hits.
shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, depth_test_disabled, cull_disabled, fog_disabled, shadows_disabled;

uniform bool hit_mark = false;
uniform float opacity = 0.3;

void vertex() {
	if (hit_mark) {
		mat4 face = mat4(INV_VIEW_MATRIX[0], INV_VIEW_MATRIX[2], -INV_VIEW_MATRIX[1], MODEL_MATRIX[3]);
		MODELVIEW_MATRIX = VIEW_MATRIX * face * mat4(vec4(length(MODEL_MATRIX[0].xyz), 0.0, 0.0, 0.0), vec4(0.0, 1.0, 0.0, 0.0), vec4(0.0, 0.0, length(MODEL_MATRIX[2].xyz), 0.0), vec4(0.0, 0.0, 0.0, 1.0));
	}
}

void fragment() {
	float r = length(UV * 2.0 - 1.0);
	if (!hit_mark) {
		ALBEDO = COLOR.rgb;
		ALPHA = clamp((0.96 - r) * 16.0, 0.0, 1.0) * opacity;
	} else {
		float dark = max(1.0 - smoothstep(0.09, 0.13, abs(r - 0.78)), 1.0 - smoothstep(0.35, 0.4, r));
		float line = 1.0 - smoothstep(0.03, 0.07, abs(r - 0.78));
		float dot_ = 1.0 - smoothstep(0.26, 0.3, r);
		ALBEDO = vec3(0.21, 0.95, 1.0) * line + vec3(1.0) * dot_;
		ALPHA = max(max(line, dot_), dark * 0.75) * opacity;
	}
}
