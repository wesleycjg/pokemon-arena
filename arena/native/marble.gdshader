shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;
uniform vec4 stone_color : source_color = vec4(0.15,0.19,0.20,1.0);
uniform sampler2D grain_map : repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D detail_normal : hint_normal, repeat_enable, filter_linear_mipmap_anisotropic;
uniform bool detail_enabled = true;
varying vec3 world_position;
float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p) {
 vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p) {
 float v=0.0,a=0.5;
 for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=0.5;}
 return v;
}
void vertex(){world_position=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;}
void fragment(){
 vec2 p=world_position.xz;
 float cloud=fbm(p*0.32);
 float warped=p.x*0.42+p.y*0.65+cloud*4.2+fbm(p*0.8)*1.6;
 float vein=1.0-smoothstep(0.005,0.035+fwidth(warped),abs(sin(warped)));
 float fine=texture(grain_map,p*0.7).r;
 vec2 tile=abs(fract(p/2.8)-0.5);
 float seam=smoothstep(0.494-fwidth(p.x)*0.1,0.499,max(tile.x,tile.y));
 vec3 base=stone_color.rgb*mix(0.72,1.2,cloud);
 ALBEDO=mix(base,vec3(0.56,0.57,0.52),vein*0.22)*(1.0-seam*0.35);
 METALLIC=0.0;
 ROUGHNESS=clamp(0.32+fine*0.12+seam*0.38-vein*0.04,0.28,0.85);
 SPECULAR=0.35;
 AO=1.0-seam*0.3;
 if(detail_enabled) { NORMAL_MAP=texture(detail_normal,p*0.7).rgb; NORMAL_MAP_DEPTH=0.022; }
}
