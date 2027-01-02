extends Node3D

var pieces = []
var elapsed = 0.0
var rng = RandomNumberGenerator.new()
var light: OmniLight3D
var textures = {}
var ball: Node3D
var ball_lid: Node3D
var ball_start = Vector3.ZERO
var ball_end = Vector3.ZERO
var quality_scale = 0.75
var current_family = ""
var effect_root: Node3D
var cached_attacks = {}
var active_cache_key = ""
var transfer = ""
var transfer_seconds = 1.8
var signature_effect: Node3D
var contact_seconds = 0.0
var slap_hand: Node3D

func container() -> Node3D:
	if not is_instance_valid(effect_root):
		effect_root = Node3D.new()
		add_child(effect_root)
	return effect_root

func clear():
	# Keep recent attack resources alive: releasing/recreating them stalls some
	# Compatibility drivers. Hidden cached roots have no processing or draw cost.
	if is_instance_valid(effect_root):
		effect_root.visible = false
		if active_cache_key.is_empty(): effect_root.queue_free()
	effect_root = null
	active_cache_key = ""
	pieces = []
	light = null
	ball = null
	ball_lid = null
	elapsed = 0.0
	current_family = ""
	contact_seconds = 0.0
	transfer = ""
	signature_effect = null
	slap_hand = null

func material(color: Color, sprite = ""):
	var m = StandardMaterial3D.new()
	m.albedo_color = color
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	if sprite.is_empty() and current_family in ["rocks","quake","ice","leaves"]:
		m.shading_mode = BaseMaterial3D.SHADING_MODE_PER_PIXEL
		m.roughness = 0.18 if current_family=="ice" else 0.88
		m.metallic = 0.0
	if not sprite.is_empty():
		if not textures.has(sprite):
			var image = load("res://assets/"+sprite+".png").get_image()
			if not image.has_mipmaps(): image.generate_mipmaps()
			textures[sprite] = ImageTexture.create_from_image(image)
		m.albedo_texture = textures[sprite]
		m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
		if sprite in ["flame_01","fire_01","spark_01","star_04","trace_01"]:
			m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
			m.emission_enabled = true
			m.emission = color
			m.emission_energy_multiplier = 2.0
	return m

func piece(mesh: Mesh, color: Color, origin: Vector3, destination: Vector3, delay: float, life: float, size: float, sprite = "", arc = 0.0, spin = 0.0, growth = 1.0):
	var n = MeshInstance3D.new()
	n.mesh = mesh
	n.material_override = material(color,sprite)
	n.position = origin
	n.visible = false
	container().add_child(n)
	pieces.append({"node":n,"start":origin,"end":destination,"delay":delay,"life":life,"size":size,"arc":arc,"spin":spin,"growth":growth,"color":color})
	return n

func sprite(color, origin, destination, delay, life, size, texture_name="spark_01", arc=0.0, growth=1.0):
	var q = QuadMesh.new()
	q.size = Vector2.ONE
	var n = piece(q,color,origin,destination,delay,life,size,texture_name,arc,0,growth)
	if texture_name=="flame_01" and current_family in ["firestream","fireburst","fireball","explosion"]:
		var flame = ShaderMaterial.new()
		flame.shader = preload("res://element_flame.gdshader")
		flame.set_shader_parameter("grain_map",preload("res://surface_library.gd").grain())
		flame.set_shader_parameter("flame_map",textures[texture_name])
		n.material_override = flame
	return n

func orb(color, origin, destination, delay, life, size, arc=0.0):
	var sphere = SphereMesh.new()
	sphere.radius = 0.5
	sphere.height = 1
	sphere.radial_segments = 12
	sphere.rings = 6
	return piece(sphere,color,origin,destination,delay,life,size,"",arc)

func ring(color, origin, destination, delay, life, size, vertical=false, growth=2.0):
	var mesh = TorusMesh.new()
	mesh.inner_radius = 0.85
	mesh.outer_radius = 1.0
	mesh.rings = 32
	mesh.ring_segments = 6
	var n = piece(mesh,color,origin,destination,delay,life,size,"",0,0,growth)
	if vertical: n.rotation.z = PI/2
	return n

