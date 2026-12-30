// The ship's shield: unseen until it stops a shot, then a dome of hexagons that flares and fades.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled, shadows_disabled;

#include "light.gdshaderinc"

uniform float flare = 0.0;
varying vec3 local;

void vertex() {
	local = VERTEX;
}

float hexagon_edge(vec2 p) {
	const vec2 s = vec2(1.0, 1.7320508);
	vec4 c = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
	vec4 q = vec4(p - c.xy * s, p - (c.zw + 0.5) * s);
	vec2 g = abs(dot(q.xy, q.xy) < dot(q.zw, q.zw) ? q.xy : q.zw);
	return max(dot(g, s * 0.5), g.x);
}

void fragment() {
	float rim = pow(1.0 - abs(dot(normalize(NORMAL), normalize(VIEW))), 2.2);
	float edge = smoothstep(0.42, 0.5, hexagon_edge(local.xz * 4.2));
	vec3 col = vec3(0.1, 0.75, 1.0) * (0.1 + rim * 0.9) + vec3(0.45, 0.9, 1.0) * edge * (0.35 + 0.5 * rim);
	ALBEDO = as_light(col * flare);
}
