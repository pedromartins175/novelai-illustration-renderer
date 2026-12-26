shader_type canvas_item;
// The light of the street. By day a picture is as it was drawn; by night it takes the dark blue of the air and the light that falls
// on that spot (light_map, one for the whole street). "below": how far the street sinks into the dark while she is on a roof.
uniform sampler2D light_map : filter_nearest;
uniform sampler2D roofs : filter_nearest;
uniform vec2 size = vec2(1.0);
uniform float night = 0.0;
uniform float below = 0.0;
uniform float sinks = 0.0;      // 0: never (she, things on a roof) – 1: always (people and things of the street) – 2: where the map says it is no roof
uniform float glows = 0.0;      // 1: this is the layer of what shines by itself
uniform vec3 air : source_color = vec3(0.40, 0.44, 0.68);
varying vec2 at;

void vertex() {
	at = (MODEL_MATRIX * vec4(VERTEX, 0.0, 1.0)).xy;
}

void fragment() {
	vec4 c = COLOR;
	vec2 uv = at / size;
	float down = sinks > 1.5 ? 1.0 - texture(roofs, uv).r : min(sinks, 1.0);
	if (glows > 0.5) {
		c.a *= night;
	} else {
		vec3 l = texture(light_map, uv).rgb * 2.0;
		c.rgb = mix(c.rgb, c.rgb * (air + l) + l * 0.03, night);
	}
	c.rgb *= 1.0 - 0.5 * below * down;
	COLOR = c;
}