func line(color, a: Vector3, b: Vector3, delay: float, life: float, width: float):
	var mesh = CylinderMesh.new()
	mesh.top_radius = width
	mesh.bottom_radius = width
	mesh.height = maxf(0.001,a.distance_to(b))
	mesh.radial_segments = 8
	var n = piece(mesh,color,(a+b)/2,(a+b)/2,delay,life,1)
	n.quaternion = Quaternion(Vector3.UP,(b-a).normalized())
	return n

func scatter(color, at, count, delay, texture_name="spark_01", radius=2.0):
	for i in range(maxi(1,int(count*quality_scale))):
		var offset = Vector3(rng.randf_range(-1,1),rng.randf_range(0.2,1.8),rng.randf_range(-1,1))*radius
		sprite(color,at,at+offset,delay+rng.randf_range(0,0.12),0.7,rng.randf_range(0.2,0.5),texture_name,0.2)

func burst(at: Vector3, color: Color, reduced=false):
	clear()
	ring(color,Vector3(at.x,0.16,at.z),Vector3(at.x,0.16,at.z),0,0.9,0.4,false,4)
	scatter(color,at,8 if reduced else 26,0,"star_04",1.5)

func moment(kind: String, at: Vector3, color: Color, reduced=false):
	clear()
	rng.seed = kind.hash() & 0x7fffffff
	if reduced:
		ring(Color(color,0.5),at,at,0,0.4,0.7,false,1.3)
		return
	var top = at+Vector3.UP*2.0
	if kind=="victory":
		for i in range(int(64*quality_scale)):
			var paper = QuadMesh.new()
			paper.size = Vector2(0.12,0.24)
			var start = top+Vector3(rng.randf_range(-3,3),rng.randf_range(1,4),rng.randf_range(-1.5,1.5))
			piece(paper,[color,Color("8be0e4"),Color("e9c5ff")][i%3],start,start+Vector3(rng.randf_range(-1,1),-4.0,0),i*0.01,2.7,1.0,"",0,3.0)
	else:
		var n = int((36 if kind=="evolve" else 20)*quality_scale)
		for i in range(n):
			var a = float(i)/n*TAU*2.0
			var start = at+Vector3(cos(a)*1.6,0.1,sin(a)*1.6)
			var end = top+Vector3(cos(a+1.5)*0.3,0.6,sin(a+1.5)*0.3)
			if kind=="knockout":
				start = top+Vector3(cos(a),rng.randf_range(-0.7,0.7),sin(a))
				end = at+Vector3.UP*0.4
			sprite(color,start,end,float(i)*0.012,0.85 if kind!="evolve" else 1.15,0.22,"star_04",0.15,0.35)
		for i in range(3 if kind=="evolve" else 1):
			ring(Color(color,0.55),at+Vector3.UP*0.1,at+Vector3.UP*(1.3 if kind=="evolve" else 0.12),i*0.18,0.85,0.5,false,4.5)

