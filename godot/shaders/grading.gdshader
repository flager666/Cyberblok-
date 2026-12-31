// The film look over the whole picture: a gentle S-curve, teal shadows and warm highlights, colour
// fringes at the edges, darker corners and fine grain (the old game's gradingPass.ts).
shader_type canvas_item;

uniform sampler2D screen : hint_screen_texture, filter_linear;
uniform float vignette = 0.32;
uniform float grain = 0.035;
uniform float aberration = 0.0016;
// Colour of a cutscene (red alarm, purple pulse)
uniform vec3 fx_tint = vec3(1.0);

float hash(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

void fragment() {
	vec2 c = SCREEN_UV - 0.5;
	float r2 = dot(c, c);
	vec2 off = c * aberration * r2 * 4.0;
	vec3 col = vec3(texture(screen, SCREEN_UV + off).r, texture(screen, SCREEN_UV).g, texture(screen, SCREEN_UV - off).b);
	col = mix(col, col * col * (3.0 - 2.0 * col), 0.12);
	float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
	col *= mix(vec3(0.93, 1.0, 1.07), vec3(1.05, 1.0, 0.94), smoothstep(0.15, 0.75, l)) * fx_tint;
	col = mix(vec3(l), col, 1.06);
	col *= 1.0 - vignette * smoothstep(0.08, 0.55, r2 * 1.6);
	col += (hash(SCREEN_UV * vec2(1920.0, 1080.0) + fract(TIME * 13.7)) - 0.5) * grain * (1.0 - l * 0.6);
	COLOR = vec4(clamp(col, 0.0, 1.0), 1.0);
}
