shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, cull_disabled, shadows_disabled;
uniform float strength = 0.34;
void fragment(){
 float radius=length((UV-vec2(0.5))*2.0);
 ALBEDO=vec3(0.025,0.035,0.045);
 ALPHA=(1.0-smoothstep(0.05,1.0,radius))*strength;
}