# Transfer effects share the cue's normalized clock with the fighter. No timers
# can outlive a reconnect, a skipped cue, or Express mode.
func send_out(at: Vector3, reduced=false, duration=1800, height=2.0):
	clear()
	transfer = "entrance"
	transfer_seconds = maxf(0.1,float(duration)/1000.0)
	if reduced:
		ring(Color("bdeaff80"),at,at,0,transfer_seconds,0.65,false,1.0)
		return
	rng.seed = 824
	make_ball()
	ball_start = Vector3(-8 if at.x<0 else 8,1.2,6)
	ball_end = at+Vector3(0,0.85,0)
	ball.position = ball_start
	var centre = at+Vector3.UP*maxf(0.8,height*0.48)
	# Soft, overlapping clouds cover the reveal; a single light pulse replaces
	# the old exposed miniature-to-full-size swap.
	for i in range(maxi(5,int(10*quality_scale))):
		var offset = Vector3(rng.randf_range(-0.6,0.6),rng.randf_range(-0.25,0.5),rng.randf_range(0.9,1.4))
		sprite(Color("d8f5ffe8"),centre+offset,centre+offset*3.2+Vector3.UP*0.3,transfer_seconds*(0.43+i*0.007),transfer_seconds*0.40,maxf(1.6,height*0.95),"smoke_07",0.1,1.6)
	var veil_mesh = QuadMesh.new()
	var veil_at = centre+Vector3(0,0,1.8)
	var veil = piece(veil_mesh,Color("e7faff"),veil_at,veil_at,transfer_seconds*0.44,transfer_seconds*0.21,maxf(3.2,height*1.8),"",0,0,1.1)
	var veil_material = ShaderMaterial.new()
	veil_material.shader = preload("res://release_cloud.gdshader")
	veil.material_override = veil_material
	sprite(Color("eafbffc0"),centre,centre,transfer_seconds*0.45,transfer_seconds*0.25,maxf(2.0,height*1.4),"star_04",0,1.45)
	for i in range(int(18*quality_scale)):
		var offset = Vector3(rng.randf_range(-2,2),rng.randf_range(0.2,3),rng.randf_range(-1,1))
		sprite(Color("b9f0ff"),centre,centre+offset,transfer_seconds*0.49,transfer_seconds*0.36,0.16,"star_04",0.15,0.3)
	ring(Color("c9f4ff80"),at+Vector3.UP*0.05,at+Vector3.UP*0.05,transfer_seconds*0.46,transfer_seconds*0.4,0.3,false,7)
	transfer_light(centre,Color("bdeaff"))

func recall(at: Vector3, reduced=false, duration=1600, height=2.0):
	clear()
	transfer = "recall"
	transfer_seconds = maxf(0.1,float(duration)/1000.0)
	ball_end = recall_point(at)
	if reduced:
		ring(Color("ffcbd680"),at,at,0,transfer_seconds,0.65,false,1.0)
		return
	rng.seed = 825
	make_ball()
	ball_start = ball_end
	ball.position = ball_start
	var centre = at+Vector3.UP*maxf(0.6,height*0.45)
	line(Color("ffc5db65"),centre,ball_end,transfer_seconds*0.25,transfer_seconds*0.48,0.055)
	for i in range(int(20*quality_scale)):
		var offset = Vector3(rng.randf_range(-0.8,0.8),rng.randf_range(-0.5,0.7),rng.randf_range(-0.6,0.6))
		sprite(Color("ffcbd6"),centre+offset,ball_end,transfer_seconds*(0.24+i*0.008),transfer_seconds*0.35,0.2,"star_04",0.15,0.25)
	sprite(Color("ffe1eb90"),ball_end,ball_end,transfer_seconds*0.55,transfer_seconds*0.22,1.15,"star_04",0,1.0)
	transfer_light(ball_end,Color("ffcbd6"))

func recall_point(at: Vector3) -> Vector3:
	return at+Vector3(-1.4 if at.x<0 else 1.4,1.2,2.0)

func transfer_light(at: Vector3, color: Color):
	light = OmniLight3D.new()
	light.position = at
	light.light_color = color
	light.light_energy = 0
	light.omni_range = 5
	light.shadow_enabled = false
	container().add_child(light)

func make_ball():
	ball = Node3D.new()
	container().add_child(ball)
	# Both shells share the sphere's equator. A Godot hemisphere's height
	# is its radius, not the diameter used by a full SphereMesh.
	var radius = 0.32
	ball_lid = Node3D.new()
	ball_lid.position.z = -radius
	ball.add_child(ball_lid)
	for upper in [true,false]:
		var mesh = SphereMesh.new()
		mesh.radius = radius
		mesh.height = radius
		mesh.is_hemisphere = true
		var half = MeshInstance3D.new()
		half.mesh = mesh
		half.material_override = shell_material(Color("e7344e") if upper else Color("f3f5fa"))
		if upper:
			ball_lid.add_child(half)
			half.position.z = radius
		else:
			half.rotation.z = PI
			ball.add_child(half)
	var rim = MeshInstance3D.new()
	var torus = TorusMesh.new()
	torus.inner_radius = 0.30
	torus.outer_radius = 0.34
	rim.mesh = torus
	rim.material_override = shell_material(Color("101a29"))
	ball.add_child(rim)
	var bezel = MeshInstance3D.new()
	var bezel_mesh = CylinderMesh.new()
	bezel_mesh.top_radius = 0.105
	bezel_mesh.bottom_radius = 0.105
	bezel_mesh.height = 0.035
	bezel.mesh = bezel_mesh
	bezel.position.z = 0.315
	bezel.rotation.x = PI/2
	bezel.material_override = shell_material(Color("101a29"))
	ball.add_child(bezel)
	var button = MeshInstance3D.new()
	var button_mesh = CylinderMesh.new()
	button_mesh.top_radius = 0.072
	button_mesh.bottom_radius = 0.072
	button_mesh.height = 0.018
	button.mesh = button_mesh
	button.position.z = 0.34
	button.rotation.x = PI/2
	button.material_override = shell_material(Color.WHITE)
	ball.add_child(button)
