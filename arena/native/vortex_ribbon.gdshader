shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled;
uniform sampler2D grain_map : repeat_enable,filter_linear_mipmap;
uniform float strength=0.0;
uniform float phase=0.0;
void fragment(){
 float noise=texture(grain_map,vec2(UV.x*0.35,UV.y*0.35-phase*0.25)).r;
 float fine=texture(grain_map,vec2(UV.x*1.1,UV.y*0.8-phase*0.45)).r;
 float edge=1.0-smoothstep(0.12,0.49,abs(UV.x-0.5)+(noise-0.5)*0.18);
 float broken=smoothstep(0.20,0.48,noise+fine*0.18);
 vec3 hot=mix(vec3(0.92,0.055,0.003),vec3(1.0,0.57,0.045),noise);
 ALBEDO=hot;EMISSION=hot*0.45;ALPHA=edge*broken*strength;
}
