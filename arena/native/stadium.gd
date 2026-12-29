extends Node3D

var asset_root = ""
var fighters = {}
var model_cache = {}
var pose_bounds_cache = {}
var grounding = preload("res://model_grounding.gd").new()
var turn_camera_side = 0.0
var turn_camera_distance = 6.0
var turn_camera_focus = 0.65
var camera: Camera3D
var camera_motion = preload("res://camera_motion.gd").new()
var key_light: DirectionalLight3D
var fill_light: DirectionalLight3D
var scenery
var venue_id = ""
var court_materials = []
var court_lines = []
var clock = 0.0
var reduced = false
var quality_low = false
var quality = "balanced"
var quality_config = preload("res://graphics_settings.gd").resolve("balanced")
var rim_light: DirectionalLight3D
var scenery_light: DirectionalLight3D
var volume: FogVolume
const Surfaces = preload("res://surface_library.gd")
const ModelSmoothing = preload("res://model_smoothing.gd")
var cue = {}
var cue_time = 0.0
var did_swap = false
var fx
var podium: MeshInstance3D
var champion_index = -1
var aura: MeshInstance3D
var reflection: ReflectionProbe
var environment: Environment
var sky_material: ShaderMaterial
var court_glows = []
var turn_seen = -1
var turn_pulse = 0.0
signal attack_released(value: Dictionary)
signal attack_impacted(value: Dictionary)
const AttackTiming = preload("res://attack_timing.gd")
const Contact = preload("res://fighter_contact.gd")
var cue_started_msec = 0
var release_sent = false
var impact_sent = false
var recalled = {}
var heights = JSON.parse_string(FileAccess.get_file_as_string("res://species.json"))
# Listed snake length is not its height when coiled. These are art-directed idle
# posture heights in metres; canonical species/voice data stays unchanged.
const POSTURE_HEIGHTS = {"Ekans":0.65,"Arbok":1.5}

func model_scale(pokemon: String, dimensions: Vector3):
	# One consistent metre scale; a cap keeps giants inside the camera and court.
	var height = clampf(float(POSTURE_HEIGHTS.get(pokemon,heights.get(pokemon,1.0)))*2.8,0.4,4.8)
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
	env.glow_intensity = 0.25
	env.glow_bloom = 0.0
	env.tonemap_exposure = 1.0
	env.adjustment_enabled = true
	env.adjustment_brightness = 0.90
	env.adjustment_contrast = 1.10
	env.adjustment_saturation = 1.02
	var world = WorldEnvironment.new()
	sky_material = ShaderMaterial.new()
	sky_material.shader = preload("res://kanto_sky.gdshader")
	var sky = Sky.new()
	sky.sky_material = sky_material
	env.sky = sky
	world.environment = env
	add_child(world)
	camera = Camera3D.new()
	camera.fov = 42
	camera.position = Vector3(0, 6.4, 24.0)
	add_child(camera)
	camera.look_at(Vector3(0, 1.35, 0))
	camera_motion.reset(camera.position,Vector3(0,1.35,0))
	camera.current = true
	key_light = DirectionalLight3D.new()
	key_light.rotation_degrees = Vector3(-53, -30, 0)
	key_light.light_color = Color("ffe2c5")
	key_light.light_energy = 1.1
	key_light.shadow_enabled = true
	key_light.light_cull_mask = 1
	add_child(key_light)
	var fill = DirectionalLight3D.new()
	fill_light = fill
	fill.rotation_degrees = Vector3(-30, 140, 0)
	fill.light_color = Color("7bafff")
	fill.light_energy = 0.18
	add_child(fill)
	rim_light = DirectionalLight3D.new()
	rim_light.rotation_degrees = Vector3(-28,170,0)
	rim_light.light_energy = 0.16
	rim_light.light_color = Color("c5e2ed")
	add_child(rim_light)
	scenery_light = DirectionalLight3D.new()
	scenery_light.rotation_degrees = Vector3(-35,-70,0)
	scenery_light.light_cull_mask = 2
	scenery_light.light_energy = 0.35
	add_child(scenery_light)
	build_stadium()
	reflection = ReflectionProbe.new()
	reflection.size = Vector3(45,18,45)
	reflection.position = Vector3(0,3,0)
	reflection.box_projection = true
	reflection.intensity = 0.22
	add_child(reflection)
	fx = load("res://effects.gd").new()
	add_child(fx)
	set_location("pallet")
	set_quality("performance" if quality_low else quality)

