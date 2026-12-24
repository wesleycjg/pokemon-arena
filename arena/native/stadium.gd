extends Node3D

var asset_root = ""
var fighters = {}
var model_cache = {}
var pose_bounds_cache = {}
var camera: Camera3D
var key_light: DirectionalLight3D
var fill_light: DirectionalLight3D
var scenery
var venue_id = ""
var court_materials = []
var court_lines = []
var clock = 0.0
var reduced = false
var quality_low = false
var cue = {}
var cue_time = 0.0
var did_swap = false
var fx
var podium: MeshInstance3D
var champion_index = -1
var aura: MeshInstance3D
var reflection: ReflectionProbe
var environment: Environment
var sky_material: ProceduralSkyMaterial
var heights = JSON.parse_string(FileAccess.get_file_as_string("res://species.json"))

func model_scale(pokemon: String, dimensions: Vector3):
	# One consistent metre scale; a cap keeps giants inside the camera and court.
	var height = clampf(float(heights.get(pokemon,1.0))*2.8,0.4,4.8)
	return minf(height/maxf(dimensions.y,0.01),6.8/maxf(maxf(dimensions.x,dimensions.z),0.01))

func _ready():
	var env = Environment.new()
	environment = env
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("091423")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("bbd8ff")
	env.ambient_light_energy = 0.4
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.glow_enabled = true
	env.glow_intensity = 0.4
	env.glow_bloom = 0.06
	var world = WorldEnvironment.new()
	sky_material = ProceduralSkyMaterial.new()
	sky_material.sky_curve = 0.2
	var sky = Sky.new()
	sky.sky_material = sky_material
	env.sky = sky
	world.environment = env
	add_child(world)
	camera = Camera3D.new()
	camera.fov = 42
	camera.position = Vector3(0, 8.2, 19)
	add_child(camera)
	camera.look_at(Vector3(0, 1, 0))
	camera.current = true
	key_light = DirectionalLight3D.new()
	key_light.rotation_degrees = Vector3(-53, -30, 0)
	key_light.light_color = Color("ffe2c5")
	key_light.light_energy = 1.1
	key_light.shadow_enabled = true
	add_child(key_light)
	var fill = DirectionalLight3D.new()
	fill_light = fill
	fill.rotation_degrees = Vector3(-30, 140, 0)
	fill.light_color = Color("7bafff")
	fill.light_energy = 0.18
	add_child(fill)
	build_stadium()
	reflection = ReflectionProbe.new()
	reflection.size = Vector3(45,18,45)
	reflection.position = Vector3(0,3,0)
	reflection.box_projection = true
	reflection.intensity = 0.65
	add_child(reflection)
	fx = load("res://effects.gd").new()
	add_child(fx)
	set_location("pallet")

func mat(color: Color, glow = false):
	var m = StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = 0.85
	if glow:
		m.emission_enabled = true
		m.emission = color
		m.emission_energy_multiplier = 1.6
		m.metallic = 0.6
		m.roughness = 0.16
	return m

func shape(geometry: Mesh, color: Color, at: Vector3, glow = false):
	var m = MeshInstance3D.new()
	m.mesh = geometry
	m.material_override = mat(color, glow)
	m.position = at
	add_child(m)
	return m

func box(size: Vector3, color: Color, at: Vector3, glow = false):
	var g = BoxMesh.new()
	g.size = size
	return shape(g, color, at, glow)

func cylinder(radius: float, height: float, color: Color, at: Vector3):
	var g = CylinderMesh.new()
	g.top_radius = radius
	g.bottom_radius = radius
	g.height = height
	g.radial_segments = 80
	return shape(g, color, at)

func ring(radius: float, width: float, color: Color, at: Vector3):
	var g = TorusMesh.new()
	g.inner_radius = radius - width
	g.outer_radius = radius + width
	g.rings = 80
	g.ring_segments = 8
	return shape(g, color, at, true)

