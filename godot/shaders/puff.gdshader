// A soft round cloud that always faces the camera: smoke, steam and dust of the epilogue.
shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, blend_mix, shadows_disabled;

#include "res://shaders/room.gdshaderinc"

uniform vec4 colour : source_color = vec4(1.0);
instance uniform float seen = 0.0;

void vertex() {
	mat4 m = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0], INV_VIEW_MATRIX[1], INV_VIEW_MATRIX[2], MODEL_MATRIX[3]);
	m[0] *= length(MODEL_MATRIX[0].xyz);
	m[1] *= length(MODEL_MATRIX[1].xyz);
	MODELVIEW_MATRIX = m;
}

void fragment() {
	float u = clamp((length(UV - 0.5) * 64.0 - 2.0) / 28.0, 0.0, 1.0);
	float thick = u < 0.55 ? mix(0.85, 0.35, u / 0.55) : mix(0.35, 0.0, (u - 0.55) / 0.45);
	ALBEDO = colour.rgb * mix(vec3(0.913, 0.871, 0.807), vec3(0.716, 0.658, 0.565), min(u / 0.55, 1.0));
	ALPHA = thick * seen;
	FOG = room_haze(-VERTEX.z);
}
