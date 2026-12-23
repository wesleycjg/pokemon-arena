shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;
uniform vec4 stone_color : source_color = vec4(0.025,0.22,0.25,1.0);
varying vec3 world_position;
float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p) {
 vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p) {
 float v=0.0,a=0.5;
 for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=0.5;}
 return v;
}
void vertex(){world_position=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;}
void fragment(){
 vec2 p=world_position.xz*0.6;
 float cloud=fbm(p);
 float flow=sin(p.x*1.2+p.y*0.9+cloud*7.0+fbm(p*2.5)*2.0);
 float vein=pow(1.0-abs(flow),22.0);
 float hairline=pow(1.0-abs(sin(p.y*3.0+p.x+fbm(p*3.0)*7.0)),48.0);
 vec3 base=stone_color.rgb*mix(0.65,1.4,cloud);
 ALBEDO=mix(base,vec3(0.56,0.74,0.70),vein*0.34+hairline*0.12);
 METALLIC=0.24;
 ROUGHNESS=0.18+cloud*0.1;
 SPECULAR=0.85;
}
