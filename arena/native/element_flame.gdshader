shader_type spatial;
render_mode unshaded, blend_mix, cull_disabled, depth_draw_never;
uniform sampler2D grain_map : repeat_enable, filter_linear_mipmap;
uniform sampler2D flame_map : filter_linear_mipmap, repeat_disable;
uniform vec4 tint : source_color = vec4(1.0,0.2,0.03,1.0);
uniform float progress = 0.0;
void vertex() {
 // Camera-facing geometry retains the particle's world-space scale.
 MODELVIEW_MATRIX=VIEW_MATRIX*mat4(
  vec4(INV_VIEW_MATRIX[0].xyz*length(MODEL_MATRIX[0].xyz),0.0),
  vec4(INV_VIEW_MATRIX[1].xyz*length(MODEL_MATRIX[1].xyz),0.0),
  vec4(INV_VIEW_MATRIX[2].xyz*length(MODEL_MATRIX[2].xyz),0.0),MODEL_MATRIX[3]);
}
void fragment() {
 float h=1.0-UV.y;
 float grain=texture(grain_map,vec2(UV.x*1.3,h*1.8-progress*0.9)).r;
 vec2 uv=UV+vec2((grain-0.5)*0.07*h,sin(progress*7.0)*0.018);
 float shape=texture(flame_map,clamp(uv,vec2(0.0),vec2(1.0))).r;
 float flame=smoothstep(0.025,0.64,shape);
 vec3 hot=mix(vec3(0.95,0.055,0.004),vec3(1.0,0.55,0.035),smoothstep(0.12,0.8,shape));
 ALBEDO=hot; EMISSION=hot*0.3; ALPHA=flame*tint.a*0.9;
}
