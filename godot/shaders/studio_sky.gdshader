// Never seen itself: a dark studio with a few softboxes, for the reflections on the hulls.
shader_type sky;

float box(vec3 d, vec3 to, vec3 up, vec2 size, float blur) {
	vec3 f = normalize(to);
	vec3 r = normalize(cross(up, f));
	vec3 u = cross(f, r);
	float k = dot(d, f);
	if (k <= 0.0) {
		return 0.0;
	}
	vec2 p = abs(vec2(dot(d, r), dot(d, u)) / k) - size;
	return (1.0 - smoothstep(0.0, blur, p.x)) * (1.0 - smoothstep(0.0, blur, p.y));
}

void sky() {
	vec3 col = mix(vec3(0.1, 0.105, 0.115), vec3(0.34, 0.37, 0.4), smoothstep(-0.4, 1.0, EYEDIR.y));
	col += vec3(3.4, 3.7, 4.0) * box(EYEDIR, vec3(0.5, 1.0, 0.45), vec3(0.0, 0.0, 1.0), vec2(0.45, 0.3), 0.15);
	col += vec3(1.7, 1.9, 2.1) * box(EYEDIR, vec3(-0.9, 0.6, 0.5), vec3(0.0, 1.0, 0.0), vec2(0.16, 0.6), 0.12);
	col += vec3(2.0, 1.1, 0.6) * box(EYEDIR, vec3(-0.7, 0.35, -1.0), vec3(0.0, 1.0, 0.0), vec2(0.6, 0.12), 0.12);
	col += vec3(1.1, 1.25, 1.4) * box(EYEDIR, vec3(1.0, 0.25, -0.6), vec3(0.0, 1.0, 0.0), vec2(0.5, 0.1), 0.12);
	COLOR = col;
}