func build_stadium():
	cylinder(12, 0.6, Color("183449"), Vector3(0, -0.45, 0))
	var floor_mesh = cylinder(11.4, 0.12, Color("21505b"), Vector3(0, -0.09, 0))
	var marble = ShaderMaterial.new()
	marble.shader = load("res://marble.gdshader")
	floor_mesh.material_override = marble
	court_materials.append(marble)
	ring(11.4, 0.055, Color("f7cb72"), Vector3(0, 0.01, 0))
	ring(10.8, 0.025, Color("78dce8"), Vector3(0, 0.01, 0))
	ring(2.3, 0.045, Color("f7db91"), Vector3(0, 0.01, 0))
	ring(0.6, 0.045, Color("f7db91"), Vector3(0, 0.02, 0))
	box(Vector3(1.65, 0.02, 0.07), Color("a1c5ca"), Vector3(1.45, 0.01, 0), true)
	box(Vector3(1.65, 0.02, 0.07), Color("a1c5ca"), Vector3(-1.45, 0.01, 0), true)
	for side in [0, 1]:
		var x = -4.3 if side == 0 else 4.3
		var pad = cylinder(2.5, 0.04, Color("51373d") if side == 0 else Color("264b6b"), Vector3(x, -0.01, 0))
		var pad_marble = ShaderMaterial.new()
		pad_marble.shader = marble.shader
		pad_marble.set_shader_parameter("stone_color",Color("244651") if side==0 else Color("164b5b"))
		pad.material_override = pad_marble
		court_materials.append(pad_marble)
		ring(2.5, 0.04, Color("ffa572") if side == 0 else Color("69d2ff"), Vector3(x, 0.1, 0))
	podium = cylinder(2.4,0.42,Color("c7a358"),Vector3(0,0.18,0))
	podium.visible = false
	aura = ring(2.8, 0.025, Color("ffdf89"), Vector3(-4.3, 0.12, 0))
	for child in get_children():
		if child is MeshInstance3D and child.mesh is TorusMesh and child!=aura:
			court_lines.append(child)
	scenery = load("res://kanto_scenery.gd").new()
	add_child(scenery)

func set_location(id: String):
	if id==venue_id: return
	scenery.build(id)
	venue_id = str(scenery.location.id)
	var place = scenery.location
	sky_material.sky_top_color = Color(place.sky)
	sky_material.sky_horizon_color = Color(place.horizon)
	sky_material.ground_bottom_color = Color(place.ground)
	sky_material.ground_horizon_color = Color(place.horizon)
	environment.background_mode = Environment.BG_SKY
	environment.ambient_light_color = Color(place.ambient)
	environment.ambient_light_energy = 0.22
	key_light.light_color = Color(place.sun)
	key_light.light_energy = float(place.energy)*0.6
	fill_light.light_color = Color(place.ambient)
	for i in range(court_materials.size()):
		court_materials[i].set_shader_parameter("stone_color",Color(place.stone).darkened(i*0.06))
	for line in court_lines:
		line.material_override.albedo_color = Color(place.accent)
		line.material_override.emission = Color(place.accent)
	if reflection: reflection.update_mode = ReflectionProbe.UPDATE_ONCE

func bounds(node: Node3D, parent_transform = Transform3D.IDENTITY):
	var t = parent_transform * node.transform
	var found = false
	var result = AABB()
	if node is MeshInstance3D and node.mesh:
		result = t * node.mesh.get_aabb()
		found = true
	for child in node.get_children():
		if child is Node3D:
			var b = bounds(child, t)
			if b.size.length() > 0:
				result = result.merge(b) if found else b
				found = true
	return result

func posed_bounds(node: Node3D, parent_transform = Transform3D.IDENTITY):
	var t = parent_transform*node.transform
	var found = false
	var result = AABB()
	if node is MeshInstance3D and node.mesh:
		var mesh = node.bake_mesh_from_current_skeleton_pose() if node.skin and node.get_skin_reference() else node.mesh
		result = t*mesh.get_aabb()
		found = true
	for child in node.get_children():
		if child is Node3D:
			var b = posed_bounds(child,t)
			if b.size.length()>0:
				result = result.merge(b) if found else b
				found = true
	return result

func calibrate(fighter: Dictionary):
	if DisplayServer.get_name()=="headless": return
	await get_tree().process_frame
	if not is_instance_valid(fighter.node): return
	var b = pose_bounds_cache.get(fighter.name)
	if b==null:
		b = posed_bounds(fighter.model)
		pose_bounds_cache[fighter.name] = b
	if b.size.y<=0.01: return
	var scale_factor = model_scale(fighter.name,b.size)
	fighter.fit.scale = Vector3.ONE*scale_factor
	fighter.fit.position = -Vector3(b.get_center().x,b.position.y,b.get_center().z)*scale_factor
	fighter.height = b.size.y*scale_factor

