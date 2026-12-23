extends Node3D

var locations = JSON.parse_string(FileAccess.get_file_as_string("res://kanto_locations.json"))
var location = {}
var reduced = false
var low = false
var clock = 0.0
var motions = []
var water_materials = []
var materials = {}
var rng = RandomNumberGenerator.new()

func build(id: String):
	for child in get_children():
		remove_child(child)
		child.queue_free()
	motions.clear()
	water_materials.clear()
	materials.clear()
	clock = 0.0
	location = locations[0]
	for item in locations:
		if item.id==id: location=item
	rng.seed = str(location.id).hash()
	ground(Color(location.ground))
	match str(location.id):
		"pallet": pallet()
		"viridian": forest()
		"moon": moon()
		"cerulean": cerulean()
		"lavender": lavender()
		"seafoam": seafoam()
		"cinnabar": cinnabar()
		"indigo": indigo()

func material(color: Color, glow=false):
	var key = color.to_html()+str(glow)
	if materials.has(key): return materials[key]
	var m = StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = 0.8
	if glow:
		m.emission_enabled = true
		m.emission = color
		m.emission_energy_multiplier = 0.7
	materials[key] = m
	return m

func shape(geometry: Mesh, color: Color, at: Vector3, size=Vector3.ONE, glow=false):
	var node = MeshInstance3D.new()
	node.mesh = geometry
	node.material_override = material(color,glow)
	node.position = at
	node.scale = size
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
	shape(mesh,color,Vector3(0,-0.82,-30))

func hill(at: Vector3, size: Vector3, color: Color):
	return round_shape(size,color,at)

func rock(at: Vector3, size: Vector3, color: Color):
	var n = cone(1,2,color,at,7,0.55)
	n.scale = size
	n.rotation.y = rng.randf_range(0,TAU)
	n.rotation.z = rng.randf_range(-0.12,0.12)
	return n

func tree(at: Vector3, height: float, color: Color):
	cone(height*0.07,height*0.63,Color("655345"),at+Vector3.UP*height*0.27,10,height*0.05)
	round_shape(Vector3(0.34,0.3,0.32)*height,color,at+Vector3.UP*height*0.67)
	round_shape(Vector3(0.25,0.23,0.26)*height,color.lightened(0.1),at+Vector3(height*0.12,height*0.88,0))
	round_shape(Vector3(0.22,0.2,0.24)*height,color.darkened(0.07),at+Vector3(-height*0.18,height*0.62,height*0.05))

func pine(at: Vector3, height: float, color: Color):
	cone(height*0.045,height*0.7,Color("655659"),at+Vector3.UP*height*0.3,8,height*0.04)
	for n in range(3):
		cone(height*(0.27-n*0.055),height*0.55,color.lightened(n*0.04),at+Vector3.UP*height*(0.42+n*0.2),9)

func house(at: Vector3, size: float, roof_color: Color, lab=false):
	box(Vector3(4,2.7,3)*size,Color("efe6cf"),at+Vector3.UP*1.2*size)
	var roof = cone(3.25*size,1.5*size,roof_color,at+Vector3.UP*3.1*size,4)
	roof.rotation.y = PI/4
	roof.scale.z = 0.8
	box(Vector3(0.85,1.65,0.12)*size,Color("527078"),at+Vector3(0,0.65,1.56)*size)
	for x in [-1.3,1.3]:
		box(Vector3(0.85,0.8,0.12)*size,Color("a7e2eb"),at+Vector3(x,1.5,1.56)*size,true)
		box(Vector3(1,0.12,0.18)*size,Color("fcf6dc"),at+Vector3(x,1.02,1.59)*size)
	if lab:
		box(Vector3(1.8,0.5,0.13)*size,Color("7794a4"),at+Vector3(0,2.25,1.6)*size)
		cone(0.09*size,1.7*size,Color("e1e6df"),at+Vector3(1,4.1,0)*size,10,0.09*size)

