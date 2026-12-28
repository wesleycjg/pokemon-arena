shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled;
uniform sampler2D grain_map : repeat_enable,filter_linear_mipmap;
uniform float strength=0.0;
uniform float phase=0.0;
void vertex(){
 float wave=sin(UV.y*14.0-phase*9.0+UV.x*6.283)*0.24;
 VERTEX.xz*=1.0+wave;
}
void fragment(){
 float noise=texture(grain_map,vec2(UV.x*0.55+phase*0.1,UV.y*0.65+phase*0.32)).r;
 float spiral=sin(UV.x*18.849+UV.y*14.0+phase*13.0)*0.5+0.5;
 float shape=smoothstep(0.30,0.61,noise+spiral*0.17);
 float ends=smoothstep(0.0,0.14,UV.y)*(1.0-smoothstep(0.9,1.0,UV.y));
 vec3 hot=mix(vec3(0.97,0.07,0.004),vec3(1.0,0.52,0.075),shape*0.8);
 ALBEDO=hot;EMISSION=hot*0.3;ALPHA=shape*strength*ends*smoothstep(0.05,0.7,abs(dot(normalize(NORMAL),normalize(VIEW))))*0.75;
}