func set_quality(value: String):
	quality = preload("res://graphics_settings.gd").normalized(value)
	quality_config = preload("res://graphics_settings.gd").resolve(quality)
	quality_low = quality=="performance"
	key_light.shadow_enabled = quality_config.shadows
	key_light.directional_shadow_max_distance = 65.0
	key_light.shadow_bias = 0.04
	key_light.shadow_normal_bias = 0.7
	reflection.visible = quality_config.reflections
	environment.glow_enabled = quality_config.glow
	environment.ssao_enabled = quality_config.ao
	environment.ssao_radius = 1.2
	environment.ssao_intensity = 1.1
	var advanced = quality=="cinematic" and RenderingServer.get_current_rendering_method()=="forward_plus"
	environment.ssr_enabled = advanced
	environment.ssr_max_steps = 32
	environment.volumetric_fog_enabled = advanced
	environment.volumetric_fog_density = 0.0
	environment.volumetric_fog_length = 70.0
	key_light.shadow_contact_shadows_allow = advanced
	fill_light.shadow_contact_shadows_allow = false
	rim_light.shadow_contact_shadows_allow = false
	scenery_light.shadow_contact_shadows_allow = false
	scenery_light.shadow_enabled = quality_config.shadows
	scenery_light.directional_shadow_max_distance = 65.0
	scenery_light.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	scenery_light.shadow_bias = 0.25
	scenery_light.shadow_normal_bias = 1.8
	if advanced and not is_instance_valid(volume):
		volume = FogVolume.new()
		volume.size = Vector3(60,6,22)
		volume.position = Vector3(0,2,-32)
		var fog = FogMaterial.new()
		fog.density = 0.018
		volume.material = fog
		add_child(volume)
	if is_instance_valid(volume):
		volume.visible = advanced
		volume.material.albedo = Color(preload("res://venue_look.gd").get_look(venue_id).fog)
	get_viewport().msaa_3d = quality_config.msaa
	for material in court_materials: material.set_shader_parameter("detail_enabled",quality_config.detail)
	if scenery:
		for material in scenery.detailed_materials: material.set_shader_parameter("detail_enabled",quality_config.detail)
		for material in scenery.wind_materials:
			if material.shader==preload("res://foliage.gdshader"): material.set_shader_parameter("subsurface",0.045 if advanced else 0.0)
	if fx and "quality_scale" in fx: fx.quality_scale = quality_config.particles
	for glow in court_glows: glow.visible = not quality_low
	for fighter in fighters.values(): ModelSmoothing.apply(fighter.model,ModelSmoothing.level_for(quality,fighter.name))