func model_for(pokemon: String):
	if model_cache.has(pokemon):
		return model_cache[pokemon].instantiate()
	var file = asset_root.path_join("models").path_join(pokemon + ".glb")
	if not FileAccess.file_exists(file):
		var token = Node3D.new()
		var mesh = MeshInstance3D.new()
		var sphere = SphereMesh.new()
		sphere.radius = 0.7
		sphere.height = 1.4
		mesh.mesh = sphere
		mesh.material_override = mat(Color("b7b4a1"))
		mesh.position.y = 0.8
		token.add_child(mesh)
		return token
	var document = GLTFDocument.new()
	var state = GLTFState.new()
	if document.append_from_file(file, state) != OK:
		push_error("Could not load model: " + pokemon)
		return Node3D.new()
	# A few source skeletons hide helper bones with zero scale. Godot needs an
	# invertible rest transform when it builds their animation tracks.
	var source_nodes = state.json.get("nodes",[])
	for node_index in range(state.get_nodes().size()):
		var node = state.get_nodes()[node_index]
		if absf(node.scale.x)<0.00001 or absf(node.scale.y)<0.00001 or absf(node.scale.z)<0.00001:
			var s = node.scale
			for axis in range(3):
				if absf(s[axis])<0.00001: s[axis]=0.00001
			node.scale = s
			var raw = source_nodes[node_index].get("rotation",[0,0,0,1])
			var rotation = Quaternion(raw[0],raw[1],raw[2],raw[3]).normalized()
			node.xform = Transform3D(Basis(rotation).scaled(s),node.position)
	var scene = document.generate_scene(state)
	var packed = PackedScene.new()
	packed.pack(scene)
	model_cache[pokemon] = packed
	if model_cache.size() > 16:
		model_cache.erase(model_cache.keys()[0])
	return scene

func animation(root: Node):
	if root is AnimationPlayer:
		return root
	for child in root.get_children():
		var result = animation(child)
		if result:
			return result
	return null

func play(fighter: Dictionary, kind: String):
	var player = fighter.get("animation")
	if not player:
		return
	var choices = ["idle"]
	if kind == "attack": choices = ["attack_default", "attack", "attack_2", "idle"]
	if kind == "knockout": choices = ["faint", "idle"]
	if kind == "entrance": choices = ["entrance", "idle"]
	for wanted in choices:
		for anim in player.get_animation_list():
			if String(anim).get_file() == wanted or String(anim).ends_with(wanted):
				player.get_animation(anim).loop_mode = Animation.LOOP_LINEAR if wanted == "idle" else Animation.LOOP_NONE
				player.play(anim, 0.16)
				return

func sync_game(game):
	var players = [{"id":1,"active":{"card":{"name":"Charizard"}}},{"id":2,"active":{"card":{"name":"Blastoise"}}}] if not game else game.players
	for i in range(players.size()):
		var p = players[i]
		var id = int(p.id)
		var card = p.active.get("card")
		var pokemon = str(card.get("species", card.name)) if card else ""
		if fighters.has(id) and fighters[id].name == pokemon: continue
		if fighters.has(id):
			fighters[id].node.queue_free()
			fighters.erase(id)
		if pokemon.is_empty(): continue
		var root = Node3D.new()
		add_child(root)
		var fit = Node3D.new()
		root.add_child(fit)
		var model = model_for(pokemon)
		fit.add_child(model)
		var b = bounds(model)
		var scale_factor = model_scale(pokemon,b.size)
		fit.scale = Vector3.ONE*scale_factor
		fit.position = -Vector3(b.get_center().x,b.position.y,b.get_center().z)*scale_factor
		root.position = Vector3(-4.3 if i == 0 else 4.3, 0.11, 0)
		root.rotation.y = PI/2 if i == 0 else -PI/2
		fighters[id] = {"node":root,"model":model,"fit":fit,"name":pokemon,"index":i,"height":b.size.y*scale_factor,"animation":animation(model)}
		play(fighters[id], "idle")
		calibrate(fighters[id])
	champion_index = -1
	if game and game.phase == "FINISHED":
		for i in range(players.size()):
			if game.winner == players[i].id: champion_index = i
	podium.visible = champion_index >= 0
	podium.position.x = 4.3 if champion_index == 1 else -4.3
	aura.visible = game != null and game.phase != "FINISHED" and game.phase != "SETUP"
	if game: aura.position.x = -4.3 if int(game.activePlayer) == int(players[0].id) else 4.3

