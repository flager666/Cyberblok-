// A ring of pressure rolling over the deck: an open wall of light, clearest along its top edge, which
// shows how high to fly. Cut off at the sides of the arena.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled, shadows_disabled;

uniform float strength = 1.0;
uniform float half_width = 10.0;
uniform vec3 color : source_color = vec3(1.0, 0.45, 0.16);

varying vec3 at;

void vertex() {
	at = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	if (abs(at.x) > half_width) {
		discard;
	}
	float top = smoothstep(0.1, 0.0, UV.y);
	float foot = pow(UV.y, 3.0);
	float ripple = 0.85 + 0.15 * sin(at.x * 2.3 + at.z * 1.9 + TIME * 30.0);
	ALBEDO = color * ((0.9 * top + 0.5 * foot + 0.1) * ripple * strength);
}
