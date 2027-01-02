// A passer-by: comic shading as in the rooms, dyed, and lit by the shaft of their own umbrella
shader_type spatial;
render_mode cull_back, ambient_light_disabled, specular_disabled;

#include "res://shaders/room.gdshaderinc"
#include "res://shaders/veil.gdshaderinc"

uniform vec4 albedo : source_color = vec4(1.0);
uniform sampler2D albedo_map : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D normal_map : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float normal_scale = 1.0;
uniform vec3 dye = vec3(1.0);
uniform float fade = 0.0;
uniform vec3 shaft_light = vec3(0.0);
// How fast that light fades with the distance
uniform float shaft_falls = 36.0;
// The two ends of the shaft in the world
instance uniform vec3 shaft_low = vec3(0.0);
instance uniform vec3 shaft_high = vec3(0.0, 1.0, 0.0);

void fragment() {
	if (is_veiled(FRAGCOORD.xy)) {
		discard;
	}
	vec4 c = albedo * texture(albedo_map, UV) * COLOR;
	c.rgb = mix(c.rgb, vec3(dot(c.rgb, vec3(0.2126, 0.7152, 0.0722))), fade) * dye;
	ALBEDO = c.rgb;
	NORMAL_MAP = texture(normal_map, UV).rgb;
	NORMAL_MAP_DEPTH = normal_scale;
	vec3 up = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz);
	vec3 at = (INV_VIEW_MATRIX * vec4(VERTEX, 1.0)).xyz;
	vec3 along = shaft_high - shaft_low;
	vec3 to_shaft = shaft_low + along * clamp(dot(at - shaft_low, along) / dot(along, along), 0.0, 1.0) - at;
	float off = max(length(to_shaft), 0.04);
	float lit = clamp(dot(up, to_shaft / off) * 0.8 + 0.2, 0.0, 1.0);
	EMISSION = c.rgb * (soft_light(up) + shaft_light * lit / (1.0 + shaft_falls * off * off));
	ROUGHNESS = 1.0;
	SPECULAR = 0.0;
	FOG = room_haze(-VERTEX.z);
}

void light() {
	DIFFUSE_LIGHT += cel_band(dot(NORMAL, LIGHT)) * ATTENUATION * LIGHT_COLOR / PI;
}
