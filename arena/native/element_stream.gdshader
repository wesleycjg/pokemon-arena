shader_type spatial;
render_mode cull_disabled, blend_mix, depth_draw_never, shadows_disabled;
uniform vec4 tint : source_color = vec4(0.24,0.64,0.82,0.7);
uniform float progress = 0.0;
void fragment(){
 float streak=sin(UV.y*70.0-progress*38.0+sin(UV.x*25.0)*2.0)*0.5+0.5;
 float foam=pow(streak,7.0)*0.55;
 ALBEDO=mix(tint.rgb,vec3(0.84,0.96,1.0),foam);
 ROUGHNESS=0.18+foam*0.45; SPECULAR=0.55; METALLIC=0.0;
 EMISSION=tint.rgb*0.35;
 ALPHA=tint.a*(0.65+streak*0.2)*smoothstep(0.0,0.08,UV.y)*(1.0-smoothstep(0.94,1.0,UV.y));
}
