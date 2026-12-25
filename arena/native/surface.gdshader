shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;
uniform vec4 base_color : source_color = vec4(0.36,0.35,0.32,1.0);
uniform sampler2D grain_map : repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D detail_normal : hint_normal, repeat_enable, filter_linear_mipmap_anisotropic;
// stone, mossy stone, dirt, sand, grass, bark, ice, masonry
uniform int surface_kind = 0;
uniform bool detail_enabled = true;
uniform float grain_scale = 0.32;
varying vec3 world_position;
varying vec3 world_normal;
float hash(vec3 p) { p=fract(p*0.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float noise(vec3 p) {
 vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
void vertex() {
 world_position=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;
 world_normal=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}
void fragment() {
 vec3 p=world_position, n=normalize(world_normal);
 vec3 weights=pow(abs(n),vec3(4.0)); weights/=max(dot(weights,vec3(1.0)),0.001);
 float macro=noise(p*0.19)+noise(p*0.43+vec3(19.7,4.3,1.9))*0.35;
 vec3 q=p*grain_scale+vec3(macro*0.17);
 float grain=texture(grain_map,q.yz).r*weights.x+texture(grain_map,q.xz).r*weights.y+texture(grain_map,q.xy).r*weights.z;
 float bands=sin(p.y*9.0+noise(p*0.6)*5.0+p.x*0.25)*0.5+0.5;
 float fissure=abs(sin(p.y*2.3+noise(p*0.72)*8.0));
 float crack=1.0-smoothstep(0.015,0.055+fwidth(fissure),fissure);
 vec3 color=base_color.rgb*mix(0.65,1.22,macro)*mix(0.82,1.12,grain);
 float roughness=0.79+grain*0.16;
 crack*=smoothstep(0.57,0.85,noise(p*0.37+vec3(7.2)));
 float crevice=0.0;
 if(surface_kind<=1) {
  color*=mix(0.91,1.04,bands); color*=1.0-crack*0.17; crevice=crack*0.22;
  if(surface_kind==1) {
   float moss=smoothstep(0.55,0.9,macro)*smoothstep(-0.05,0.65,n.y);
   color=mix(color,vec3(0.12,0.19,0.075)*mix(0.6,1.2,grain),moss*0.75);
  }
 } else if(surface_kind==3) { color*=mix(0.92,1.08,sin(p.x*5.0+macro*3.0)); }
 else if(surface_kind==4) {
  float soil=smoothstep(0.62,0.92,macro);
  color=mix(color,vec3(0.20,0.16,0.09),soil*0.65);
 } else if(surface_kind==5) {
  float bark=pow(abs(sin(p.x*13.0+p.z*11.0+noise(p*2.0)*2.0)),4.0);
  color*=mix(0.55,1.05,bark); crevice=(1.0-bark)*0.32;
 } else if(surface_kind==6) { roughness=mix(0.12,0.33,grain); color=mix(color,vec3(0.7,0.85,0.88),crack*0.65); }
 else if(surface_kind==7) {
  vec2 joint=abs(fract(vec2(p.x+p.z,p.y)*vec2(0.75,1.5))-0.5);
  float seam=smoothstep(0.47,0.49,max(joint.x,joint.y));
  color*=1.0-seam*0.45; crevice=seam*0.35;
 }
 if(detail_enabled) {
  vec3 nx=texture(detail_normal,q.yz*3.0).xyz*2.0-1.0;
  vec3 ny=texture(detail_normal,q.xz*3.0).xyz*2.0-1.0;
  vec3 nz=texture(detail_normal,q.xy*3.0).xyz*2.0-1.0;
  vec3 mapped=vec3(nx.z*sign(n.x),nx.x,nx.y)*weights.x+vec3(ny.x,ny.z*sign(n.y),ny.y)*weights.y+vec3(nz.x,nz.y,nz.z*sign(n.z))*weights.z;
  NORMAL=normalize(mat3(VIEW_MATRIX)*normalize(mix(n,normalize(mapped),0.28)));
 }
 ALBEDO=color; ROUGHNESS=clamp(roughness,0.08,1.0); METALLIC=0.0; SPECULAR=0.35;
 AO=1.0-crevice; AO_LIGHT_AFFECT=0.45;
}
