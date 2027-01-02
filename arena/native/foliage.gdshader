shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;
uniform vec4 leaf_color : source_color = vec4(0.2,0.34,0.13,1.0);
uniform float motion_time = 0.0;
uniform float motion = 1.0;
uniform float subsurface = 0.0;
varying vec3 leaf_tint;
void vertex(){
 vec3 p=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;
 float sway=sin(motion_time*1.4+p.x*0.8+p.z*0.6)*0.045+sin(motion_time*2.1+p.z)*0.015;
 VERTEX.x+=sway*UV.y*motion;
 leaf_tint=COLOR.rgb;
}
void fragment(){
 float vein=1.0-smoothstep(0.01,0.05,abs(UV.x-0.5));
 ALBEDO=leaf_color.rgb*leaf_tint*mix(0.85,1.15,UV.y)+vec3(0.025)*vein;
 ROUGHNESS=0.84; METALLIC=0.0; SPECULAR=0.25;
 BACKLIGHT=ALBEDO*0.22;
#if CURRENT_RENDERER == RENDERER_FORWARD_PLUS
 SSS_STRENGTH=subsurface;
#endif
}