func shell_material(color: Color):
	var m = StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = 0.22
	m.metallic = 0.15
	return m

func support(at: Vector3, reduced: bool):
	clear()
	var base = Vector3(at.x,0.16,at.z)
	ring(Color(0.5,0.85,0.88,0.4),base,base,0,0.7,0.85,false,1.5)
	if not reduced:
		for i in range(5):
			var angle = i*TAU/5.0
			var from = at+Vector3(cos(angle),0.6,sin(angle))
			sprite(Color(0.7,0.93,1,0.6),from,from+Vector3.UP*0.7,i*0.06,0.85,0.18,"star_04")

func begin(_move: String, origin: Vector3, target: Vector3, profile: Dictionary, reduced: bool, duration = 2500):
	clear()
	var is_contact = str(profile.get("family","impact")) in preload("res://attack_timing.gd").CONTACT
	contact_seconds = float(duration)/1000.0 if is_contact else 0.0
	var cache_key = str([_move,origin,target,profile,quality_scale,duration])
	if not reduced and cached_attacks.has(cache_key):
		var cached = cached_attacks[cache_key]
		active_cache_key = cache_key
		effect_root = cached.root
		pieces = cached.pieces
		light = cached.light
		current_family = cached.family
		effect_root.visible = true
		light.light_energy = 0.0
		signature_effect = cached.get("signature")
		slap_hand = cached.get("slap_hand")
		if is_instance_valid(slap_hand): slap_hand.advance(0.0)
		if is_instance_valid(signature_effect): signature_effect.advance(0.0)
		for p in pieces:
			p.node.visible = false
			p.node.rotation = p.initial_rotation
		return
	rng.seed = int(profile.get("seed",7))
	var family = str(profile.get("family","impact"))
	current_family = family
	var variant = str(profile.get("variant","default"))
	var color = Color(str(profile.get("color","ffe2a6")))
	var count = maxi(1,int(int(profile.get("count",8))*quality_scale))
	if family in ["firestream","fireburst","waterbeam"]: count=maxi(count,int(18*quality_scale))
	var size = float(profile.get("scale",0.8))
	var tempo = float(profile.get("tempo",1))
	if reduced:
		var hit = preload("res://attack_timing.gd").impact({"profile":profile})
		ring(color,target,target,float(duration)/1000.0*hit,float(duration)/1000.0*(1.0-hit),0.4,false,1.5)
		return
	if _move=="Explosive Vortex":
		signature_effect = preload("res://explosive_vortex.gd").new()
		container().add_child(signature_effect)
		signature_effect.build(origin,target,quality_scale,float(duration)/1000.0)
		light = signature_effect.light
		cache_attack(cache_key)
		return
	light = OmniLight3D.new()
	light.position = target+Vector3.UP
	light.light_color = color
	light.omni_range = 6
	light.light_energy = 0.0
	light.shadow_enabled = false
	container().add_child(light)
	if is_contact:
		if _move=="Gentle Slap":
			slap_hand=preload("res://slap_hand.gd").new()
			container().add_child(slap_hand)
			slap_hand.build(origin,target,float(duration)/1000.0)
		contact_burst(target,color,family,float(duration)/1000.0)
		cache_attack(cache_key)
		return
	element_layers(family,color,origin,target)
	match family:
		"firestream", "waterbeam":
			if family=="waterbeam":
				for side in [-1,1] if _move=="Twin Cannons" else [0]:
					var nozzle = origin+Vector3(0,0,side*0.46)
					var jet = line(Color(0.24,0.66,0.88,0.78),nozzle,target+Vector3(0,0,side*0.3),0.38,0.86,0.105)
					var fluid = ShaderMaterial.new()
					fluid.shader = preload("res://element_stream.gdshader")
					jet.material_override = fluid
			for i in range(count):
				var spread = Vector3(0,rng.randf_range(-0.45,0.45),rng.randf_range(-0.55,0.55))*size
				var nozzle = origin+Vector3(0,0,(-0.46 if i%2==0 else 0.46)) if _move=="Twin Cannons" else origin
				sprite(color,nozzle,target+spread,0.2+float(i)/count*0.85,0.5/tempo,size*1.5,"flame_01" if family=="firestream" else "trace_01",0,1.7)
			scatter(color,target,26,0.8,"fire_01" if family=="firestream" else "spark_01")
		"fireburst":
			for i in range(maxi(4,int(8*quality_scale))):
				var a = float(i)/8*TAU
				var at = target+Vector3(cos(a)*2.0,-1.8,sin(a)*2.0)
				sprite(Color("ff9a3d"),at,at+Vector3.UP*1.6,0.48+i*0.035,0.95,1.6,"flame_01",0,1.4)
			if variant == "star":
				orb(color,origin,target,0.15,0.6,0.8)
				for i in range(5):
					var a = float(i)*TAU/5-PI/2
					var end = target+Vector3(0,cos(a)*2.4,sin(a)*2.4)
					for n in range(7): sprite(color,target,end,0.7+n*0.025,0.65,0.8,"flame_01")
			else:
				for i in range(count):
					var a = float(i)/count*TAU*3
					var at = target+Vector3(cos(a)*1.5,float(i)/count*3-1,sin(a)*1.5)
					sprite(color,at,at+Vector3.UP*0.8,0.25+float(i)/count*0.75,0.85,size*1.4,"flame_01")
		"fireball":
			for i in range(count):
				var end = target+Vector3(0,rng.randf_range(-0.35,0.35),rng.randf_range(-0.5,0.5))
				sprite(color,origin,end,0.2+i*0.09,0.6,size,"fire_01",0.4)
			scatter(color,target,20,0.9,"flame_01")
		"bubbles":
			for i in range(count):
				var end = target+Vector3(0,rng.randf_range(-0.6,0.7),rng.randf_range(-0.9,0.9))
				sprite(color,origin,end,0.15+float(i)/count*0.7,0.75,size,"circle_05",rng.randf_range(0.1,0.7))
			scatter(color,target,15,1.0)
		"wave":
			for i in range(7):
				var n = ring(color,origin,target,0.15+i*0.1,0.75,0.7,true,2)
				n.scale.z = 0.6
			scatter(color,target,35,1.0)
		"vortex":
			for i in range(maxi(8,int(32*quality_scale))):
				var a = float(i)/32*TAU*3
				var at = target+Vector3(cos(a)*1.8,-1+float(i)/32*3.8,sin(a)*1.8)
				sprite(color,at,at+Vector3(-sin(a),1,cos(a)),0.2+float(i)/32*0.6,0.9,0.8,"trace_01")
		"rocks", "quake":
			for i in range(count):
				var rock = PrismMesh.new()
				rock.size = Vector3(0.6,1,0.7)
				var start = origin if family=="rocks" else Vector3(target.x+rng.randf_range(-2,2),-0.7,rng.randf_range(-2,2))
				var end = target+Vector3(rng.randf_range(-1.5,1.5),rng.randf_range(-0.5,0.5),rng.randf_range(-1.5,1.5))
				piece(rock,color,start,end,0.2+float(i)/count*0.7,0.75,size,"",2.8 if family=="rocks" else 0.8,3)
			for i in range(4): ring(color,Vector3(target.x,0.2,0),Vector3(target.x,0.2,0),0.45+i*0.15,0.8,0.3,false,8)
			scatter(Color("c5b7a2"),Vector3(target.x,0.3,0),20,0.65,"smoke_07",2.5)
		"lightning":
			if variant=="rings":
				for i in range(count): ring(color,origin,target,0.2+i*0.12,0.6,0.4,true,2)
			else:
				for bolt in range(count):
					var start = target+Vector3(0,7,0) if variant=="sky" else origin
					for n in range(9):
						var a = start.lerp(target,float(n)/9)
						var b = start.lerp(target,float(n+1)/9)
						if n>0: a += Vector3(0,sin(n*2.1+bolt)*0.7,cos(n+bolt)*0.35)
						if n<8: b += Vector3(0,sin((n+1)*2.1+bolt)*0.7,cos(n+1+bolt)*0.35)
						line(color,a,b,0.3+bolt*0.22,0.17,0.045*size)
			scatter(color,target,28,0.8)
		"ice", "leaves":
			for i in range(count):
				var mesh = PrismMesh.new()
				mesh.size = Vector3(0.25,0.9,0.15) if family=="ice" else Vector3(0.08,0.5,0.8)
				var start = target+Vector3(rng.randf_range(-3,3),5,rng.randf_range(-2,2)) if variant=="storm" else origin
				var end = target+Vector3(0,rng.randf_range(-0.8,0.8),rng.randf_range(-1.2,1.2))
				piece(mesh,color,start,end,0.2+float(i)/count*0.8,0.65,size,"",0.5,5)
			scatter(color,target,20,0.9,"star_04")
		"beam":
			ring(color,origin,origin,0,0.65,0.2,true,4)
			line(color,origin,target,0.6,0.8,0.22*size)
			line(Color.WHITE,origin,target,0.62,0.65,0.08*size)
			scatter(color,target,40,1.05)
		"psychic", "drain":
			for i in range(count):
				var a = target if family=="drain" else origin
				var b = origin if family=="drain" else target
				ring(color,a,b,0.2+i*0.075,0.75,0.22,true,2.5)
			scatter(color,origin if family=="drain" else target,20,1.0,"star_04")
		"poison":
			for i in range(maxi(8,int(26*quality_scale))):
				var offset = Vector3(0,rng.randf_range(-0.3,1),rng.randf_range(-1.2,1.2))
				sprite(Color(color,0.6),origin,target+offset,0.15+i*0.035,0.8,0.6,"smoke_07",0.3,3)
		"vines":
			for n in range(count):
				for i in range(16):
					var a = origin.lerp(target,float(i)/16)+Vector3(0,sin(i*0.5+n)*0.4,cos(i*0.5+n)*0.3)
					var b = origin.lerp(target,float(i+1)/16)+Vector3(0,sin((i+1)*0.5+n)*0.4,cos((i+1)*0.5+n)*0.3)
					line(color,a,b,0.2+i*0.025+n*0.12,0.45,0.05)
		"slash":
			for i in range(count):
				var start = target+Vector3(-0.8,1.4,float(i%3)*0.45-0.5)
				var end = start+Vector3(1.6,-2.2,0)
				line(color,start,end,0.4+float(i)*0.08,0.3,0.035*size)
				sprite(Color.WHITE,start,end,0.35+i*0.08,0.32,0.45,"trace_01")
			scatter(color,target,14,0.65)
		"bite":
			for row in [-1,1]:
				for i in range(5):
					var tooth = PrismMesh.new()
					tooth.size = Vector3(0.4,0.65,0.35)
					var at = target+Vector3(0,row*1.4,(i-2)*0.4)
					var n = piece(tooth,color,at,at-Vector3(0,row*1.05,0),0.35,0.6,1)
					n.rotation.z = PI if row==1 else 0
			scatter(color,target,18,0.7)
		"heal", "status":
			var at = origin if family=="heal" else target
			for i in range(5): ring(color,at-Vector3(0,0.8,0),at+Vector3(0,1.4,0),i*0.16,0.9,0.8,false,1.2)
			scatter(color,at,18,0.2,"star_04",1.3)
		"explosion":
			for i in range(maxi(12,int(50*quality_scale))):
				var end = origin+Vector3(rng.randf_range(-4,4),rng.randf_range(0,4),rng.randf_range(-3,3))
				sprite(color,origin,end,0.3,0.9,1,"fire_01",0,2)
			ring(color,Vector3(origin.x,0.2,0),Vector3(origin.x,0.2,0),0.3,0.9,0.3,false,10)
		_:
			for i in range(mini(count,5)):
				var at = target+Vector3(0,rng.randf_range(-0.5,0.5),rng.randf_range(-0.5,0.5))
				sprite(color,at,at,0.4+i*0.14,0.35,1.1,"star_04",0,1.8)
				ring(color,at,at,0.4+i*0.14,0.4,0.2,true,4)
	cache_attack(cache_key)