func mat(color: Color, glow = false):
	var m = StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = 0.85
	if glow:
		m.emission_enabled = true
		m.emission = color
		m.emission_energy_multiplier = 0.32
		m.metallic = 0.72
		m.roughness = 0.28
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
	# Layered stone and brushed-metal edge trims give the court a finished profile.
	cylinder(12.25,0.16,Color("263846"),Vector3(0,-0.78,0))
	var trim = ring(11.95,0.055,Color("8498a3"),Vector3(0,-0.25,0))
	trim.material_override.metallic = 0.8
	trim.material_override.roughness = 0.27
	var floor_mesh = cylinder(11.4, 0.12, Color("21505b"), Vector3(0, -0.09, 0))
	var marble = ShaderMaterial.new()
	marble.shader = load("res://marble.gdshader")
	Surfaces.bind(marble)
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
		Surfaces.bind(pad_marble)
		pad_marble.set_shader_parameter("stone_color",Color("244651") if side==0 else Color("164b5b"))
		pad.material_override = pad_marble
		court_materials.append(pad_marble)
		ring(2.5, 0.04, Color("ffa572") if side == 0 else Color("69d2ff"), Vector3(x, 0.1, 0))
		add_court_glow(Vector3(x,0.14,0),5.7,Color("ffc6a0") if side==0 else Color("8bdcff"))
	add_court_glow(Vector3(0,0.04,0),24.5,Color("95def0"))
	podium = cylinder(2.4,0.42,Color("c7a358"),Vector3(0,0.18,0))
	podium.visible = false
	aura = ring(2.8, 0.025, Color("ffdf89"), Vector3(-4.3, 0.12, 0))
	for child in get_children():
		if child is MeshInstance3D and child.mesh is TorusMesh and child!=aura:
			court_lines.append(child)
	scenery = load("res://kanto_scenery.gd").new()
	add_child(scenery)

func add_court_glow(at: Vector3, diameter: float, color: Color):
	var node = MeshInstance3D.new()
	var mesh = PlaneMesh.new()
	mesh.size = Vector2.ONE*diameter
	node.mesh = mesh
	node.position = at
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var material = ShaderMaterial.new()
	material.shader = preload("res://court_light.gdshader")
	material.set_shader_parameter("tint",color)
	node.material_override = material
	add_child(node)
	court_glows.append(node)

func set_location(id: String):
	if id==venue_id: return
	scenery.build(id)
	venue_id = str(scenery.location.id)
	var place = scenery.location
	var look = preload("res://venue_look.gd").get_look(venue_id)
	sky_material.set_shader_parameter("zenith",Color(place.sky))
	sky_material.set_shader_parameter("horizon",Color(place.horizon))
	sky_material.set_shader_parameter("ground",Color(place.ground))
	sky_material.set_shader_parameter("cloud_amount",0.12 if id=="moon" else 0.62)
	environment.background_mode = Environment.BG_SKY
	# Lower broad fill preserves the original texture colours and readable
	# shading; a restrained rim separates silhouettes without bleaching them.
	environment.ambient_light_color = Color(look.rim)
	environment.ambient_light_energy = 0.15
	environment.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	environment.fog_enabled = true
	environment.fog_light_color = Color(look.fog)
	environment.fog_density = float(look.density)*0.75
	environment.fog_sky_affect = 0.15
	key_light.light_color = Color(look.key)
	key_light.light_energy = 0.60 if venue_id=="moon" else 0.70
	key_light.rotation_degrees = Vector3(-48,-38,0)
	fill_light.light_color = Color(look.rim)
	fill_light.light_energy = 0.075
	rim_light.light_color = Color(look.rim)
	scenery_light.light_color = Color(look.rim) if venue_id=="moon" else Color(look.key)
	scenery_light.light_energy = 0.18 if venue_id=="moon" else 0.40
	for i in range(court_materials.size()):
		court_materials[i].set_shader_parameter("stone_color",Color(look.floor).darkened(i*0.06))
	for line in court_lines:
		line.material_override.albedo_color = Color(place.accent)
		line.material_override.emission = Color(place.accent)
		line.material_override.emission_energy_multiplier = 0.8
	if reflection: reflection.update_mode = ReflectionProbe.UPDATE_ONCE
	if fx: set_quality(quality)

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
	if grounding.profiles.species.has(fighter.name): return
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
	fighter.ground_base = fighter.fit.position.y
	fighter.fit_base = fighter.fit.position
	# Match the soft contact shadow to the fitted idle pose, not the rest skeleton.
	var contact = fighter.node.get_child(1)
	contact.mesh.size = Vector2(clampf(b.size.x*scale_factor,0.7,3.8),clampf(b.size.z*scale_factor,0.7,3.8))

