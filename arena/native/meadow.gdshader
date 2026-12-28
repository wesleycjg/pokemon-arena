shader_type spatial;
render_mode diffuse_burley;
uniform vec4 grass_color : source_color = vec4(0.3,0.45,0.2,1.0);
uniform sampler2D grain_map : repeat_enable, filter_linear_mipmap_anisotropic;
varying vec3 world;
void vertex(){world=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;}
void fragment(){
 float broad=texture(grain_map,world.xz*0.025).r;
 float flecks=texture(grain_map,world.xz*1.1).r;
 ALBEDO=grass_color.rgb*mix(0.82,1.16,broad)*mix(0.95,1.04,flecks);
 ROUGHNESS=0.96;SPECULAR=0.1;
}
