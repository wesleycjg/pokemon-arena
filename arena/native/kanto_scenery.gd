extends Node3D
var detail_batches = []
var reactive_props = []
var impact_strength = 0.0
var impact_time = 0.0

var locations = JSON.parse_string(FileAccess.get_file_as_string("res://kanto_locations.json"))
var location = {}
var reduced = false
var low = false
var clock = 0.0
var motions = []
var water_materials = []
var materials = {}
var rng = RandomNumberGenerator.new()
const Surfaces = preload("res://surface_library.gd")
const Rocks = preload("res://rock_geometry.gd")
var detailed_materials = []
var wind_materials = []
var leaf_batches = []
var atmosphere_batches = []

func build(id: String):
	for child in get_children():
		remove_child(child)
		child.queue_free()
	motions.clear()
	water_materials.clear()
	materials.clear()
	detailed_materials.clear()
	wind_materials.clear()
	leaf_batches.clear()
	atmosphere_batches.clear()
	detail_batches.clear()
	reactive_props.clear()
	impact_strength = 0.0
	clock = 0.0
	location = locations[0]
	for item in locations:
		if item.id==id: location=item
	rng.seed = str(location.id).hash()
	ground(Color(preload("res://venue_look.gd").get_look(str(location.id)).ground))
	preload("res://landscape.gd").build(self)
	match str(location.id):
		"pallet": pallet()
		"viridian": forest()
		"moon": moon()
		"cerulean": cerulean()
		"lavender": lavender()
		"seafoam": seafoam()
		"cinnabar": cinnabar()
		"indigo": indigo()
	add_atmosphere()
	preload("res://venue_dressing.gd").build(self)

func material(color: Color, glow=false, kind=0):
	var key = color.to_html()+str(glow)+str(kind)
	if materials.has(key): return materials[key]
	var m
	if glow:
		m = StandardMaterial3D.new()
		m.albedo_color = color
		m.roughness = 0.34
		m.emission_enabled = true
		m.emission = color
		m.emission_energy_multiplier = 0.25
	else:
		m = Surfaces.stone(color,kind)
		detailed_materials.append(m)
	materials[key] = m
	return m

func shape(geometry: Mesh, color: Color, at: Vector3, size=Vector3.ONE, glow=false):
	var node = MeshInstance3D.new()
	node.mesh = geometry
	node.material_override = material(color,glow)
	node.position = at
	node.scale = size
	node.layers = 2
	# Scenery stays beyond the court; distant props don't need expensive shadows.
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(node)
	return node

func box(size: Vector3, color: Color, at: Vector3, glow=false):
	var mesh = BoxMesh.new()
	mesh.size = size
	return shape(mesh,color,at,Vector3.ONE,glow)

func round_shape(size: Vector3, color: Color, at: Vector3, glow=false):
	var mesh = SphereMesh.new()
	mesh.radius = 1
	mesh.height = 2
	mesh.radial_segments = 20
	mesh.rings = 10
	return shape(mesh,color,at,size,glow)

func cone(radius: float, height: float, color: Color, at: Vector3, sides=8, top=0.0):
	var mesh = CylinderMesh.new()
	mesh.bottom_radius = radius
	mesh.top_radius = top
	mesh.height = height
	mesh.radial_segments = sides
	return shape(mesh,color,at)

func ground(color: Color):
	var mesh = PlaneMesh.new()
	mesh.size = Vector2(160,130)
	var node = shape(mesh,color,Vector3(0,-0.82,-30))
	var kind = 4 if location.id in ["pallet","viridian"] else (3 if location.id=="cerulean" else 2)
	node.material_override = Surfaces.stone(color,kind)
	detailed_materials.append(node.material_override)

func hill(at: Vector3, size: Vector3, color: Color):
	var node = shape(Rocks.get_mesh(3),color,at,size)
	node.material_override = material(color,false,4 if location.id in ["pallet","viridian"] else 0)
	return node