func model_for(pokemon: String):
	if model_cache.has(pokemon):
		var cached = model_cache[pokemon].instantiate()
		ModelSmoothing.apply(cached,ModelSmoothing.level_for(quality,pokemon))
		return cached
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
	prepare_model_animations(scene)
	prepare_model_materials(scene,pokemon)
	ModelSmoothing.apply(scene,ModelSmoothing.level_for(quality,pokemon))
	var packed = PackedScene.new()
	packed.pack(scene)
	model_cache[pokemon] = packed
	if model_cache.size() > 16:
		model_cache.erase(model_cache.keys()[0])
	return scene

func prepare_model_animations(node: Node):
	# Inverse bind data can reintroduce a fully collapsed rest basis even after
	# sanitizing GLTF nodes. Its imported pose still carries a valid orientation.
	for skeleton in node.find_children("*","Skeleton3D",true,false):
		for bone in range(skeleton.get_bone_count()):
			var rest: Transform3D = skeleton.get_bone_rest(bone)
			if rest.basis.x.length_squared()+rest.basis.y.length_squared()+rest.basis.z.length_squared()<0.0000000001:
				rest.basis = Basis(skeleton.get_bone_pose_rotation(bone)).scaled(Vector3.ONE*0.00001)
				skeleton.set_bone_rest(bone,rest)
	var player = animation(node)
	if not player: return
	preload("res://animation_tracks.gd").complete_rest_tracks(node,player)
	# Hidden helper parts (notably Pikachu's attack extras) use zero scale in
	# the source clips as well as the rest pose. Keep them visually hidden but
	# invertible, so animation blending never decomposes a singular transform.
	for name in player.get_animation_list():
		var clip = player.get_animation(name)
		for track in range(clip.get_track_count()):
			if clip.track_get_type(track)!=Animation.TYPE_SCALE_3D: continue
			for key in range(clip.track_get_key_count(track)):
				var original: Vector3 = clip.track_get_key_value(track,key)
				var value = original
				for axis in range(3):
					if absf(value[axis])<0.00001:
						value[axis] = -0.00001 if value[axis]<0.0 else 0.00001
				if value!=original: clip.track_set_key_value(track,key,value)

func prepare_model_materials(node: Node, pokemon: String):
	# Preserve the supplied meshes, skeletons, colour maps and silhouettes.
	# Filtering/mips prevent fine textures from crawling as a creature moves.
	if node is MeshInstance3D and node.mesh:
		for surface in range(node.mesh.get_surface_count()):
			var original = node.get_active_material(surface)
			if original is StandardMaterial3D:
				var material = original.duplicate()
				material.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
				material.roughness = maxf(material.roughness,0.68)
				material.metallic_specular = 0.28
				# The inspected Charizard import separates both thin wing membranes.
				# Do not infer skin/ears/eyes from anonymous materials on other species.
				if pokemon=="Charizard" and str(node.name)=="part_12":
					material.backlight_enabled = true
					material.backlight = Color(0.10,0.10,0.10)
					material.backlight_texture = material.albedo_texture
				if material.albedo_texture:
					var image = material.albedo_texture.get_image()
					if image and not image.has_mipmaps() and not image.is_compressed():
						image.generate_mipmaps()
						material.albedo_texture = ImageTexture.create_from_image(image)
				node.set_surface_override_material(surface,material)
	for child in node.get_children(): prepare_model_materials(child,pokemon)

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
	if kind == "attack": choices = ["attack", "attack_default", "attack_2", "idle"]
	if kind=="attack" and fighter.name=="Blastoise" and cue.get("profile",{}).get("family","") in ["waterbeam","wave","bubbles"]:
		choices = ["attack_7","attack_4","idle"]
	if kind == "knockout": choices = ["faint", "idle"]
	if kind == "entrance": choices = ["entrance", "idle"]
	for wanted in choices:
		for anim in player.get_animation_list():
			if String(anim).get_file() == wanted or String(anim).ends_with(wanted):
				var clip = player.get_animation(anim)
				clip.loop_mode = Animation.LOOP_LINEAR if wanted == "idle" else Animation.LOOP_NONE
				# Repeated public-state updates must not restart an idle cycle.
				if wanted=="idle" and player.current_animation==anim and player.is_playing(): return
				var speed = 1.0
				if kind=="attack" and not cue.is_empty():
					speed = clampf(clip.length/maxf(0.5,float(cue.duration)/1000.0*0.9),0.75,1.6)
				player.play(anim,0.28 if wanted=="idle" else 0.0 if fighter.has("attack_anchor") else 0.22,speed)
				if kind=="attack" and fighter.has("attack_anchor"):
					fighter.attack_clip = anim
					player.seek(0.0,true)
				return

