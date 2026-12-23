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

func clear():
	for child in get_children(): child.queue_free()
	pieces.clear()
	light = null
	ball = null
	ball_lid = null
	elapsed = 0.0

func material(color: Color, sprite = ""):
	var m = StandardMaterial3D.new()
	m.albedo_color = color
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	if not sprite.is_empty():
		if not textures.has(sprite): textures[sprite] = load("res://assets/"+sprite+".png")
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
	add_child(n)
	pieces.append({"node":n,"start":origin,"end":destination,"delay":delay,"life":life,"size":size,"arc":arc,"spin":spin,"growth":growth,"color":color})
	return n

func sprite(color, origin, destination, delay, life, size, texture_name="spark_01", arc=0.0, growth=1.0):
	var q = QuadMesh.new()
	q.size = Vector2.ONE
	return piece(q,color,origin,destination,delay,life,size,texture_name,arc,0,growth)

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
	for i in range(count):
		var offset = Vector3(rng.randf_range(-1,1),rng.randf_range(0.2,1.8),rng.randf_range(-1,1))*radius
		sprite(color,at,at+offset,delay+rng.randf_range(0,0.12),0.7,rng.randf_range(0.2,0.5),texture_name,0.2)

func burst(at: Vector3, color: Color, reduced=false):
	clear()
	ring(color,Vector3(at.x,0.16,at.z),Vector3(at.x,0.16,at.z),0,0.9,0.4,false,4)
	scatter(color,at,8 if reduced else 26,0,"star_04",1.5)

func send_out(at: Vector3, reduced=false):
	clear()
	if reduced:
		burst(at+Vector3.UP,Color("bdeaff"),true)
		return
	ball = Node3D.new()
	add_child(ball)
	ball_start = Vector3(-8 if at.x<0 else 8,1.2,6)
	ball_end = at+Vector3(0,0.8,0)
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
	scatter(Color("c9f4ff"),ball_end,34,0.82,"star_04",2)
	ring(Color("c9f4ff"),Vector3(at.x,0.18,at.z),Vector3(at.x,0.18,at.z),0.8,0.7,0.3,false,7)

func shell_material(color: Color):
	var m = StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = 0.22
	m.metallic = 0.15
	return m

func begin(_move: String, origin: Vector3, target: Vector3, profile: Dictionary, reduced: bool):
	clear()
	rng.seed = int(profile.get("seed",7))
	var family = str(profile.get("family","impact"))
	var variant = str(profile.get("variant","default"))
	var color = Color(str(profile.get("color","ffe2a6")))
	var count = int(profile.get("count",8))
	var size = float(profile.get("scale",0.8))
	var tempo = float(profile.get("tempo",1))
	if reduced:
		ring(color,target,target,0,0.55,0.4,false,2)
		return
	light = OmniLight3D.new()
	light.position = target+Vector3.UP
	light.light_color = color
	light.omni_range = 6
	add_child(light)
	match family:
		"firestream", "waterbeam":
			for i in range(count):
				var spread = Vector3(0,rng.randf_range(-0.45,0.45),rng.randf_range(-0.55,0.55))*size
				sprite(color,origin,target+spread,0.2+float(i)/count*0.85,0.5/tempo,size*1.5,"flame_01" if family=="firestream" else "trace_01",0,1.7)
			scatter(color,target,26,0.8,"fire_01" if family=="firestream" else "spark_01")
		"fireburst":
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
					sprite(color,at,at+Vector3.UP,0.25+float(i)/count,0.7,size,"flame_01")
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
			for i in range(32):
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
			for i in range(26):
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
			for i in range(50):
				var end = origin+Vector3(rng.randf_range(-4,4),rng.randf_range(0,4),rng.randf_range(-3,3))
				sprite(color,origin,end,0.3,0.9,1,"fire_01",0,2)
			ring(color,Vector3(origin.x,0.2,0),Vector3(origin.x,0.2,0),0.3,0.9,0.3,false,10)
		_:
			for i in range(mini(count,5)):
				var at = target+Vector3(0,rng.randf_range(-0.5,0.5),rng.randf_range(-0.5,0.5))
				sprite(color,at,at,0.4+i*0.14,0.35,1.1,"star_04",0,1.8)
				ring(color,at,at,0.4+i*0.14,0.4,0.2,true,4)

func _process(delta):
	elapsed += delta
	if is_instance_valid(ball):
		var t = clampf(elapsed/0.8,0,1)
		ball.position = ball_start.lerp(ball_end,t)+Vector3(0,sin(t*PI)*2.7,0)
		ball.rotation.z = t*TAU*2
		ball_lid.rotation.x = -smoothstep(0.8,1.0,elapsed)*1.7
		ball.visible = elapsed<1.08
	if is_instance_valid(light): light.light_energy = maxf(0,sin(clampf((elapsed-0.35)/1.4,0,1)*PI))*2
	for p in pieces:
		var t = (elapsed-p.delay)/p.life
		p.node.visible = t>=0 and t<1
		if t<0 or t>=1: continue
		p.node.position = p.start.lerp(p.end,t)+Vector3(0,sin(t*PI)*p.arc,0)
		p.node.scale = Vector3.ONE*p.size*lerpf(0.75,p.growth,t)
		p.node.rotation.z += delta*p.spin
		var c = p.color
		c.a *= smoothstep(0,0.12,t)*(1-smoothstep(0.7,1,t))
		p.node.material_override.albedo_color = c
