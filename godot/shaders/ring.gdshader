// The ring on the floor around the thing she can use
shader_type spatial;
render_mode unshaded, cull_disabled, shadows_disabled, fog_disabled;

instance uniform vec4 colour = vec4(0.05, 0.4, 0.9, 0.92);

void fragment() {
	ALBEDO = colour.rgb;
	float far = length(UV - 0.5) * 1.14;
	float soft = fwidth(far);
	ALPHA = colour.a * smoothstep(0.46 - soft, 0.46 + soft, far) * smoothstep(0.57, 0.57 - soft * 2.0, far);
}