func sync_game(game, presentation=false):
	if not presentation: recalled.clear()
	var next_turn = int(game.activePlayer) if game else -1
	if next_turn!=turn_seen:
		turn_seen = next_turn
		turn_pulse = 1.0
	var players = [{"id":1,"active":{"card":{"name":"Charizard"}}},{"id":2,"active":{"card":{"name":"Blastoise"}}}] if not game else game.players
	for i in range(players.size()):
		var p = players[i]
		var id = int(p.id)
		var card = p.active.get("card")
		var pokemon = str(card.get("species", card.name)) if card else ""
		if recalled.get(id,"")==pokemon: pokemon = ""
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
		var b = grounding.reference_bounds(pokemon,bounds(model))
		var scale_factor = model_scale(pokemon,b.size)
		fit.scale = Vector3.ONE*scale_factor
		fit.position = -Vector3(b.get_center().x,b.position.y,b.get_center().z)*scale_factor
		root.position = Vector3(-4.3 if i == 0 else 4.3, 0.11, 0)
		root.rotation.y = PI/2 if i == 0 else -PI/2
		var contact = MeshInstance3D.new()
		var disc = PlaneMesh.new()
		disc.size = Vector2(2.4,2.1)*clampf(b.size.x*scale_factor/2.0,0.65,1.5)
		contact.mesh = disc
		var contact_material = ShaderMaterial.new()
		contact_material.shader = preload("res://contact_shadow.gdshader")
		contact.material_override = contact_material
		contact.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		contact.position.y = -0.055
		root.add_child(contact)
		fighters[id] = {"node":root,"model":model,"fit":fit,"contact":contact,"name":pokemon,"index":i,"height":b.size.y*scale_factor,"animation":animation(model),"ground_base":fit.position.y,"ground_lift":0.0,"fit_base":fit.position,"reference_box":fit.transform*b}
		var fighter = fighters[id]
		if fighter.animation:
			fighter.animation.mixer_applied.connect(func():
				grounding.update(fighter,0.0)
				Contact.pin_horizontal(fighter))
		play(fighters[id], "idle")
		if fighter.animation: fighter.animation.seek(0.0,true)
		fighter.idle_anchor = Contact.anchor(fighter)
		calibrate(fighters[id])
	turn_camera_side = 0.0
	if game and game.phase=="PLAYER_TURN" and fighters.has(next_turn):
		turn_camera_side = -1.0 if fighters[next_turn].index==0 else 1.0
	champion_index = -1
	if game and game.phase == "FINISHED":
		for i in range(players.size()):
			if game.winner == players[i].id: champion_index = i
	podium.visible = champion_index >= 0
	podium.position.x = 4.3 if champion_index == 1 else -4.3
	aura.visible = game != null and game.phase != "FINISHED" and game.phase != "SETUP"
	if game: aura.position.x = -4.3 if int(game.activePlayer) == int(players[0].id) else 4.3

