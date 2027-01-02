// Fagatka's eyelids, seen from the inside: how far they are open.
shader_type canvas_item;

uniform float open = 1.0;

void fragment() {
	float across = UV.x - 0.5;
	float bend = across * across * 1.5 * (0.35 + 0.65 * open);
	float gap = 0.5 - open * 0.72 + bend;
	float light = smoothstep(gap - 0.012, gap + 0.05, min(UV.y, 1.0 - UV.y));
	COLOR = vec4(0.0, 0.0, 0.0, 1.0 - light * step(0.004, open));
}
