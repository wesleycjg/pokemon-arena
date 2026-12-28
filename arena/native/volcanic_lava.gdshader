shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx, cull_disabled;
uniform sampler2D grain_map : repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D detail_normal : hint_normal, repeat_enable, filter_linear_mipmap_anisotropic;
uniform float motion_time=0.0;
uniform float motion=1.0;
uniform bool pool=false;
void fragment(){
 float t=motion_time*motion;
 vec2 p=UV*vec2(pool?0.6:0.35,pool?0.6:0.45);
 vec2 flow=vec2(0.006,-0.035)*t;
 float grain=texture(grain_map,p+flow).r;
 float small=texture(grain_map,p*2.1+flow*1.15).r;
 float edge=pool?0.0:smoothstep(0.27,0.49,abs(UV.x-0.5)+(small-0.5)*0.09);
 float crust=smoothstep(0.55,0.73,grain+small*0.08);
 float hot=(1.0-crust)*(1.0-edge);
 vec3 melt=mix(vec3(0.94,0.10,0.006),vec3(1.0,0.62,0.10),1.0-smoothstep(0.22,0.46,grain));
 ALBEDO=mix(vec3(0.075,0.042,0.037),vec3(0.025,0.024,0.026),max(crust,edge));
 EMISSION=melt*hot*1.35;
 ROUGHNESS=mix(0.48,0.94,max(crust,edge));METALLIC=0.0;SPECULAR=0.22;
 vec3 a=texture(detail_normal,p+flow).rgb*2.0-1.0;
 vec3 b=texture(detail_normal,p*2.1-flow*0.35).rgb*2.0-1.0;
 NORMAL_MAP=normalize(vec3(a.xy+b.xy,2.3))*0.5+0.5;NORMAL_MAP_DEPTH=0.45;
}
