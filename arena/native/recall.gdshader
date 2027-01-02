shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never;
uniform float strength : hint_range(0.0,1.0) = 0.0;
void fragment() {
	ALBEDO = vec3(1.0,0.75,0.84);
	EMISSION = vec3(1.0,0.42,0.58)*0.45;
	ALPHA = strength*0.88;
}
