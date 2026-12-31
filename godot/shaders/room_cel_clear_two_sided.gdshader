// Made by hand for the rooms (see import_room.gd), both sides: comic surfaces lit in three bands, see-through
shader_type spatial;
render_mode blend_mix, depth_draw_never, cull_disabled, ambient_light_disabled, specular_disabled;

#include "res://shaders/room.gdshaderinc"

uniform vec4 albedo : source_color = vec4(1.0);
uniform sampler2D albedo_map : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec3 emission : source_color = vec3(0.0);
uniform float emission_energy = 0.0;
// Strength of a blinking part; below zero: steady
instance uniform float blink = -1.0;
uniform sampler2D emission_map : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D normal_map : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float normal_scale = 1.0;
uniform vec2 normal_uv = vec2(1.0);

void fragment() {
	vec4 c = albedo * texture(albedo_map, UV) * COLOR;
	ALBEDO = c.rgb;
	NORMAL_MAP = texture(normal_map, UV * normal_uv).rgb;
	NORMAL_MAP_DEPTH = normal_scale;
	vec3 up = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz);
	EMISSION = emission * (blink < 0.0 ? emission_energy : blink) * texture(emission_map, UV).rgb + c.rgb * soft_light(up);
	ROUGHNESS = 1.0;
	SPECULAR = 0.0;
	FOG = room_haze(-VERTEX.z);
	ALPHA = c.a;
}

void light() {
	DIFFUSE_LIGHT += cel_band(dot(NORMAL, LIGHT)) * ATTENUATION * LIGHT_COLOR / PI;
}
