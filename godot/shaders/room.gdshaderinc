// Light shared by everything that stands in a room: the soft light from above and below, the fog
// and the three cel bands, worked out the way the old game does.
global uniform vec3 room_ambient;
global uniform vec3 room_sky;
global uniform vec3 room_ground;
global uniform vec3 room_fog;
global uniform float room_fog_density;

vec3 soft_light(vec3 world_normal) {
	return (room_ambient + mix(room_ground, room_sky, world_normal.y * 0.5 + 0.5)) / PI;
}

vec4 room_haze(float depth) {
	float d = depth * room_fog_density;
	return vec4(room_fog, 1.0 - exp(-d * d));
}

// Dark, middle and lit band
float cel_band(float n_dot_l) {
	float k = n_dot_l * 0.5 + 0.5;
	return k < 0.3333 ? 0.227 : k < 0.6667 ? 0.58 : 0.894;
}
