shader_type spatial;
render_mode unshaded, blend_mix, cull_disabled, depth_draw_never;
uniform vec4 tint : source_color = vec4(0.9,0.98,1.0,1.0);
uniform float progress = 0.0;
void vertex() {
 MODELVIEW_MATRIX=VIEW_MATRIX*mat4(
  vec4(INV_VIEW_MATRIX[0].xyz*length(MODEL_MATRIX[0].xyz),0.0),
  vec4(INV_VIEW_MATRIX[1].xyz*length(MODEL_MATRIX[1].xyz),0.0),
  vec4(INV_VIEW_MATRIX[2].xyz*length(MODEL_MATRIX[2].xyz),0.0),MODEL_MATRIX[3]);
}
void fragment() {
 vec2 p=UV-0.5;
 float angle=atan(p.y,p.x);
 float edge=length(p)+sin(angle*7.0+progress*2.0)*0.025+sin(angle*11.0)*0.015;
 float cloud=1.0-smoothstep(0.20,0.47,edge);
 ALBEDO=mix(tint.rgb,vec3(1.0),cloud);
 EMISSION=tint.rgb*cloud*0.22;
 ALPHA=cloud*tint.a*0.96;
}