func clouds():
	for i in range(7):
		var center = Vector3(-38+i*13,14+rng.randf_range(0,4),-46-rng.randf_range(0,8))
		for n in range(3):
			var cloud = round_shape(Vector3(4,1.1,1.8),Color("f3f1df"),center+Vector3(n*2.4,sin(n*2.0)*0.6,0))
			motions.append({"node":cloud,"at":cloud.position,"drift":Vector3(1.0,0,0),"phase":i*0.7,"speed":0.12})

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
	m.set_shader_parameter("glow",0.9 if lava else 0.08)
	node.material_override = m
	water_materials.append(m)
	return node

func crystals(at: Vector3, color: Color, height=4.0):
	for n in range(3):
		var crystal = cone(0.55,height*(1.0-n*0.22),color,at+Vector3((n-1)*0.75,height*(0.5-n*0.11),0),5,0.06)
		crystal.rotation.z = (n-1)*0.2
		crystal.material_override = material(color,true)

func pallet():
	water(Vector3(0,-0.72,-55),Vector2(140,40),Color("398ea8"))
	for n in range(9): hill(Vector3(-38+n*10,-1.4,-25-rng.randf_range(0,15)),Vector3(9,rng.randf_range(3,6),6),Color("6b9b68").lightened(n%3*0.04))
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
	for n in range(13):
		var at = Vector3(-34+n*5.5,2.0,-20-rng.randf_range(0,12))
		rock(at,Vector3(4.3,rng.randf_range(5,9),3.5),Color("434960").lightened(n%3*0.035))
	for x in [-16,-9,11,18]: crystals(Vector3(x,-0.5,-14-absf(x)*0.25),Color("a199dc"),3.7)
	# A curved stone arch frames the cave, entirely behind the battle floor.
	for n in range(11):
		var a = float(n)/10*PI
		var stone = rock(Vector3(cos(a)*11,3+sin(a)*7,-29),Vector3(2.4,2.8,2),Color("535a76"))
		stone.rotation.z = a-PI/2
	round_shape(Vector3.ONE*1.5,Color("e7dcff"),Vector3(1,12,-43),true)
	motes(Color("dfc8ff"),22)

func cerulean():
	water(Vector3(0,-0.65,-22),Vector2(130,90),Color("258aa0"))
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
	for x in [-16,16]:
		rock(Vector3(x,0,-15),Vector3(5,2.2,4),Color("4b454f"))
		water(Vector3(x,0.25,-15),Vector2(2,7),Color("c65c36"),true)
	house(Vector3(-10,0,-22),1.4,Color("9c5048"),true)
	for n in range(7): rock(Vector3(-28+n*9,-0.25,-27),Vector3(3,1.6,2.6),Color("65545c"))
	motes(Color("ffd09a"),16)

func indigo():
	for n in range(10):
		var at = Vector3(-47+n*11,2,-46-rng.randf_range(0,10))
		cone(9,rng.randf_range(12,19),Color("6d7899"),at,7)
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
	for x in [-6,6]:
		cone(0.42,8,Color("dbe0e4"),Vector3(x,3.5,-25),12,0.42)
		box(Vector3(1.5,3.5,0.12),Color("9981c5") if x<0 else Color("c56e6b"),Vector3(x,4.2,-24.5))
	round_shape(Vector3.ONE*0.9,Color("f6d18b"),Vector3(0,6.7,-25.7),true)
	clouds()

func _process(delta):
	if not reduced: clock += delta
	for m in water_materials: m.set_shader_parameter("motion",0.0 if reduced else 1.0)
	for i in range(motions.size()):
		var item = motions[i]
		item.node.visible = not low or i%2==0
		var t = clock*item.speed+item.phase
		item.node.position = item.at+item.drift*Vector3(sin(t),cos(t*0.7),sin(t*0.8)) if not reduced else item.at