func rock(at: Vector3, size: Vector3, color: Color):
	var n = shape(Rocks.get_mesh(rng.randi_range(0,4)),color,at,size)
	n.material_override = material(color,false,1 if location.id in ["viridian","cerulean"] else (6 if location.id=="seafoam" else 0))
	n.rotation.y = rng.randf_range(0,TAU)
	n.rotation.z = rng.randf_range(-0.12,0.12)
	n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	n.visibility_range_end = 115.0
	reactive_props.append({"node":n,"rotation":n.rotation,"weight":clampf(1.4/maxf(size.y,0.5),0.15,0.7)})
	return n

func tree(at: Vector3, height: float, color: Color):
	var trunk = cone(height*0.07,height*0.7,Color("655345"),at+Vector3.UP*height*0.3,10,height*0.035)
	trunk.material_override = Surfaces.stone(Color("655345"),5)
	detailed_materials.append(trunk.material_override)
	for side in [-1,1]:
		var branch = cone(height*0.026,height*0.4,Color("655345"),at+Vector3(side*height*0.1,height*0.56,0),7,height*0.012)
		branch.rotation.z = side*0.65
		branch.material_override = trunk.material_override
	var leaf = SurfaceTool.new()
	leaf.begin(Mesh.PRIMITIVE_TRIANGLES)
	var points = [Vector3(0,0,0),Vector3(-0.32,0.4,0),Vector3(0,1,0),Vector3(0.32,0.4,0),Vector3(0,0.45,0.12)]
	for index in [0,1,4,1,2,4,2,3,4,3,0,4]:
		leaf.set_uv(Vector2(points[index].x+0.5,points[index].y))
		leaf.add_vertex(points[index])
	leaf.generate_normals()
	var batch = MultiMesh.new()
	batch.transform_format = MultiMesh.TRANSFORM_3D
	batch.use_colors = true
	batch.mesh = leaf.commit()
	batch.instance_count = 440
	for i in range(batch.instance_count):
		var direction = Vector3(rng.randf_range(-1,1),rng.randf_range(-0.8,1),rng.randf_range(-1,1)).normalized()
		var crown = Vector3(sin(i*2.1)*0.11,0.66+sin(i*0.7)*0.10,cos(i*1.7)*0.10)*height
		var pos = at+crown+direction*height*rng.randf_range(0.08,0.29)
		var basis = Basis.from_euler(Vector3(rng.randf_range(-PI,PI),rng.randf_range(-PI,PI),rng.randf_range(-PI,PI))).scaled(Vector3.ONE*height*0.16)
		batch.set_instance_transform(i,Transform3D(basis,pos))
		batch.set_instance_color(i,Color.WHITE.darkened(rng.randf_range(0.0,0.28)))
	var node = MultiMeshInstance3D.new()
	node.layers = 2
	node.multimesh = batch
	var foliage = ShaderMaterial.new()
	foliage.shader = preload("res://foliage.gdshader")
	foliage.set_shader_parameter("leaf_color",color)
	node.material_override = foliage
	node.visibility_range_end = 105.0
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(node)
	wind_materials.append(foliage)
	leaf_batches.append(batch)

func pine(at: Vector3, height: float, color: Color):
	cone(height*0.045,height*0.7,Color("655659"),at+Vector3.UP*height*0.3,8,height*0.04)
	for n in range(3):
		cone(height*(0.27-n*0.055),height*0.55,color.lightened(n*0.04),at+Vector3.UP*height*(0.42+n*0.2),9)

