// Enemy shots: solid matte balls that never glow, so a dense volley stays readable. The rim is the
// same sphere, a little bigger, drawn from the inside. Instance colours are linear.
shader_type spatial;
render_mode unshaded, fog_disabled, shadows_disabled, cull_disabled;

uniform bool rim = false;
uniform vec3 highlight : source_color = vec3(1.0, 0.9, 0.8);
varying float lit;
varying float facing_camera;

void vertex() {
	lit = 0.62 + 0.38 * smoothstep(-0.35, 0.42, VERTEX.y);
	facing_camera = normalize((MODELVIEW_MATRIX * vec4(NORMAL, 0.0)).xyz).z;
}

void fragment() {
	if (rim) {
		if (FRONT_FACING) {
			discard;
		}
		ALBEDO = COLOR.rgb;
	} else {
		// the orange ones have a pale middle on the side turned to the camera
		ALBEDO = mix(COLOR.rgb * lit, highlight, smoothstep(0.78, 0.94, facing_camera) * step(0.3, COLOR.r * lit));
	}
}
