shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled;
varying vec4 life;
void vertex(){life=INSTANCE_CUSTOM;}
void fragment(){
 float width=1.0-smoothstep(0.05,0.5,abs(UV.x-0.5));
 float tail=pow(1.0-UV.y,1.5)*smoothstep(0.0,0.14,UV.y);
 ALBEDO=mix(vec3(1.0,0.15,0.012),vec3(1.0,0.65,0.18),1.0-UV.y);
 EMISSION=ALBEDO*0.7;ALPHA=width*tail*life.a*(1.0-life.g*0.65)*0.75;
}
