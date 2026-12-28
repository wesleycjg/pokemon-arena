shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, shadows_disabled;
uniform vec4 tint : source_color = vec4(0.35,0.72,0.9,1.0);
uniform float motion_time = 0.0;
uniform float motion = 1.0;
uniform float intensity = 0.35;
uniform float impulse = 0.0;
void fragment(){
 vec2 p=UV*2.0-1.0;
 float r=length(p),a=atan(p.y,p.x);
 float ring=exp(-abs(r-0.88)*155.0)*0.8+exp(-abs(r-0.92)*48.0)*0.12;
 float segments=pow(0.5+0.5*cos(a*12.0-motion_time*motion*0.20),10.0);
 float sweep=pow(0.5+0.5*cos(a-motion_time*motion*0.35),16.0);
 float wake=exp(-abs(r-mix(0.25,0.85,1.0-impulse))*42.0)*impulse;
 ALBEDO=tint.rgb;
 ALPHA=(ring*(0.28+segments*0.3+sweep*0.6)+wake*0.65)*intensity;
}