func house(at: Vector3, size: float, roof_color: Color, lab=false):
	var walls = box(Vector3(4,2.7,3)*size,Color("efe6cf"),at+Vector3.UP*1.2*size)
	walls.material_override = material(Color("efe6cf"),false,7)
	var gable = PrismMesh.new()
	gable.size = Vector3(4.7,1.5,3.6)*size
	shape(gable,roof_color,at+Vector3.UP*3.1*size)
	for side in [-1,1]: box(Vector3(0.15,0.12,3.8)*size,roof_color.darkened(0.25),at+Vector3(side*2.35,2.4,0)*size)
	box(Vector3(0.85,1.65,0.12)*size,Color("527078"),at+Vector3(0,0.65,1.56)*size)
	box(Vector3(1.1,0.12,0.25)*size,Color("e9d7b5"),at+Vector3(0,1.54,1.6)*size)
	box(Vector3(1.5,0.12,0.6)*size,Color("c6bba1"),at+Vector3(0,-0.13,1.75)*size)
	box(Vector3(0.55,1.4,0.6)*size,Color("aa9484"),at+Vector3(-1.3,3.6,-0.6)*size)
	box(Vector3(0.7,0.15,0.75)*size,Color("ded6c6"),at+Vector3(-1.3,4.3,-0.6)*size)
	for x in [-1.3,1.3]:
		box(Vector3(0.85,0.8,0.12)*size,Color("a7e2eb"),at+Vector3(x,1.5,1.56)*size,true)
		box(Vector3(1,0.12,0.18)*size,Color("fcf6dc"),at+Vector3(x,1.02,1.59)*size)
		box(Vector3(0.07,0.8,0.14)*size,Color("f4e6ce"),at+Vector3(x,1.5,1.65)*size)
		box(Vector3(0.85,0.07,0.14)*size,Color("f4e6ce"),at+Vector3(x,1.5,1.65)*size)
	if lab:
		box(Vector3(1.8,0.5,0.13)*size,Color("7794a4"),at+Vector3(0,2.25,1.6)*size)
		cone(0.09*size,1.7*size,Color("e1e6df"),at+Vector3(1,4.1,0)*size,10,0.09*size)

func clouds():
	# Detailed cloud banks now live in the native sky shader, with no sphere props.
	pass

func motes(color: Color, count=24, snow=false):
	for i in range(count):
		var at = Vector3(rng.randf_range(-18,18),rng.randf_range(1,8),rng.randf_range(-24,-12))
		var point = round_shape(Vector3.ONE*rng.randf_range(0.025,0.055),color,at,true)
		motions.append({"node":point,"at":at,"drift":Vector3(0.35,0.5 if snow else 0.18,0.2),"phase":i*1.8,"speed":0.55 if snow else 0.8})

func water(at: Vector3, size: Vector2, color: Color, lava=false, waterfall=false):
	var mesh: Mesh
	if waterfall:
		var quad = QuadMesh.new()
		quad.size = size
		mesh = quad
	else:
		var plane = PlaneMesh.new()
		plane.size = size
		plane.subdivide_width = 12
		plane.subdivide_depth = 12
		mesh = plane
	var node = shape(mesh,color,at)
	var m = ShaderMaterial.new()
	m.shader = load("res://scenery_water.gdshader")
	m.set_shader_parameter("water_color",color)
	m.set_shader_parameter("foam_color",Color("ffdc78") if lava else Color("b7f1f5"))
	m.set_shader_parameter("waterfall",waterfall)
	m.set_shader_parameter("lava",lava)
	Surfaces.bind(m)
	m.set_shader_parameter("glow",0.9 if lava else 0.08)
	node.material_override = m
	water_materials.append(m)
	return node

func add_atmosphere():
	var look = preload("res://venue_look.gd").get_look(str(location.id))
	# Shallow mist ribbons stay behind the court, never in front of faces/HUD.
	for i in range(3):
		var plane = QuadMesh.new()
		plane.size = Vector2(48,3.5+i)
		var node = MeshInstance3D.new()
		node.mesh = plane
		node.position = Vector3(0,0.5+i*1.1,-24-i*9)
		var mist = ShaderMaterial.new()
		mist.shader = preload("res://atmosphere.gdshader")
		Surfaces.bind(mist)
		mist.set_shader_parameter("tint",Color(Color(look.fog),0.08 if look.atmosphere=="mist" else 0.04))
		node.material_override = mist
		node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(node)
		wind_materials.append(mist)
	var batch = MultiMesh.new()
	batch.transform_format = MultiMesh.TRANSFORM_3D
	batch.use_custom_data = true
	var dust = QuadMesh.new()
	dust.size = Vector2.ONE*(0.07 if look.atmosphere=="snow" else 0.035)
	batch.mesh = dust
	batch.instance_count = 48
	for i in range(batch.instance_count):
		batch.set_instance_transform(i,Transform3D(Basis.IDENTITY,Vector3(rng.randf_range(-22,22),rng.randf_range(0.3,9),rng.randf_range(-32,-13))))
		batch.set_instance_custom_data(i,Color(rng.randf(),0,0,1))
	var particles = MultiMeshInstance3D.new()
	particles.multimesh = batch
	var dust_material = ShaderMaterial.new()
	dust_material.shader = preload("res://atmosphere.gdshader")
	Surfaces.bind(dust_material)
	dust_material.set_shader_parameter("motes",true)
	dust_material.set_shader_parameter("falling",look.atmosphere=="snow")
	dust_material.set_shader_parameter("tint",Color(1.0,0.62,0.24,0.5) if look.atmosphere=="embers" else Color(0.8,0.85,0.86,0.4))
	particles.material_override = dust_material
	particles.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(particles)
	wind_materials.append(dust_material)
	atmosphere_batches.append(batch)

