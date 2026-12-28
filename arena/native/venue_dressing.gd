extends RefCounted
## Original native geometry, built once per venue. No external assets or gameplay.
static func build(stage):
	var id = str(stage.location.id)
	var accent = Color(stage.location.accent)
	var rng = RandomNumberGenerator.new()
	rng.seed = id.hash()+7391
	# Small environmental silhouettes outside the fighting area, in one draw batch.
	var batch = MultiMesh.new()
	batch.transform_format = MultiMesh.TRANSFORM_3D
	batch.use_colors = true
	var mesh: Mesh
	if id in ["pallet","viridian","cerulean"]:
		var blades = SurfaceTool.new()
		blades.begin(Mesh.PRIMITIVE_TRIANGLES)
		for i in range(3):
			var basis = Basis(Vector3.UP,float(i)*PI/3.0)
			var points = [Vector3(-0.045,0,0),Vector3(0.045,0,0),Vector3(0.025,0.25,0.035),Vector3(-0.025,0.25,0.035),Vector3(0.04,0.54,0.11)]
			for index in [0,2,1,0,3,2,3,4,2]:
				blades.set_uv(Vector2(points[index].x*8+0.5,points[index].y/0.54))
				blades.add_vertex(basis*points[index])
		blades.generate_normals()
		mesh = blades.commit()
	else:
		mesh = preload("res://rock_geometry.gd").get_mesh(4)
	batch.mesh = mesh
	batch.instance_count = 2800 if id in ["pallet","viridian","cerulean"] else 90
	for i in range(batch.instance_count):
		var a = PI+rng.randf()*PI
		var radius = rng.randf_range(13.2,22.0)
		var at = Vector3(cos(a)*radius,-0.78,sin(a)*radius-5)
		if id=="cerulean": at = Vector3((-1 if i%2==0 else 1)*rng.randf_range(19,24),-0.35,rng.randf_range(-21,-12))
		var size = Vector3.ONE*rng.randf_range(0.09,0.25) if not id in ["pallet","viridian","cerulean"] else Vector3.ONE*rng.randf_range(0.65,1.5)
		batch.set_instance_transform(i,Transform3D(Basis.from_euler(Vector3(0,a,0)).scaled(size),at))
		var color = Color("b6cf88") if id in ["pallet","viridian","cerulean"] else Color("a5d7dc") if id=="seafoam" else Color(stage.location.ground).lightened(0.12)
		batch.set_instance_color(i,color.darkened(rng.randf()*0.18))
	var node = MultiMeshInstance3D.new()
	node.multimesh = batch
	node.layers = 2
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var material = StandardMaterial3D.new()
	material.vertex_color_use_as_albedo = true
	material.roughness = 0.35 if id=="seafoam" else 0.9
	node.material_override = material
	if id in ["pallet","viridian","cerulean"]:
		var grass = ShaderMaterial.new()
		grass.shader = preload("res://foliage.gdshader")
		grass.set_shader_parameter("leaf_color",Color("9cc76c"))
		node.material_override = grass
		stage.wind_materials.append(grass)
	stage.add_child(node)
	stage.detail_batches.append(batch)
	# Soft shafts are behind the battle plane, kept away from Pokémon faces.
	for side in [-1,1]:
		var shaft = MeshInstance3D.new()
		var quad = QuadMesh.new()
		quad.size = Vector2(4.5,17)
		shaft.mesh = quad
		shaft.position = Vector3(side*12.5,8,-21)
		shaft.rotation.z = side*0.25
		shaft.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var glow = ShaderMaterial.new()
		glow.shader = preload("res://venue_accent.gdshader")
		glow.set_shader_parameter("tint",Color(accent,0.075 if id in ["moon","seafoam","viridian"] else 0.035))
		shaft.material_override = glow
		stage.wind_materials.append(glow)
		stage.add_child(shaft)
	# Mineral veins / shoreline lights / League footlights frame the same court.
	for side in [-1,1]:
		for n in range(4):
			var at = Vector3(side*(12.6+n*1.5),0.2,-8.5-n*2.8)
			var radius = 0.07 if id in ["moon","seafoam","cinnabar"] else 0.045
			var point = stage.round_shape(Vector3.ONE*radius,accent,at,true)
			stage.motions.append({"node":point,"at":at,"drift":Vector3(0,0.10,0),"phase":n*1.7,"speed":0.6})
			if n==0:
				var light = OmniLight3D.new()
				light.position = at+Vector3.UP*0.4
				light.light_color = accent
				light.light_energy = 0.32
				light.omni_range = 5
				light.shadow_enabled = false
				stage.add_child(light)
