shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled;
uniform vec4 tint : source_color = vec4(0.6,0.7,0.8,0.08);
uniform sampler2D grain_map : repeat_enable, filter_linear_mipmap;
uniform float motion_time = 0.0;
uniform float motion = 1.0;
uniform bool motes = false;
uniform bool falling = false;
varying float seed;
void vertex(){
 seed=INSTANCE_CUSTOM.x;
 if(motes){
  MODELVIEW_MATRIX=VIEW_MATRIX*mat4(INV_VIEW_MATRIX[0],INV_VIEW_MATRIX[1],INV_VIEW_MATRIX[2],MODEL_MATRIX[3]);
  float t=motion_time*motion;
  VERTEX+=vec3(sin(t*0.35+seed*13.0)*0.25,cos(t*0.4+seed*9.0)*0.2,0.0);
  if(falling) VERTEX.y-=mod(t*0.24+seed*3.0,3.0)-seed*3.0;
 }
}
void fragment(){
 vec2 p=UV-vec2(0.5);
 float edge=1.0-smoothstep(0.12,0.5,length(p));
 float noise=texture(grain_map,UV*vec2(3.0,1.2)+vec2(motion_time*motion*0.003,0.0)).r;
 ALBEDO=tint.rgb;
 ALPHA=tint.a*edge*(motes?1.0:smoothstep(0.25,0.75,noise));
}
