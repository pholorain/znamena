shader_type canvas_item;

void fragment() {
	float y = UV.y;
	float a = 0.0;
	if (y < 0.22) {
		a = mix(0.18, 0.0, y / 0.22);
	} else if (y > 0.70) {
		a = mix(0.0, 0.38, (y - 0.70) / 0.30);
	}
	COLOR = vec4(0.0, 0.0, 0.0, a);
}