func begin(value: Dictionary):
	finish()
	cue = value.duplicate()
	cue["support_move"] = preload("res://move_presentation.gd").is_support(value)
	cue_time = clock
	did_swap = false
	impact_sent = false
	release_sent = false
	if cue.kind=="entrance": recalled.erase(int(cue.get("player",-1)))
	if cue.kind=="attack": recalled.clear()
	sync_game(cue.after if cue.kind in ["entrance","result"] else cue.before,true)
	var actor = fighters.get(int(cue.get("player", -1)))
	if actor and cue.kind=="attack" and not cue.support_move and not reduced:
		actor.attack_anchor = actor.idle_anchor
		actor.erase("contact_return")
		if actor.animation:
			actor.attack_callback = actor.animation.callback_mode_process
			actor.animation.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	if actor and not (cue.kind=="knockout" and int(cue.get("slot",0))!=0): play(actor,"idle" if cue.support_move or reduced and cue.kind=="attack" else str(cue.kind))
	if cue.support_move:
		if actor: fx.support(actor.node.position,reduced)
	elif cue.kind == "attack":
		fx.set_process(false)
		var defender = fighters.get(int(cue.get("target",-1)))
		var from = Vector3(-4.3 if actor and actor.index == 0 else 4.3, maxf(0.5,actor.height*0.75+0.11) if actor else 1.0, 0)
		var to = Vector3(-from.x,maxf(0.5,defender.height*0.6) if defender else 1.0,0)
		if actor and actor.name=="Charizard":
			from.x += (1 if actor.index==0 else -1)*actor.height*0.38
			from.y = actor.height*0.68+0.11
		if actor and actor.name=="Blastoise":
			from.x += (1 if actor.index==0 else -1)*actor.height*0.13
			from.y = actor.height*0.60+0.11
		if actor and defender and AttackTiming.is_contact(cue):
			Contact.world_bounds(actor) # Prepare the actor hull before the cue clock starts.
			var defender_box = Contact.world_bounds(defender)
			to.x = defender_box.position.x if actor.index==0 else defender_box.end.x
		fx.begin(str(cue.title),from,to,cue.get("profile",{}),reduced,cue.duration)
	elif cue.kind == "entrance" and actor:
		fx.send_out(actor.node.position,reduced,cue.duration,actor.height)
		actor.node.visible = false
	elif cue.kind == "knockout" and actor and int(cue.get("slot",0))==0:
		fx.recall(actor.node.position,reduced,cue.duration,actor.height)
		if not reduced: recall_overlay(actor)
	elif cue.kind in ["energy","evolve"] and actor and int(cue.get("slot",0))==0:
		fx.moment(str(cue.kind),actor.node.position,Color("a1eaff") if cue.kind=="evolve" else Color("ffe29b"),reduced)
	elif cue.kind == "trainer" and actor:
		fx.moment("trainer",actor.node.position,Color("7de3ea"),reduced)
	elif cue.kind == "result" and actor:
		fx.moment("victory",actor.node.position,Color("ffe29b"),reduced)

	# Resource preparation must finish before the presentation clock starts.
	cue_started_msec = Time.get_ticks_msec()

func recall_overlay(actor):
	var glow = ShaderMaterial.new()
	glow.shader = preload("res://recall.gdshader")
	actor["recall_glow"] = glow
	actor["overlays"] = []
	for mesh in actor.model.find_children("*","MeshInstance3D",true,false):
		actor.overlays.append({"mesh":mesh,"previous":mesh.material_overlay})
		mesh.material_overlay = glow

func cue_progress() -> float:
	var elapsed = (Time.get_ticks_msec()-cue_started_msec)/1000.0 if is_processing() else clock-cue_time
	return clampf(elapsed/(maxf(1,float(cue.get("duration",1)))/1000.0),0,1) if not cue.is_empty() else 0.0

func damage_position() -> Vector2:
	var defender = fighters.get(int(cue.get("target",-1)))
	if not defender: return Vector2(960,430)
	var at = defender.node.position+Vector3(2.9 if defender.index==1 else -2.9,maxf(1.3,defender.height*0.75),0)
	var screen = camera.unproject_position(at)
	return Vector2(clampf(screen.x,280,1640),clampf(screen.y,410,515))