func crystals(at: Vector3, color: Color, height=4.0):
	for n in range(3):
		var crystal = cone(0.55,height*(1.0-n*0.22),color,at+Vector3((n-1)*0.75,height*(0.5-n*0.11),0),5,0.06)
		crystal.rotation.z = (n-1)*0.2
		crystal.material_override = material(color,false,6) if location.id=="seafoam" else material(color,true)

func pallet():
	water(Vector3(0,-0.72,-55),Vector2(140,40),Color("398ea8"))
	house(Vector3(-9,0,-16),1.15,Color("b9584f"))
	house(Vector3(8,0,-19),1.6,Color("597d9b"),true)
	house(Vector3(17,0,-24),0.9,Color("bd6753"))
	for n in range(9): tree(Vector3(-22+n*5.6,0,-22-rng.randf_range(0,7)),rng.randf_range(3.5,5.5),Color("437b50"))
	for x in [-15,15]:
		for n in range(6): box(Vector3(0.18,1,0.18),Color("ece4c9"),Vector3(x+n*0.65,0.1,-12))
		box(Vector3(3.6,0.16,0.12),Color("ece4c9"),Vector3(x+1.6,0.3,-12))
	clouds()

func forest():
	for n in range(20):
		var angle = PI+float(n)/19.0*PI
		var radius = 17+rng.randf_range(1,9)
		tree(Vector3(cos(angle)*radius,0,sin(angle)*radius-9),rng.randf_range(7,13),Color("285b46").lightened(n%4*0.025))
	for n in range(18):
		var at = Vector3(-24+n*2.8,-0.2,-12-rng.randf_range(0,9))
		hill(at,Vector3(1.8,0.75,1.4),Color("4d7c4c"))
	for x in [-17,16]: rock(Vector3(x,0.2,-10),Vector3(2.5,1.5,2),Color("567367"))
	motes(Color("e4f6ad"),32)

func moon():
	# Broken strata, an open moonlit arch, and low foreground shoulders.
	# Every formation stays outside the established clear battle volume.
	for n in range(16):
		var x = -36.0+n*4.8
		if absf(x)<8.0: continue
		for level in range(3):
			var at = Vector3(x+rng.randf_range(-1.2,1.2),1.3+level*3.6,-23-rng.randf_range(0,5))
			rock(at,Vector3(rng.randf_range(3.3,5.2),rng.randf_range(2.5,3.4),rng.randf_range(3.0,4.8)),Color("66696a").darkened(level*0.035))
	for side in [-1,1]:
		rock(Vector3(side*15.5,0.6,-6),Vector3(3.1,2.1,4.1),Color("51585b"))
		rock(Vector3(side*18.5,1.7,-12),Vector3(4.8,3.7,4.0),Color("60666a"))
		for n in range(9):
			rock(Vector3(side*(12.5+rng.randf_range(0,8)),0.1,-11-n*1.7),Vector3(0.7,0.5,0.6)*rng.randf_range(0.5,1.7),Color("737574"))
	for n in range(13):
		var a = float(n)/12*PI
		var stone = rock(Vector3(cos(a)*11,2+sin(a)*10,-32),Vector3(3.2,2.0,3.3),Color("6b6e72"))
		stone.rotation.z = a-PI/2
	for x in [-17,16]: crystals(Vector3(x,-0.5,-18),Color("7a9baa"),2.7)
	for x in [-14,14]:
		var glow = OmniLight3D.new()
		glow.position = Vector3(x,1.5,-12)
		glow.light_color = Color("f7bd80")
		glow.light_energy = 0.9
		glow.omni_range = 11
		glow.light_cull_mask = 2
		glow.shadow_contact_shadows_allow = false
		add_child(glow)
	round_shape(Vector3.ONE*1.7,Color("b7cdd9"),Vector3(1,10,-57),true)
	motes(Color("c6cbd2"),22)

