// The deck: matt graphite plates of different sizes with bevelled seams, bolts and worn edges.
// Quiet on purpose, so that shots stand out. `scroll` slides the pattern with the flight.
shader_type spatial;

uniform vec3 plate_color : source_color = vec3(0.11, 0.13, 0.157);
uniform vec3 line_color : source_color = vec3(0.263, 0.298, 0.345);
uniform float line_strength = 0.35;
uniform float scroll = 0.0;

varying vec2 place;
varying vec3 axis_x;
varying vec3 axis_z;

float hash(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

void vertex() {
	vec3 world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	place = vec2(world.x, world.z - scroll);
	axis_x = (VIEW_MATRIX * vec4(1.0, 0.0, 0.0, 0.0)).xyz;
	axis_z = (VIEW_MATRIX * vec4(0.0, 0.0, 1.0, 0.0)).xyz;
}

// distance to the nearest edge of a plate, the way to it, and a number of its own for every plate
vec4 plate(vec2 p) {
	vec2 size = vec2(3.0, 4.0);
	vec2 cell = floor(p / size);
	vec2 q = p - cell * size;
	float kind = hash(cell);
	// some cells are split in two, along or across, some in four
	if (kind > 0.35) {
		size.y *= 0.5;
		cell = vec2(cell.x, cell.y * 2.0 + floor(q.y / size.y) + 0.37);
		q.y = mod(q.y, size.y);
	}
	if (kind > 0.7) {
		size.x *= 0.5;
		cell.x = cell.x * 2.0 + floor(q.x / size.x) + 0.19;
		q.x = mod(q.x, size.x);
	}
	vec2 to_edge = min(q, size - q);
	vec2 way = to_edge.x < to_edge.y ? vec2(q.x < size.x - q.x ? -1.0 : 1.0, 0.0) : vec2(0.0, q.y < size.y - q.y ? -1.0 : 1.0);
	float id = hash(cell + 7.7);
	return vec4(min(to_edge.x, to_edge.y), way, id);
}

float stripe(float x, float width, float blur) {
	return 1.0 - smoothstep(width, width + blur, abs(x));
}

void fragment() {
	float blur = max(fwidth(place.x), fwidth(place.y)) * 1.2 + 0.004;
	vec4 p = plate(place);
	float seam = 1.0 - smoothstep(0.02, 0.02 + blur, p.x);
	float bevel = 1.0 - smoothstep(0.02, 0.09 + blur, p.x);
	float wear = noise(place * 3.1) * 0.6 + noise(place * 11.0) * 0.4;
	float scratch = smoothstep(0.72, 0.9, noise(vec2(place.x * 26.0, place.y * 1.3 + p.w * 40.0))) * 0.3;
	vec3 col = plate_color * (0.78 + 0.34 * p.w + 0.22 * (wear - 0.5) + scratch * 0.35);
	col = mix(col, plate_color * 1.55, bevel * (1.0 - seam) * (0.25 + 0.5 * wear));
	col = mix(col, plate_color * 0.22, seam);
	// data lanes along the flight and bus lines across it: they only show the speed
	float lanes = max(stripe(abs(place.x) - 5.8, 0.09, blur), stripe(abs(place.x) - 2.6, 0.09, blur));
	float z = mod(place.y, 12.0);
	float bus = max(stripe(z - 2.4, 0.08, blur), max(stripe(z - 6.4, 0.08, blur), stripe(z - 10.2, 0.08, blur))) * step(abs(place.x), 14.0);
	float ridge = stripe(z - 7.8, 0.45, blur) * step(abs(place.x), 12.0);
	col = mix(col, plate_color * 1.5 * (0.85 + 0.3 * wear), ridge);
	col = mix(col, line_color, max(lanes, bus) * line_strength);
	ALBEDO = col;
	ROUGHNESS = clamp(0.62 + 0.25 * (p.w - 0.5) + 0.3 * (wear - 0.5), 0.35, 0.95);
	METALLIC = 0.35;
	SPECULAR = 0.35;
	vec2 slope = p.yz * bevel * (1.0 - seam) * 0.45;
	NORMAL = normalize(NORMAL + axis_x * slope.x + axis_z * slope.y);
}
