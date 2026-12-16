shader_type canvas_item;

uniform float rain = 0.0;

void fragment() {
	float t = TIME;
	if (rain < 0.5) {
		vec2 cell = fract(UV * vec2(22.0, 14.0) + vec2(t * 0.03, t * 0.11));
		float flake = smoothstep(0.22, 0.0, length(cell - vec2(0.5)));
		float mist = 0.18 + 0.06 * sin(UV.y * 16.0 + t * 0.8);
		COLOR = vec4(0.80, 0.90, 1.0, mist + flake * 0.45);
	} else {
		float streak = fract(UV.y * 7.0 - t * 1.05 + UV.x * 2.4);
		float line = smoothstep(0.0, 0.05, streak) * smoothstep(0.20, 0.05, streak);
		float col = step(0.55, fract(UV.x * 34.0));
		COLOR = vec4(0.62, 0.76, 0.95, line * col * 0.62 + 0.14);
	}
}
