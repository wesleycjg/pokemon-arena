shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled;
uniform sampler2D grain_map : repeat_enable,filter_linear_mipmap;
uniform sampler2D flame_map : repeat_disable,filter_linear_mipmap;
varying vec4 life;
void vertex(){
 life=INSTANCE_CUSTOM;
 MODELVIEW_MATRIX=VIEW_MATRIX*mat4(
 vec4(INV_VIEW_MATRIX[0].xyz*length(MODEL_MATRIX[0].xyz),0.0),
 vec4(INV_VIEW_MATRIX[1].xyz*length(MODEL_MATRIX[1].xyz),0.0),
 vec4(INV_VIEW_MATRIX[2].xyz*length(MODEL_MATRIX[2].xyz),0.0),MODEL_MATRIX[3]);
}
void fragment(){
 float shape=texture(flame_map,UV).r;
 float grain=texture(grain_map,UV*1.4+vec2(life.r,life.g*1.8)).r;
 float alpha=smoothstep(0.08,0.6,shape)*(0.7+grain*0.3)*life.a;
 vec3 hot=mix(vec3(1.0,0.12,0.008),vec3(1.0,0.73,0.19),shape);
 ALBEDO=hot;EMISSION=hot*0.65;ALPHA=alpha;
}
