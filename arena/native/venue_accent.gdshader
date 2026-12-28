shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled;
uniform vec4 tint : source_color = vec4(1.0,0.9,0.65,0.08);
uniform float motion_time = 0.0;
uniform float motion = 1.0;
uniform bool shaft = true;
void vertex(){
 if(!shaft) VERTEX.x+=sin(motion_time*motion*1.2+VERTEX.y*2.5)*UV.y*0.13*motion;
}
void fragment(){
 float edge=pow(max(0.0,sin(UV.x*3.14159)),2.0);
 float taper=smoothstep(0.0,0.18,UV.y)*(1.0-smoothstep(0.6,1.0,UV.y));
 float bands=0.75+0.25*sin(UV.x*38.0+motion_time*motion*0.15);
 ALBEDO=tint.rgb;
 ALPHA=tint.a*(shaft?edge*taper*bands:1.0);
}