func cerulean():
	water(Vector3(0,-0.65,-22),Vector2(130,90),Color("258aa0"))
	for side in [-1,1]:
		var bank = hill(Vector3(side*22,-0.65,-17),Vector3(5,0.7,9),Color("b7ab7f"))
		bank.material_override = material(Color("b7ab7f"),false,3)
	for n in range(9): rock(Vector3(-29+n*7,1,-27),Vector3(5,rng.randf_range(3,6),4),Color("578b86"))
	for x in [-10,11]:
		rock(Vector3(x,2.7,-22),Vector3(4,4.5,3),Color("52847d"))
		water(Vector3(x,3.15,-18.8),Vector2(3.4,7.3),Color("5bbdd4"),false,true)
		round_shape(Vector3(3,0.12,1.8),Color("c6eff1"),Vector3(x,-0.43,-18),true)
	for x in range(-5,6):
		box(Vector3(0.85,0.2,2),Color("cba764"),Vector3(x,0.6,-17))
		box(Vector3(0.1,1.3,0.1),Color("ecc780"),Vector3(x,1.15,-16.1))
	box(Vector3(11.4,0.12,0.12),Color("f2d795"),Vector3(0,1.8,-16.1))
	for x in [-20,20]: tree(Vector3(x,0,-19),7,Color("46845e"))
	house(Vector3(16,2,-31),1.2,Color("5e8fa2"))
	clouds()

func lavender():
	for n in range(8): hill(Vector3(-35+n*10,-0.5,-36),Vector3(9,6,7),Color("696580"))
	# Pokémon Tower's tiered silhouette and warm windows mark the town.
	for level in range(4):
		var width = 5.5-level*0.45
		box(Vector3(width,2.2,width*0.7),Color("aaa0bc"),Vector3(4,1+level*2.2,-23))
		box(Vector3(width+0.8,0.3,width*0.7+0.7),Color("655274"),Vector3(4,2.2+level*2.2,-23))
		for x in [-1.3,0,1.3]: box(Vector3(0.45,0.8,0.08),Color("edcba0"),Vector3(4+x,1.1+level*2.2,-20.95+level*0.16),true)
	cone(3.9,1.7,Color("665078"),Vector3(4,9.7,-23),4)
	house(Vector3(-9,0,-18),1.3,Color("8c6a96"))
	house(Vector3(15,0,-20),1.1,Color("7f698e"))
	for x in [-22,-16,19,25]: pine(Vector3(x,0,-18),7,Color("4a4a65"))
	for x in [-14,13]:
		cone(0.09,2.8,Color("59546e"),Vector3(x,1,-13),8,0.09)
		round_shape(Vector3(0.25,0.35,0.25),Color("ffd4ac"),Vector3(x,2.5,-13),true)
	motes(Color("bcb0ed"),18)

func seafoam():
	water(Vector3(0,-0.68,-20),Vector2(140,100),Color("367b9f"))
	for n in range(12):
		var at = Vector3(-33+n*6,1,-24-rng.randf_range(0,8))
		rock(at,Vector3(4.4,rng.randf_range(4,8),4),Color("9fc6d7"))
		rock(at+Vector3(0,3.1,0),Vector3(4.3,1.0,4.1),Color("e3f0f1"))
	for x in [-18,-11,13,20]: crystals(Vector3(x,-0.5,-15),Color("9ce4ed"),5)
	for n in range(6): hill(Vector3(-25+n*10,-0.65,-12-rng.randf_range(0,6)),Vector3(2.5,0.3,1.6),Color("e3f3f3"))
	motes(Color("ecfaff"),36,true)

