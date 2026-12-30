// Shapes of light on a flat quad (PlaneMesh 1×1): halos, comets behind shots, rings, smoke, warning
// lanes. The colour (per instance, or `tint`) is picked in sRGB.
#include "light.gdshaderinc"

const int HALO = 0;
const int COMET = 1;
const int RING = 2;
const int PUFF = 3;
const int LANE = 4;
const int RETICLE = 5;
const int STREAK = 6;
uniform int shape = 0;
// 0 lies flat where it is put, 1 faces the camera, 2 turns to the camera about its own length
uniform int facing = 1;
uniform float gain = 1.0;
uniform vec4 tint = vec4(1.0);

varying float lens;

void vertex() {
	vec3 at = MODEL_MATRIX[3].xyz;
	vec3 p = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	if (facing == 1) {
		// (smoke is turned by the alpha of its colour, so that puffs differ)
		float a = shape == PUFF ? COLOR.a * TAU : 0.0;
		vec2 q = mat2(vec2(cos(a), sin(a)), vec2(-sin(a), cos(a))) * vec2(VERTEX.x, -VERTEX.z);
		p = at + INV_VIEW_MATRIX[0].xyz * q.x * length(MODEL_MATRIX[0].xyz) + INV_VIEW_MATRIX[1].xyz * q.y * length(MODEL_MATRIX[2].xyz);
	} else if (facing == 2) {
		vec3 side = cross(MODEL_MATRIX[2].xyz, CAMERA_POSITION_WORLD - at);
		p = at + MODEL_MATRIX[2].xyz * VERTEX.z - normalize(side + vec3(1e-5)) * VERTEX.x * length(MODEL_MATRIX[0].xyz);
	}
	// right in front of the lens it fades instead of filling the screen
	lens = facing == 0 ? 1.0 : smoothstep(1.2, 3.4, distance(CAMERA_POSITION_WORLD, at));
	VERTEX = (VIEW_MATRIX * vec4(p, 1.0)).xyz;
}

float bell(float x) {
	return exp(-x * x);
}

float alpha(vec2 uv) {
	vec2 p = uv * 2.0 - 1.0;
	float r = length(p);
	if (shape == HALO) {
		return r < 0.3 ? 1.0 : pow(max(0.0, 1.0 - r) / 0.7, 1.7);
	}
	if (shape == COMET) {
		// bright head near the front (+Z), a narrowing tail behind it
		float head = 0.82;
		float along = uv.y < head ? pow(uv.y / head, 1.15) : 1.0 - pow((uv.y - head) / (1.0 - head), 2.0);
		float half_w = min(1.0, 0.35 + 0.65 * uv.y / head);
		return along * min(1.0, exp(-pow(p.x / half_w, 2.0) * 1.8) * 0.8 + exp(-pow(p.x / (half_w * 0.4), 2.0) * 2.5) * 0.6);
	}
	if (shape == RING) {
		return bell((r - 0.82) / 0.1) + (r < 0.82 ? 0.12 * pow(r / 0.82, 3.0) : 0.0);
	}
	if (shape == PUFF) {
		float ang = atan(p.y, p.x);
		float lump = 0.88 + 0.06 * sin(ang * 3.0 + 1.3) + 0.04 * sin(ang * 7.0 + 0.4);
		float k = max(0.0, 1.0 - r / lump);
		return k * k * (0.85 + 0.15 * sin(p.x * 9.1 + sin(p.y * 7.3) * 2.0)) * 0.85;
	}
	if (shape == LANE) {
		// bright long edges, a faint fill and chevrons running along the length (u)
		float v = abs(p.y);
		float x = uv.x * 8.0;
		float chevron = abs(fract(x + v * 0.5) - 0.5) < 0.12 ? 0.35 : 0.0;
		return min(1.0, bell((v - 0.9) / 0.07) + 0.14 + chevron * (1.0 - v));
	}
	if (shape == RETICLE) {
		float ang = atan(p.y, p.x);
		float ring = bell((r - 0.8) / 0.045) * step(abs(sin(2.0 * ang)), 0.8);
		vec2 a = abs(p);
		float tick = (a.x < 0.035 && a.y > 0.42 && a.y < 0.66) || (a.y < 0.035 && a.x > 0.42 && a.x < 0.66) ? 0.9 : 0.0;
		return min(1.0, ring + tick + bell(r / 0.08));
	}
	return exp(-p.x * p.x * 2.2) * exp(-p.y * p.y / 0.06) + exp(-r * r / 0.05) * 0.6;
}

void fragment() {
	ALBEDO = as_light(COLOR.rgb * tint.rgb * tint.a * clamp(alpha(UV), 0.0, 1.0)) * gain * lens;
}
