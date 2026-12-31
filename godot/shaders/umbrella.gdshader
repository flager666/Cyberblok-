// Parts of an umbrella: the cloth, its lining (its colour alone, brightest round the shaft), the
// frame and the lit shaft
shader_type spatial;
render_mode cull_disabled, ambient_light_disabled;

#include "res://shaders/room.gdshaderinc"
#include "res://shaders/veil.gdshaderinc"

uniform vec3 colour : source_color = vec3(0.1);
uniform vec3 lining : source_color = vec3(0.0);
uniform vec3 glow : source_color = vec3(0.0);
uniform float glow_energy = 0.0;
uniform float roughness = 0.42;
uniform float metallic = 0.1;
uniform bool is_cloth = false;

void fragment() {
	if (is_veiled(FRAGCOORD.xy)) {
		discard;
	}
	FOG = room_haze(-VERTEX.z);
	if (is_cloth && !FRONT_FACING) {
		ALBEDO = vec3(0.0);
		SPECULAR = 0.0;
		EMISSION = lining * COLOR.rgb;
	} else {
		vec3 up = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz);
		ALBEDO = colour;
		ROUGHNESS = roughness;
		METALLIC = metallic;
		EMISSION = colour * soft_light(up) + glow * glow_energy;
	}
}
