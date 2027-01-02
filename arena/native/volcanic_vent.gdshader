shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled;
uniform sampler2D grain_map : repeat_enable,filter_linear_mipmap;
uniform float strength=0.0;
void fragment(){
 float noise=texture(grain_map,UV*0.3).r;
 float edge=1.0-smoothstep(0.15,0.5,length(UV-0.5)+(noise-0.5)*0.17);
 ALBEDO=mix(vec3(1.0,0.12,0.01),vec3(1.0,0.62,0.1),noise);
 EMISSION=ALBEDO*0.6;ALPHA=edge*strength;
}
