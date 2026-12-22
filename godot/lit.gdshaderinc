// Light in two tones, the same as on the objects; what is wet or glass keeps a clear highlight.
void light() {
	float nl = dot(NORMAL, LIGHT);
	float tone = smoothstep(0.02, 0.14, nl);
	if (LIGHT_IS_DIRECTIONAL) {
		tone *= smoothstep(0.25, 0.6, ATTENUATION);
		DIFFUSE_LIGHT += LIGHT_COLOR / PI * mix(vec3(0.10, 0.13, 0.22), vec3(0.72), tone);
	} else {
		DIFFUSE_LIGHT += LIGHT_COLOR / PI * ATTENUATION * mix(0.12, 0.8, tone);
	}
	float shine = 1.0 - ROUGHNESS;
	if (shine > 0.3 && nl > 0.0) {
		float s = pow(max(dot(NORMAL, normalize(LIGHT + VIEW)), 0.0), mix(20.0, 260.0, shine));
		SPECULAR_LIGHT += LIGHT_COLOR * ATTENUATION * smoothstep(0.35, 0.6, s) * shine * 0.5;
	}
}
