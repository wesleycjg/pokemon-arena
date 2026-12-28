shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;
uniform vec4 meadow : source_color = vec4(0.26,0.42,0.16,1.0);
uniform vec4 cliff : source_color = vec4(0.32,0.36,0.33,1.0);
uniform sampler2D grain_map : repeat_enable, filter_linear_mipmap_anisotropic;
varying vec3 world;
varying vec3 local_normal;
void vertex(){ world=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz; local_normal=NORMAL; }
void fragment(){
 vec3 blend=pow(abs(local_normal),vec3(4.0)); blend/=max(dot(blend,vec3(1.0)),0.001);
 float grain=dot(vec3(texture(grain_map,world.yz*0.13).r,texture(grain_map,world.xz*0.13).r,texture(grain_map,world.xy*0.13).r),blend);
 float strata=sin(world.y*1.5+grain*3.0)*0.04;
 float slope=1.0-smoothstep(0.55,0.90,local_normal.y);
 ALBEDO=mix(meadow.rgb,cliff.rgb,slope)*mix(0.78,1.17,grain)+vec3(strata*slope);
 ROUGHNESS=0.94; SPECULAR=0.16; AO=0.85+grain*0.15;
}
