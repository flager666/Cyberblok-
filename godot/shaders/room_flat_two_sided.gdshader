// Made by hand for the rooms (see import_room.gd), both sides: plain colour, no light
shader_type spatial;
render_mode unshaded, cull_disabled;

#include "res://shaders/room.gdshaderinc"

uniform vec4 albedo : source_color = vec4(1.0);
uniform sampler2D albedo_map : source_color, filter_linear_mipmap_anisotropic, repeat_enable;

void fragment() {
	vec4 c = albedo * texture(albedo_map, UV) * COLOR;
	ALBEDO = c.rgb;
	FOG = room_haze(-VERTEX.z);
}