func contact_burst(target: Vector3, color: Color, family: String, seconds: float):
	var hit = seconds*0.48
	var life = seconds*0.26
	# A clear colour splash at the collision plane, with smaller sparks behind it.
	sprite(Color(color,0.85),target,target,hit,life,1.45,"star_04",0,2.2)
	var halo=ring(Color(color,0.7),target,target,hit,life,0.28,false,5.0)
	halo.rotation.x=PI/2
	for i in range(maxi(5,int(14*quality_scale))):
		var angle = float(i)/14.0*TAU
		var end = target+Vector3(cos(angle)*1.1,sin(angle)*1.3,0.2)
		sprite(color,target,end,hit,life,0.24,"spark_01",0,0.4)
	if family=="slash":
		for i in range(3): line(Color(color,0.9),target+Vector3(0,0.8,i*0.3-0.5),target+Vector3(0,-0.8,i*0.3+0.2),hit+i*seconds*0.015,life*0.65,0.045)
	var floor_at = Vector3(target.x,0.16,target.z)
	ring(Color(color,0.28),floor_at,floor_at,hit,seconds*0.32,0.3,false,5.0)
	light.position = target+Vector3.UP*0.2

func seek_attack(progress: float, duration: float):
	# Stadium, animated models, particles, sound and HUD consume this same beat.
	elapsed = clampf(progress,0,1)*duration/1000.0
	_process(0.0)


