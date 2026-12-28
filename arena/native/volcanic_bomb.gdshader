shader_type spatial;
render_mode diffuse_burley,specular_schlick_ggx;
uniform sampler2D grain_map : repeat_enable,filter_linear_mipmap;
varying vec3 local;
varying vec4 life;
void vertex(){local=VERTEX;life=INSTANCE_CUSTOM;}
void fragment(){
 float crust=texture(grain_map,local.xy*1.7+vec2(life.r*7.0,local.z)).r;
 float fissure=1.0-smoothstep(0.31,0.54,crust);
 ALBEDO=vec3(0.09,0.045,0.028);ROUGHNESS=0.82;SPECULAR=0.2;
 EMISSION=mix(vec3(1.0,0.66,0.13),vec3(0.8,0.075,0.005),life.g)*fissure*(2.8-life.g*1.6);
}
