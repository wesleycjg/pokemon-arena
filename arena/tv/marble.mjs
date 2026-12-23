import * as T from 'three';
// Same veining and polished finish as native/marble.gdshader.
export function marbleMaterial(color){const m=new T.MeshStandardMaterial({color,roughness:.22,metalness:.24});m.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec3 marblePosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmarblePosition=(modelMatrix*vec4(position,1.0)).xyz;');
 shader.fragmentShader=`varying vec3 marblePosition;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 float fbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=0.5;}return v;}
 `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 p=marblePosition.xz*.6;float cloud=fbm(p);float flow=sin(p.x*1.2+p.y*.9+cloud*7.0+fbm(p*2.5)*2.0);
 float vein=pow(1.0-abs(flow),22.0);float hairline=pow(1.0-abs(sin(p.y*3.0+p.x+fbm(p*3.0)*7.0)),48.0);
 diffuseColor.rgb=mix(diffuseColor.rgb*mix(.65,1.4,cloud),vec3(.56,.74,.70),vein*.34+hairline*.12);`);
 };return m;}