func cache_attack(cache_key: String):
	for p in pieces: p.initial_rotation = p.node.rotation
	while cached_attacks.size()>=8:
		var oldest = cached_attacks.keys()[0]
		cached_attacks[oldest].root.queue_free()
		cached_attacks.erase(oldest)
	active_cache_key = cache_key
	cached_attacks[cache_key] = {"root":effect_root,"pieces":pieces,"light":light,"family":current_family,"signature":signature_effect,"slap_hand":slap_hand}

func element_layers(family: String, color: Color, origin: Vector3, target: Vector3):
	# Accent layers are bounded and finish inside the existing attack cue.
	# This changes presentation only, never the authoritative state/damage timing.
	var floor_at = Vector3(target.x,0.16,target.z)
	# Readable anticipation, a travelling accent and an impact crown share the
	# original cue timeline. Nothing delays rules, prompts or the next action.
	if family not in ["heal","status","poison","drain"]:
		ring(Color(color,0.28),Vector3(origin.x,0.14,origin.z),Vector3(origin.x,0.14,origin.z),0,0.5,0.3,false,5.0)
		for i in range(maxi(4,int(12*quality_scale))):
			var a = float(i)/12.0*TAU
			var offset = Vector3(cos(a)*0.7,0,sin(a)*0.7)
			sprite(Color(color,0.55),floor_at+offset,floor_at+offset*2.5+Vector3.UP*0.65,0.68+i*0.008,0.48,0.18,"spark_01",0.3,0.5)
	if family in ["firestream","fireburst","fireball","explosion"]:
		for i in range(maxi(3,int(8*quality_scale))):
			var offset = Vector3(rng.randf_range(-0.7,0.7),rng.randf_range(0.0,0.5),rng.randf_range(-0.6,0.6))
			sprite(Color("ffdf9a"),origin,target+offset,0.25+i*0.045,0.42,0.35,"flame_01",0.1,1.8)
			sprite(Color(0.16,0.13,0.12,0.18),target+offset,target+offset+Vector3(0.2,1.4,0),0.85+i*0.035,0.85,0.65,"smoke_07",0.0,2.5)
		scatter(Color("ffd482"),target,14,0.80,"spark_01",2.1)
	elif family in ["waterbeam","wave","bubbles","vortex"]:
		if family=="waterbeam":
			for i in range(8):
				var a = origin.lerp(target,float(i)/8)
				var b = origin.lerp(target,float(i+1)/8)
				line(Color(0.68,0.91,1.0,0.55),a,b,0.22+i*0.06,0.38,0.035)
		for i in range(2): ring(Color(0.67,0.89,0.95,0.42),floor_at,floor_at,0.72+i*0.16,0.7,0.5,false,4.0)
		scatter(Color(0.78,0.94,1.0,0.6),target,20,0.80,"spark_01",1.8)
	elif family in ["ice","psychic","beam","lightning"]:
		ring(Color(color,0.3),floor_at,floor_at,0.65,0.75,0.35,false,5.0)
		scatter(color.lightened(0.45),target,10,0.72,"star_04",1.25)
	elif family in ["impact","slash","kick","bite","rocks","quake"]:
		scatter(Color(0.49,0.45,0.39,0.28),floor_at,10,0.65,"smoke_07",1.8)
		ring(Color(0.79,0.73,0.59,0.26),floor_at,floor_at,0.6,0.55,0.4,false,4.0)