func begin(value: Dictionary):
	cue = value
	cue_time = clock
	did_swap = false
	sync_game(cue.after if cue.kind in ["entrance","result"] else cue.before)
	var actor = fighters.get(int(cue.get("player", -1)))
	var physical = cue.get("profile",{}).get("family","") in ["impact","slash","kick","bite"]
	if actor: play(actor,"idle" if cue.kind=="attack" and not physical else str(cue.kind))
	if cue.kind == "attack":
		var defender = fighters.get(int(cue.get("target",-1)))
		var from = Vector3(-4.3 if actor and actor.index == 0 else 4.3, maxf(0.5,actor.height*0.75+0.11) if actor else 1.0, 0)
		fx.begin(str(cue.title), from, Vector3(-from.x,maxf(0.5,defender.height*0.6) if defender else 1.0,0),cue.get("profile",{}),reduced)
	elif cue.kind == "entrance" and actor:
		fx.send_out(actor.node.position,reduced)
	elif cue.kind == "knockout" and actor:
		fx.burst(actor.node.position+Vector3.UP,Color("a1eaff"),reduced)
	elif cue.kind in ["energy","evolve"] and actor and int(cue.get("slot",0))==0:
		fx.burst(actor.node.position+Vector3.UP,Color("a1eaff") if cue.kind=="evolve" else Color("ffe29b"),reduced)

func finish():
	cue = {}
	fx.clear()
	for fighter in fighters.values():
		fighter.node.scale = Vector3.ONE
		play(fighter, "idle")

func _process(delta):
	clock += delta
	scenery.reduced = reduced
	scenery.low = quality_low
	for fighter in fighters.values():
		fighter.node.position = Vector3(-4.3 if fighter.index == 0 else 4.3, 0.53 if fighter.index == champion_index else 0.11, 0)
		fighter.node.scale = Vector3.ONE
		fighter.node.rotation.z = 0
	var tallest = 2.5
	for fighter in fighters.values(): tallest = maxf(tallest,fighter.height)
	var extra = maxf(0,tallest-2.5)
	camera.position = Vector3(sin(clock*0.05)*0.35 if not reduced else 0.0,8.2+extra*0.7,19+extra*1.5)
	var target = Vector3(0, 1, 0)
	if not cue.is_empty():
		var p = clampf((clock-cue_time)/(float(cue.duration)/1000.0), 0, 1)
		var actor = fighters.get(int(cue.get("player", -1)))
		if cue.kind == "attack":
			if not reduced:
				camera.position.z -= sin(p*PI)*1.4
				if actor and cue.get("profile", {}).get("family", "impact") in ["impact","slash","kick","bite"]:
					actor.node.position.x += (1 if actor.index == 0 else -1)*sin(clampf(p/0.65,0,1)*PI)*1.5
				if p > 0.42 and p < 0.75:
					camera.position.x += sin(p*150)*float(cue.get("profile",{}).get("shake",0.06))
		elif cue.kind == "knockout" and actor and int(cue.get("slot",0)) == 0:
			actor.node.scale = Vector3.ONE if reduced else Vector3.ONE*maxf(0.001, 1-smoothstep(0.5,1,p))
		elif cue.kind == "evolve" and p > 0.5 and not did_swap:
			sync_game(cue.after)
			did_swap = true
		elif cue.kind == "entrance" and actor and not reduced:
			actor.node.scale = Vector3.ONE*maxf(0.001,smoothstep(0.5,0.8,p))
		elif cue.kind == "result" and actor and not reduced:
			camera.position = Vector3(actor.node.position.x*0.5,6,15)
			target.x = actor.node.position.x*0.55
		if actor and not reduced and not quality_low and cue.kind in ["attack","evolve"]:
			var strength = sin(p*PI)
			var side = actor.node.position.x
			camera.position.x += side*0.7*strength*(1.0 if cue.kind == "evolve" or p<0.45 else -1.0)
			camera.position.z -= (2.2 if cue.kind == "evolve" else 1.2)*strength
			target.x += side*0.35*strength
	camera.look_at(target)
	key_light.shadow_enabled = not quality_low
	reflection.visible = not quality_low
	environment.glow_enabled = not quality_low
