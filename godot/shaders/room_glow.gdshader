// Made by hand for the rooms (see import_room.gd): light added on top (beams, pools of light)
shader_type spatial;
render_mode unshaded, cull_disabled, blend_add, depth_draw_never;

#include "res://shaders/room.gdshaderinc"

uniform vec4 albedo : source_color = vec4(1.0);
uniform sampler2D albedo_map : source_color, filter_linear_mipmap_anisotropic, repeat_enable;

// Weaker when the camera stands in the room
instance uniform float strength = 1.0;

void fragment() {
	vec4 c = albedo * texture(albedo_map, UV) * COLOR;
	ALBEDO = c.rgb;
	ALPHA = c.a * strength;
	FOG = vec4(0.0, 0.0, 0.0, room_haze(-VERTEX.z).a);
}
