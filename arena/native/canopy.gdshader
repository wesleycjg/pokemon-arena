shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;
uniform vec4 leaf_color : source_color = vec4(0.2,0.4,0.16,1.0);
uniform float motion_time = 0.0;
uniform float motion = 1.0;
varying vec3 local_position;
varying vec3 tint;
void vertex(){
 local_position=VERTEX; tint=COLOR.rgb;
 vec3 origin=MODEL_MATRIX[3].xyz;
 float breeze=sin(motion_time*0.72+origin.x*0.19+origin.z*0.15)*0.006;
 VERTEX.x+=(breeze+sin(motion_time*1.45+VERTEX.z*21.0)*0.0015)*smoothstep(0.20,0.9,VERTEX.y)*motion;
}
void fragment(){
 float dapples=sin(local_position.x*145.0+sin(local_position.z*94.0))*sin(local_position.y*157.0)*0.035;
 float crown_light=smoothstep(0.2,0.95,local_position.y);
 ALBEDO=leaf_color.rgb*tint*mix(0.68,1.24,crown_light)*(1.0+dapples);
 ROUGHNESS=0.88; SPECULAR=0.14;
 BACKLIGHT=leaf_color.rgb*0.17;
 AO=mix(0.76,1.0,crown_light); AO_LIGHT_AFFECT=0.5;
}
