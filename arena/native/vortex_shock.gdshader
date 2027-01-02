shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled;
uniform sampler2D grain_map : repeat_enable,filter_linear_mipmap;
uniform float strength=0.0;
uniform float phase=0.0;
void fragment(){
 float radius=length(UV-0.5)*2.0;
 float noise=texture(grain_map,UV*3.0+vec2(phase)).r;
 float ring=smoothstep(0.61,0.82,radius)*(1.0-smoothstep(0.85,1.0,radius));
 ALBEDO=vec3(1.0,0.48,0.06);EMISSION=ALBEDO*0.3;
 ALPHA=ring*strength*(0.5+noise*0.5);
}
