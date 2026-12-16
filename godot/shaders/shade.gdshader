shader_type canvas_item;

void fragment() {
	float x = UV.x;
	float a;
	if (x < 0.42) {
		a = mix(0.02, 0.04, x / 0.42);
	} else if (x < 0.64) {
		a = mix(0.04, 0.74, (x - 0.42) / 0.22);
	} else {
		a = mix(0.74, 0.90, (x - 0.64) / 0.36);
	}
	COLOR = vec4(0.0, 0.0, 0.0, a);
}