func _process(delta):
	elapsed += delta
	if is_instance_valid(slap_hand): slap_hand.advance(elapsed)
	if is_instance_valid(signature_effect):
		signature_effect.advance(elapsed)
		return
	var progress = clampf(elapsed/transfer_seconds,0,1)
	if is_instance_valid(ball):
		if transfer=="recall":
			var leaving = smoothstep(0.78,1.0,progress)
			ball.position = ball_end.lerp(Vector3(-9 if ball_end.x<0 else 9,2,7),leaving)
			ball.rotation.z = leaving*TAU
			ball_lid.rotation.x = -smoothstep(0.12,0.25,progress)*(1-smoothstep(0.68,0.78,progress))*1.7
			ball.visible = progress>=0.12 and progress<1.0
		else:
			var t = smoothstep(0.0,0.43,progress)
			ball.position = ball_start.lerp(ball_end,t)+Vector3(0,sin(t*PI)*2.7,0)
			ball.rotation.z = t*TAU*2
			ball_lid.rotation.x = -smoothstep(0.43,0.53,progress)*1.7
			ball.visible = progress<0.63
	if is_instance_valid(light):
		if not transfer.is_empty():
			var from = 0.43 if transfer=="entrance" else 0.25
			var to = 0.73 if transfer=="entrance" else 0.75
			light.light_energy = sin(clampf((progress-from)/(to-from),0,1)*PI)*1.4*quality_scale
		else:
			if contact_seconds>0.0:
				light.light_energy = maxf(0,sin(clampf((elapsed/contact_seconds-0.48)/0.20,0,1)*PI))*1.5*quality_scale
			else: light.light_energy = maxf(0,sin(clampf((elapsed-0.45)/0.85,0,1)*PI))*1.6*quality_scale
	for p in pieces:
		var t = (elapsed-p.delay)/p.life
		p.node.visible = t>=0 and t<1
		if t<0 or t>=1: continue
		p.node.position = p.start.lerp(p.end,t)+Vector3(0,sin(t*PI)*p.arc,0)
		p.node.scale = Vector3.ONE*p.size*lerpf(0.75,p.growth,t)
		p.node.rotation.z += delta*p.spin
		var c = p.color
		c.a *= smoothstep(0,0.12,t)*(1-smoothstep(0.7,1,t))
		if p.node.material_override is ShaderMaterial:
			p.node.material_override.set_shader_parameter("tint",c)
			p.node.material_override.set_shader_parameter("progress",t)
		else: p.node.material_override.albedo_color = c
