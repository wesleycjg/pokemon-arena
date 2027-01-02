shader_type spatial;
render_mode cull_disabled, depth_draw_never, diffuse_burley;
uniform float motion=1.0;
uniform float motion_time=0.0;
uniform bool pool=false;
uniform sampler2D grain_map : repeat_enable, filter_linear_mipmap_anisotropic;
void fragment(){
 float t=motion_time*motion;
 if(pool){
  float r=length((UV-0.5)*2.0);
  float n=texture(grain_map,UV*1.4-vec2(t*0.015)).r;
  float ripple=sin(r*38.0-t*2.2+n*2.0)*0.5+0.5;
  ALBEDO=vec3(0.66,0.88,0.89);
  ALPHA=(1.0-smoothstep(0.3,0.98,r))*mix(0.12,0.55,ripple)*smoothstep(0.24,0.58,n);
 }else{
  float n=texture(grain_map,vec2(UV.x*1.6,UV.y*0.16-t*0.20)).r;
  float streaks=texture(grain_map,vec2(UV.x*4.0,UV.y*0.12-t*0.37)).r;
  float edges=smoothstep(0.0,0.10,UV.x)*(1.0-smoothstep(0.90,1.0,UV.x));
  ALBEDO=mix(vec3(0.14,0.54,0.63),vec3(0.83,0.96,0.94),smoothstep(0.35,0.70,n*0.55+streaks*0.55));
  ALPHA=edges*mix(0.42,0.92,n)*smoothstep(0.0,0.05,UV.y);
 }
 ROUGHNESS=0.45;SPECULAR=0.25;
}