func cinnabar():
	water(Vector3(0,-0.68,-30),Vector2(140,90),Color("685578"))
	hill(Vector3(2,-0.7,-34),Vector3(22,1.4,12),Color("56515a"))
	cone(11,13,Color("57505a"),Vector3(2,5,-36),12,2.5)
	cone(2.7,0.25,Color("ed9760"),Vector3(2,11.5,-36),16,2.5).material_override = material(Color("ef9d66"),true)
	for n in range(5):
		var plume = round_shape(Vector3(2+n*0.5,1.4,1.7),Color("8c7885"),Vector3(2+n*0.5,13+n*1.1,-37))
		motions.append({"node":plume,"at":plume.position,"drift":Vector3(0.4,0.25,0),"phase":n*0.8,"speed":0.25})
	for x in [-18,18]:
		rock(Vector3(x,0,-16),Vector3(5,2.2,4),Color("4b454f"))
		water(Vector3(x,0.25,-16),Vector2(2,7),Color("c65c36"),true)
	house(Vector3(-10,0,-22),1.4,Color("9c5048"),true)
	for n in range(7): rock(Vector3(-28+n*9,-0.25,-27),Vector3(3,1.6,2.6),Color("65545c"))
	motes(Color("ffd09a"),16)

func indigo():
	# Open-front League terraces: no pillars between the camera and fighters.
	for row in range(4):
		for n in range(28):
			var a = PI+(n+0.5)/28*PI
			var radius = 14.5+row*1.3
			var at = Vector3(cos(a)*radius,0.3+row*0.7,sin(a)*radius-4)
			var slab = box(Vector3(radius*PI/28+0.05,0.65,1.15),Color("566887"),at)
			slab.rotation.y = -a-PI/2
			var trim = box(Vector3(radius*PI/28,0.045,0.05),Color("efcf8d"),at+Vector3(0,0.35,0.45),true)
			trim.rotation.y = -a-PI/2
	box(Vector3(15,7,4),Color("c3c9d5"),Vector3(0,3,-28))
	box(Vector3(17,0.7,5),Color("72829f"),Vector3(0,7,-28))
	box(Vector3(4.5,5,0.1),Color("344c73"),Vector3(0,2.8,-25.9))
	for side in [-1,1]:
		for n in range(3):
			var x = side*(4.0+n*1.5)
			cone(0.24,6.6,Color("c7cdd8"),Vector3(x,3.0,-25.6),16,0.24)
			box(Vector3(0.7,0.18,0.7),Color("cabd93"),Vector3(x,6.3,-25.6))
	for n in range(4): box(Vector3(6.0+n*0.8,0.18,0.5),Color("b6bfca"),Vector3(0,0.55-n*0.18,-25.0+n*0.5))
	for x in [-6,6]:
		cone(0.42,8,Color("dbe0e4"),Vector3(x,3.5,-25),12,0.42)
		box(Vector3(1.5,3.5,0.12),Color("9981c5") if x<0 else Color("c56e6b"),Vector3(x,4.2,-24.5))
	round_shape(Vector3.ONE*0.9,Color("f6d18b"),Vector3(0,6.7,-25.7),true)
	clouds()

func _process(delta):
	if not reduced: clock += delta
	impact_time += delta
	var shake = sin(impact_time*24.0)*exp(-impact_time*7.0)*impact_strength if not reduced else 0.0
	for item in reactive_props: item.node.rotation = item.rotation+Vector3(0,0,shake*item.weight)
	for m in water_materials+wind_materials:
		m.set_shader_parameter("motion",0.0 if reduced else 1.0)
		m.set_shader_parameter("motion_time",clock)
	for batch in leaf_batches: batch.visible_instance_count = 100 if low else -1
	for batch in atmosphere_batches: batch.visible_instance_count = 16 if low else -1
	for batch in detail_batches: batch.visible_instance_count = 48 if low else -1
	for i in range(motions.size()):
		var item = motions[i]
		item.node.visible = not low or i%2==0
		var t = clock*item.speed+item.phase
		item.node.position = item.at+item.drift*Vector3(sin(t),cos(t*0.7),sin(t*0.8)) if not reduced else item.at

func react_to_hit(strength: float):
	impact_time = 0.0
	impact_strength = clampf(strength,0.0,0.045) if not reduced else 0.0
