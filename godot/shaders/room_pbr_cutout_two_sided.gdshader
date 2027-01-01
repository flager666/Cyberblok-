// Made by hand for the rooms (see import_room.gd), both sides: wet, polished and worn surfaces with parts cut out
shader_type spatial;
render_mode cull_disabled;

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
uniform float roughness = 1.0;
uniform float metallic = 0.0;
// How much of the studio light around it the surface takes
uniform float env = 1.0;
uniform sampler2D rough_map : filter_linear_mipmap_anisotropic, repeat_enable;

void fragment() {
	vec4 c = albedo * texture(albedo_map, UV) * COLOR;
	ALBEDO = c.rgb;
	NORMAL_MAP = texture(normal_map, UV * normal_uv).rgb;
	NORMAL_MAP_DEPTH = normal_scale;
	vec3 up = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz);
	vec3 orm = texture(rough_map, UV).rgb;
	AO = env;
	AO_LIGHT_AFFECT = 0.0;
	ROUGHNESS = roughness * orm.g;
	METALLIC = metallic * orm.b;
	EMISSION = emission * (blink < 0.0 ? emission_energy : blink) * texture(emission_map, UV).rgb + c.rgb * (1.0 - METALLIC) * soft_light(up);
	FOG = room_haze(-VERTEX.z);
	ALPHA = c.a;
	ALPHA_SCISSOR_THRESHOLD = 0.5;
}
