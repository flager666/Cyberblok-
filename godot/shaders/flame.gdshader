// A jet: a strip from the nozzle (z 0) to the tip (z 1) that turns about its axis to the camera.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled, shadows_disabled, skip_vertex_transform;

#include "light.gdshaderinc"

uniform vec3 hot = vec3(1.0, 0.96, 0.88);
uniform vec3 mid = vec3(1.0, 0.63, 0.25);
uniform vec3 cool = vec3(0.85, 0.2, 0.05);
instance uniform float throttle = 1.0;
instance uniform float seed = 0.0;

void vertex() {
	vec3 origin = MODEL_MATRIX[3].xyz;
	vec3 axis = MODEL_MATRIX[2].xyz;
	vec3 side = cross(axis, CAMERA_POSITION_WORLD - origin);
	side = length(side) > 1e-4 ? normalize(side) : vec3(1.0, 0.0, 0.0);
	vec3 p = origin + axis * VERTEX.z + side * VERTEX.x * length(MODEL_MATRIX[0].xyz);
	VERTEX = (VIEW_MATRIX * vec4(p, 1.0)).xyz;
}

void fragment() {
	float u = UV.x * 2.0 - 1.0;
	float v = UV.y;
	float n = value_noise(vec2(u * 3.0 + seed, v * 6.0 - TIME * 16.0)) * 0.65
			+ value_noise(vec2(u * 7.0 - seed, v * 13.0 - TIME * 27.0)) * 0.35;
	float w = mix(0.9, 0.12, pow(v, 0.75)) * (0.85 + 0.3 * n);
	float body = 1.0 - smoothstep(w * 0.35, w, abs(u));
	float fade = pow(max(0.0, 1.0 - v), 1.4) * smoothstep(0.0, 0.05, v);
	float core_w = w * 0.33;
	float core = exp(-(u * u) / (core_w * core_w)) * (1.0 - smoothstep(0.05, 0.6, v));
	float diamonds = (0.5 + 0.5 * cos(v * 42.0 - TIME * 3.0)) * exp(-v * 3.0) * smoothstep(0.55, 1.0, throttle)
			* exp(-(u * u) / (core_w * core_w * 1.6));
	float heat = clamp(core + diamonds * 0.6, 0.0, 1.0);
	float a = body * fade * (0.55 + 0.6 * n);
	vec3 col = mix(mix(cool, mid, clamp(a * 1.6, 0.0, 1.0)), hot, heat);
	ALBEDO = as_light(col * (0.35 + 0.85 * throttle) * (a + heat * 0.9)) * 1.3;
}