func finish():
	# Later cosmetic cues may carry a pre-knockout snapshot. Keep a completed
	# recall removed until a new entrance or an authoritative board refresh.
	if cue.get("kind")=="knockout" and int(cue.get("slot",0))==0 and cue_progress()>=0.69:
		var actor = fighters.get(int(cue.get("player",-1)))
		if actor: recalled[int(cue.player)] = actor.name
	cue = {}
	fx.clear()
	fx.set_process(is_processing())
	for id in fighters:
		var fighter = fighters[id]
		fighter.node.position = Vector3(-4.3 if fighter.index==0 else 4.3,0.53 if fighter.index==champion_index else 0.11,0)
		fighter.node.rotation.z = 0
		if fighter.has("attack_anchor"): fighter.contact_return=0.32
		if fighter.has("attack_callback") and fighter.animation: fighter.animation.callback_mode_process=fighter.attack_callback
		fighter.erase("attack_callback")
		fighter.erase("attack_clip")
		fighter.node.scale = Vector3.ONE
		fighter.node.visible = not recalled.has(id)
		fighter.contact.visible = true
		for entry in fighter.get("overlays",[]):
			if is_instance_valid(entry.mesh): entry.mesh.material_overlay = entry.previous
		fighter.erase("overlays")
		fighter.erase("recall_glow")
		play(fighter, "idle")

