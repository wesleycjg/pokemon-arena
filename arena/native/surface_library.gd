extends RefCounted
## Original procedural maps, in metres. Shared once across all venues/materials.
static var height_map: NoiseTexture2D
static var normal_map: NoiseTexture2D

static func prepare():
	if height_map: return
	var noise = FastNoiseLite.new()
	noise.seed = 15148
	noise.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	noise.frequency = 0.026
	noise.fractal_octaves = 4
	noise.fractal_gain = 0.48
	height_map = NoiseTexture2D.new()
	height_map.width = 512
	height_map.height = 512
	height_map.seamless = true
	height_map.generate_mipmaps = true
	height_map.noise = noise
	normal_map = NoiseTexture2D.new()
	normal_map.width = 512
	normal_map.height = 512
	normal_map.seamless = true
	normal_map.generate_mipmaps = true
	normal_map.as_normal_map = true
	normal_map.bump_strength = 3.0
	normal_map.noise = noise

static func bind(material: ShaderMaterial):
	prepare()
	material.set_shader_parameter("grain_map",height_map)
	material.set_shader_parameter("detail_normal",normal_map)

static func grain() -> Texture2D:
	prepare()
	return height_map

static func stone(color: Color, kind: int = 0) -> ShaderMaterial:
	var material = ShaderMaterial.new()
	material.shader = preload("res://surface.gdshader")
	material.set_shader_parameter("base_color",color)
	material.set_shader_parameter("surface_kind",kind)
	bind(material)
	return material
