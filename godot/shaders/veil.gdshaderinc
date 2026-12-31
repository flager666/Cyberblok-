// Leaves pixels out so that whoever stands in the way of the camera thins out: no sorting needed.
instance uniform float veil = 0.0;

bool is_veiled(vec2 at) {
	if (veil <= 0.0) {
		return false;
	}
	vec2 at4 = mod(floor(at), 4.0);
	vec2 at2 = mod(at4, 2.0);
	vec2 of2 = floor(at4 * 0.5);
	// Bayer's 4 by 4 pattern
	float fine = mod(2.0 * at2.x + 3.0 * at2.y, 4.0);
	float coarse = mod(2.0 * of2.x + 3.0 * of2.y, 4.0);
	return (4.0 * fine + coarse + 0.5) / 16.0 < veil;
}
