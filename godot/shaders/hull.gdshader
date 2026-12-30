// WITEK's plating: the model's own textures, glowing cracks across it, and a dissolve that eats the
// surface away along a glowing edge. The pattern sits on the resting model (its vertex colours).
shader_type spatial;
render_mode cull_disabled;

uniform sampler2D albedo_map : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D normal_map : hint_normal, filter_linear_mipmap_anisotropic;
uniform sampler2D orm_map : filter_linear_mipmap_anisotropic;

uniform vec3 glow_color : source_color = vec3(0.0);
uniform float glow = 0.0;
// 0..1 glowing cracks
uniform float crack = 0.0;
uniform vec3 crack_color : source_color = vec3(1.0, 0.35, 0.12);
// 0 solid, 1 gone
uniform float dissolve = 0.0;
uniform vec3 edge_color : source_color = vec3(1.0, 0.48, 0.16);
// noise cells along the longest side of the model
uniform float cells = 12.0;

varying vec3 place;

void vertex() {
	place = COLOR.rgb * cells;
}

vec3 hash3(vec3 p) {
	p = fract(p * vec3(0.1031, 0.1030, 0.0973));
	p += dot(p, p.yxz + 33.33);
	return fract((p.xxy + p.yxx) * p.zyx) * 2.0 - 1.0;
}

// Gradient noise, about −1..1.
float noise3(vec3 p) {
	vec3 i = floor(p);
	vec3 f = fract(p);
	vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
	float x00 = mix(dot(hash3(i), f), dot(hash3(i + vec3(1, 0, 0)), f - vec3(1, 0, 0)), u.x);
	float x10 = mix(dot(hash3(i + vec3(0, 1, 0)), f - vec3(0, 1, 0)), dot(hash3(i + vec3(1, 1, 0)), f - vec3(1, 1, 0)), u.x);
	float x01 = mix(dot(hash3(i + vec3(0, 0, 1)), f - vec3(0, 0, 1)), dot(hash3(i + vec3(1, 0, 1)), f - vec3(1, 0, 1)), u.x);
	float x11 = mix(dot(hash3(i + vec3(0, 1, 1)), f - vec3(0, 1, 1)), dot(hash3(i + vec3(1, 1, 1)), f - vec3(1, 1, 1)), u.x);
	return mix(mix(x00, x10, u.y), mix(x01, x11, u.y), u.z) * 1.6;
}

void fragment() {
	vec3 light = glow_color * glow;
	if (dissolve > 0.0) {
		float left = clamp(noise3(place * 1.4) * 0.5 + 0.5, 0.0, 1.0) - dissolve * 1.02;
		if (left < 0.0) {
			discard;
		}
		light += edge_color * (1.0 - smoothstep(0.0, 0.09, left)) * 3.5;
	}
	if (crack > 0.0) {
		float c = abs(noise3(place + vec3(7.1, 3.3, 1.7)));
		float line = 1.0 - smoothstep(0.0, 0.035 + 0.09 * crack, c);
		light += crack_color * line * crack * 2.6 * (0.75 + 0.25 * sin(TIME * 26.0 + place.y));
	}
	vec4 orm = texture(orm_map, UV);
	ALBEDO = texture(albedo_map, UV).rgb;
	NORMAL_MAP = texture(normal_map, UV).rgb;
	ROUGHNESS = orm.g;
	METALLIC = orm.b;
	EMISSION = light;
}