func _process(delta):
	clock += delta
	turn_pulse = maxf(0.0,turn_pulse-delta*0.65)
	for i in range(court_glows.size()):
		var m = court_glows[i].material_override
		m.set_shader_parameter("motion_time",clock)
		m.set_shader_parameter("motion",0.0 if reduced else 1.0)
		m.set_shader_parameter("intensity",0.55 if i==2 else 0.8 if (i==0 and aura.position.x<0) or (i==1 and aura.position.x>0) else 0.25)
		m.set_shader_parameter("impulse",turn_pulse if not reduced else 0.0)
	scenery.reduced = reduced
	scenery.low = quality_low
	for fighter in fighters.values():
		if fighter.has("contact_return"):
			fighter.contact_return = maxf(0.0,fighter.contact_return-delta)
			if fighter.contact_return<=0.0:
				fighter.erase("attack_anchor")
				fighter.erase("contact_return")
				fighter.fit.position.x=fighter.fit_base.x
				fighter.fit.position.z=fighter.fit_base.z
		Contact.pin_horizontal(fighter)
		fighter.node.position = Vector3(-4.3 if fighter.index == 0 else 4.3, 0.53 if fighter.index == champion_index else 0.11, 0)
		fighter.node.scale = Vector3.ONE
		fighter.node.rotation.z = 0
		grounding.update(fighter,delta)
	var tallest = 2.5
	for fighter in fighters.values(): tallest = maxf(tallest,fighter.height)
	var extra = maxf(0,tallest-2.5)
	var camera_goal = Vector3(sin(clock*0.05)*0.35,5.4+extra*0.3,20.8+extra*1.2)
	if fighters.is_empty():
		camera_goal = Vector3(sin(clock*0.075)*0.9,6.6+sin(clock*0.06)*0.06,24.8+cos(clock*0.075)*0.15)
	var impact_offset = Vector3.ZERO
	var target = Vector3(0, 1.35, 0)
	# Favour the trainer currently taking their turn without hiding the rival.
	# The persistent camera rig eases this bias when turns change.
	camera_goal.x += turn_camera_side*turn_camera_distance
	target.x += turn_camera_side*turn_camera_focus
	if not cue.is_empty():
		var p = cue_progress()
		var actor = fighters.get(int(cue.get("player", -1)))
		if cue.kind == "attack" and not cue.get("support_move",false):
			var hit = AttackTiming.impact(cue)
			var defender = fighters.get(int(cue.get("target",-1)))
			if actor and actor.has("attack_clip"):
				var clip = actor.animation.get_animation(actor.attack_clip)
				actor.animation.seek(p*clip.length,true)
				Contact.pin_horizontal(actor)
			if not reduced:
				camera_goal.z -= sin(p*PI)*0.75
				if defender and AttackTiming.damaged(cue):
					var recoil = AttackTiming.recoil(p,hit)
					var direction = -1.0 if defender.index==0 else 1.0
					defender.node.position.x += direction*recoil*clampf(defender.height*0.24,0.40,0.90)
					defender.node.rotation.z = -direction*recoil*0.065
				if actor and defender and AttackTiming.is_contact(cue):
					var distance = Contact.approach_distance(actor,defender)
					actor.node.position.x += (1.0 if actor.index==0 else -1.0)*distance*AttackTiming.approach(p)
					Contact.enforce(actor,defender)
				if p>=hit and p<hit+0.27:
					impact_offset.x += sin((p-hit)*90)*float(cue.get("profile",{}).get("shake",0.06))*(1.0-smoothstep(hit,hit+0.27,p))
			# Draw effects and dispatch sound/HUD only after the contact transform.
			fx.seek_attack(p,cue.duration)
			if p>=AttackTiming.release(cue) and not release_sent:
				release_sent = true
				attack_released.emit(cue)
			if p>=hit and not impact_sent:
				impact_sent = true
				attack_impacted.emit(cue)
				if AttackTiming.damaged(cue): scenery.react_to_hit(float(cue.get("profile",{}).get("shake",0.04))*0.45)

		elif cue.kind == "knockout" and actor and int(cue.get("slot",0)) == 0:
			actor.node.visible = p<0.69
			if not reduced:
				var gather = smoothstep(0.28,0.66,p)
				var scale_factor = maxf(0.001,1.0-gather)
				var base = actor.node.position
				actor.node.scale = Vector3.ONE*scale_factor
				actor.node.position = base.lerp(fx.recall_point(base),gather)
				actor.node.position.y += actor.height*0.4*scale_factor*gather
				actor.contact.visible = p<0.28
				if actor.has("recall_glow"): actor.recall_glow.set_shader_parameter("strength",smoothstep(0.16,0.32,p))
		elif cue.kind == "evolve" and p > 0.5 and not did_swap:
			sync_game(cue.after)
			did_swap = true
		elif cue.kind == "entrance" and actor:
			actor.node.visible = p>=0.52
			if not reduced: actor.node.scale = Vector3.ONE*maxf(0.001,lerpf(0.82,1.0,smoothstep(0.52,0.64,p)))
		elif cue.kind == "result" and actor and not reduced:
			var ease = smoothstep(0,0.75,p)
			camera_goal = camera_goal.lerp(Vector3(actor.node.position.x*0.5,6,15),ease)
			target.x = actor.node.position.x*0.55*ease
		elif cue.kind == "intro" and not reduced:
			camera_goal += Vector3(0,1.4,3.0)*(1.0-smoothstep(0,1,p))
		if actor and not reduced and not quality_low and cue.kind in ["attack","evolve"] and not cue.get("support_move",false):
			var strength = sin(p*PI)
			var side = actor.node.position.x
			var direction = 1.0 if cue.kind=="evolve" else lerpf(1.0,-1.0,smoothstep(0.28,0.65,p))
			camera_goal.x += side*0.24*strength*direction
			camera_goal.z -= (1.25 if cue.kind == "evolve" else 0.65)*strength
			target.x += side*0.14*strength
	if reduced:
		# One readable, fixed composition for Express/Reduced Motion, including
		# empty spots, differently sized replacements and podium transitions.
		camera_goal = Vector3(0,6.4,24.0)
		target = Vector3(0,1.35,0)
	camera_motion.response = 7.0
	camera_motion.advance(camera_goal,target,delta,reduced)
	camera.position = camera_motion.position+impact_offset
	camera.look_at(camera_motion.focus)
