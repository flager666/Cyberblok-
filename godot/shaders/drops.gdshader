// Rain and dust: small pictures that always face the camera, moved by the graphics card alone.
// Rain falls and starts again at the top; dust (fall = 0) only sways.
shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, blend_mix, shadows_disabled;

#include "res://shaders/room.gdshaderinc"

uniform vec4 colour : source_color = vec4(1.0);
// Size as the old game measures it: metres at a field of view of 90 degrees
uniform float size = 0.34;
uniform float fall = 0.0;
uniform float drift = 0.0;
uniform float height = 6.0;
// Steam goes up instead, from `low`
uniform float rise = 0.0;
uniform float low = 0.0;
// At most this large for every metre from the camera
uniform float near_most = 1000.0;

void vertex() {
	vec3 at = MODEL_MATRIX[3].xyz;
	if (fall > 0.0) {
		float gone = mod(height - at.y + TIME * fall, height);
		at.y = height - gone;
		at.x += gone / fall * drift;
	} else if (rise > 0.0) {
		at.y = low + mod(at.y - low + TIME * rise, height);
	} else {
		at.y += sin(TIME * 0.65) * 0.09;
	}
	vec4 seen = VIEW_MATRIX * vec4(at, 1.0);
	// Right before the lens one would fill the picture
	seen.xy += VERTEX.xy * min(size, -seen.z * near_most) / PROJECTION_MATRIX[1][1];
	POSITION = PROJECTION_MATRIX * seen;
	VERTEX = seen.xyz;
}

void fragment() {
	float a;
	if (fall > 0.0) {
		float y = UV.y;
		a = step(abs(UV.x - 0.5), 0.125) * (y < 0.35 ? y / 0.35 * 0.65 : y < 0.85 ? mix(0.65, 0.95, (y - 0.35) * 2.0) : (1.0 - y) / 0.15 * 0.95);
	} else {
		a = pow(max(1.0 - length(UV - 0.5) * 2.0, 0.0), 1.6);
	}
	ALBEDO = colour.rgb * (fall > 0.0 ? vec3(0.6, 0.85, 0.98) : vec3(1.0));
	ALPHA = colour.a * a;
	FOG = room_haze(-VERTEX.z);
}
