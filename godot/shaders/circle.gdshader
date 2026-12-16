shader_type canvas_item;

void fragment() {
	vec2 uv = UV - vec2(0.5);
	if (dot(uv, uv) > 0.25) {
		discard;
	}
	COLOR = texture(TEXTURE, UV);
}
