shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;
uniform vec4 water_color : source_color = vec4(0.05,0.33,0.48,1.0);
uniform vec4 foam_color : source_color = vec4(0.5,0.85,0.9,1.0);
uniform float motion = 1.0;
uniform float glow = 0.0;
uniform bool waterfall = false;
varying vec3 world_position;
void vertex(){
 if(!waterfall){VERTEX.y+=sin(VERTEX.x*0.5+TIME*motion*0.7)*0.035+cos(VERTEX.z*0.8+TIME*motion*0.5)*0.025;}
 world_position=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;
}
void fragment(){
 float t=TIME*motion;
 float wave=sin(world_position.x*1.8+t*0.6)*sin(world_position.z*1.4-t*0.4);
 if(waterfall){wave=sin(UV.x*90.0+sin(UV.y*8.0-t*3.0))*sin(UV.y*30.0-t*8.0);}
 float foam=smoothstep(0.67,1.0,wave);
 ALBEDO=mix(water_color.rgb,foam_color.rgb,foam*0.38);
 ROUGHNESS=waterfall?0.45:0.16;
 METALLIC=0.22;
 SPECULAR=0.8;
 EMISSION=ALBEDO*glow;
}
