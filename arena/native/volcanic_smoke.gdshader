shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never;
uniform sampler2D grain_map : repeat_enable, filter_linear_mipmap;
uniform float motion_time=0.0;
uniform float motion=1.0;
uniform float phase=0.0;
void fragment(){
 vec2 p=UV-0.5;
 float noise=texture(grain_map,UV*0.85+vec2(phase,-motion_time*motion*0.018)).r;
 float edge=1.0-smoothstep(0.18,0.5,length(p)+noise*0.10);
 ALBEDO=mix(vec3(0.29,0.24,0.31),vec3(0.58,0.51,0.55),noise);
 ALPHA=edge*smoothstep(0.24,0.7,noise)*0.44;
}
