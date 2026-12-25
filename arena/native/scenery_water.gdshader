shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;
uniform vec4 water_color : source_color = vec4(0.05,0.33,0.48,1.0);
uniform vec4 foam_color : source_color = vec4(0.5,0.85,0.9,1.0);
uniform float motion = 1.0;
uniform float glow = 0.0;
uniform bool waterfall = false;
uniform bool lava = false;
uniform float motion_time = 0.0;
uniform sampler2D grain_map : repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D detail_normal : hint_normal, repeat_enable, filter_linear_mipmap_anisotropic;
varying vec3 world_position;
void vertex(){
 if(!waterfall){VERTEX.y+=sin(VERTEX.x*0.5+motion_time*motion*0.7)*0.035+cos(VERTEX.z*0.8+motion_time*motion*0.5)*0.025;}
 world_position=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;
}
void fragment(){
 float t=motion_time*motion;
 vec2 p=waterfall?UV*vec2(3.0,1.3):world_position.xz*0.10;
 vec2 flow=waterfall?vec2(0.01,-0.24):vec2(0.025,0.013);
 vec3 a=texture(detail_normal,p+flow*t).rgb*2.0-1.0;
 vec3 b=texture(detail_normal,p*1.71-flow.yx*t).rgb*2.0-1.0;
 NORMAL_MAP=normalize(vec3(a.xy+b.xy,2.0))*0.5+0.5;
 NORMAL_MAP_DEPTH=waterfall?0.3:0.48;
 float grain=texture(grain_map,p+flow*t).r;
 float foam=smoothstep(0.60,0.78,grain)*smoothstep(0.38,0.65,texture(grain_map,p*2.3-flow*t).r);
 if(waterfall) foam=max(foam,smoothstep(0.77,1.0,UV.y)*grain);
 ALBEDO=mix(water_color.rgb,foam_color.rgb,foam*(waterfall?0.65:0.4));
 ROUGHNESS=mix(waterfall?0.38:0.12,0.75,foam);
 METALLIC=0.0; SPECULAR=0.5; EMISSION=vec3(0.0);
 if(lava){
  float crust=smoothstep(0.43,0.64,grain);
  ALBEDO=mix(vec3(0.17,0.045,0.018),vec3(0.035,0.028,0.025),crust);
  EMISSION=mix(vec3(1.0,0.32,0.035),vec3(0.65,0.04,0.005),grain)*(1.0-crust)*1.6;
  ROUGHNESS=mix(0.5,0.95,crust);
 }
}
