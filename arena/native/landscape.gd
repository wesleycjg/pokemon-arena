extends RefCounted
## Seeded continuous terrain, independent of the battle floor. Original geometry.
static func build(stage):
	var id = str(stage.location.id)
	var noise = FastNoiseLite.new()
	noise.seed = id.hash() & 0x7fffffff
	noise.frequency = 0.012
	noise.fractal_octaves = 2
	var surface = SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	surface.set_smooth_group(0)
	var width = 160
	var depth = 100
	var vertices = PackedVector3Array()
	for z in range(depth+1):
		for x in range(width+1):
			var p = Vector3(-120+float(x)*240/width,0,-185+float(z)*150/depth)
			var n = noise.get_noise_2d(p.x,p.z)
			var ridge = pow(1.0-absf(n),2.0)
			var scale = 18.0 if id in ["moon","seafoam","indigo"] else 13.0
			var valley = lerpf(0.30,1.0,smoothstep(8,65,absf(p.x)))
			p.y = (ridge*scale*valley+sin(p.x*0.035)*1.3)*(1.0-smoothstep(-90,-35,p.z))-1.0
			vertices.append(p)
	for z in range(depth):
		for x in range(width):
			var i = z*(width+1)+x
			for v in [i,i+1,i+width+1,i+1,i+width+2,i+width+1]:
				surface.set_uv(Vector2(vertices[v].x,vertices[v].z)*0.08)
				surface.add_vertex(vertices[v])
	surface.index()
	surface.generate_normals()
	var mesh = surface.commit()
	var node = MeshInstance3D.new()
	node.name = "Landscape"
	node.mesh = mesh
	node.layers = 2
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var material = ShaderMaterial.new()
	material.shader = preload("res://landscape.gdshader")
	material.set_shader_parameter("grain_map",preload("res://surface_library.gd").grain())
	var meadow = Color("5b8552") if id in ["pallet","viridian","cerulean"] else Color("bed5da") if id=="seafoam" else Color(stage.location.ground)
	material.set_shader_parameter("meadow",meadow)
	material.set_shader_parameter("cliff",Color(stage.location.stone).lightened(0.12))
	node.material_override = material
	stage.add_child(node)

static func volcano(stage):
	var volcano_scene=preload("res://volcano.gd").new()
	stage.add_child(volcano_scene)
	volcano_scene.build(stage)
	stage.volcano=volcano_scene
