shader_type sky;
uniform vec4 zenith : source_color = vec4(0.18,0.45,0.67,1.0);
uniform vec4 horizon : source_color = vec4(0.65,0.82,0.83,1.0);
uniform vec4 ground : source_color = vec4(0.2,0.3,0.25,1.0);
uniform float cloud_amount = 0.55;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
float clouds(vec2 p){float v=0.0,a=0.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.01+vec2(3.1,9.7);a*=0.5;}return v;}
void sky(){
 float elevation=max(EYEDIR.y,0.0);
 vec3 base=mix(horizon.rgb,zenith.rgb,pow(elevation,0.42));
 if(EYEDIR.y<0.0) base=mix(horizon.rgb,ground.rgb,smoothstep(0.0,0.25,-EYEDIR.y));
 if(EYEDIR.y>0.0){
  vec2 p=EYEDIR.xz/max(0.13,EYEDIR.y)*2.2;
  float n=clouds(p);
  float cover=smoothstep(0.50,0.73,n)*cloud_amount*smoothstep(0.0,0.10,EYEDIR.y);
  vec3 lit=mix(horizon.rgb*0.90,vec3(1.0,0.99,0.95),smoothstep(0.48,0.74,n));
  base=mix(base,lit,cover);
 }
 COLOR=base;
}
