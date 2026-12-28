shader_type spatial;
// Fine overlapping trim uses authored recess shading; avoid Compatibility self-shadow striping.
// Meshes still cast onto the landscape.
render_mode diffuse_burley, specular_schlick_ggx, shadows_disabled;
uniform vec4 base_color : source_color = vec4(1.0);
uniform int finish = 0;
uniform float grain = 0.04;
uniform bool warm = false;
varying vec3 local_position;
void vertex() { local_position=VERTEX; }
void fragment() {
 vec3 p=local_position;
 // Very low contrast brush-like colour variation, without noisy stone on plaster.
 float variation=sin(p.x*8.1+p.z*3.7)*sin(p.y*11.3+p.z*6.2);
 ALBEDO=base_color.rgb*COLOR.rgb*(1.0+variation*grain);
 ROUGHNESS=finish==1?0.23:(finish==2?0.36:0.84);
 METALLIC=finish==2?0.55:0.0;
 SPECULAR=finish==1?0.50:0.28;
 if(warm) { EMISSION=base_color.rgb*0.16; }
}
