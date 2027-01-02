extends Node3D
## A cached, native-only signature attack. All stages follow the existing cue;
## impact starts at 38%, matching the stadium's authoritative presentation beat.
const IMPACT = 0.38
const CAPACITY = 96
var source: Vector3
var destination: Vector3
var seconds = 2.5
var density = 0.75
var flame: MultiMeshInstance3D
var jet: MeshInstance3D
var ribbons: MeshInstance3D
var shock: MeshInstance3D
var light: OmniLight3D
var ribbon_material: ShaderMaterial
var shock_material: ShaderMaterial
var impact_visible = false
var progress = 0.0

func build(from: Vector3, to: Vector3, quality: float, duration: float):
	source = from; destination = to; density = quality; seconds = maxf(0.001,duration)
	name = "ExplosiveVortex"
	var mesh = QuadMesh.new(); mesh.size = Vector2.ONE
	var batch = MultiMesh.new()
	batch.transform_format = MultiMesh.TRANSFORM_3D
	batch.use_custom_data = true; batch.mesh = mesh; batch.instance_count = CAPACITY
	flame = MultiMeshInstance3D.new(); flame.name = "ChargeJetAndEmbers"; flame.multimesh = batch
	flame.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var material = ShaderMaterial.new(); material.shader = preload("res://vortex_particles.gdshader")
	preload("res://surface_library.gd").bind(material)
	material.set_shader_parameter("flame_map",load("res://assets/flame_01.png"))
	flame.material_override = material; add_child(flame)
	var cone = CylinderMesh.new(); cone.top_radius = 0.85; cone.bottom_radius = 0.14; cone.height = 1.0
	cone.radial_segments = 32; cone.rings = 8; cone.cap_top = false; cone.cap_bottom = false
	var jet_material = ShaderMaterial.new(); jet_material.shader = preload("res://vortex_jet.gdshader")
	preload("res://surface_library.gd").bind(jet_material)
	jet = MeshInstance3D.new(); jet.name = "SpirallingFlameJet"; jet.mesh = cone; jet.material_override = jet_material
	jet.quaternion = Quaternion(Vector3.UP,(to-from).normalized())
	jet.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; add_child(jet)
	# Two open helical ribbons leave the defender readable between the flames.
	var surface = SurfaceTool.new(); surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for strand in range(2):
		for i in range(80):
			for corner in [Vector2(0,0),Vector2(1,0),Vector2(0,1),Vector2(1,0),Vector2(1,1),Vector2(0,1)]:
				var t = (i+corner.y)/80.0
				var angle = t*TAU*1.5+strand*TAU/2.0
				var radius = 1.75+t*0.85
				var at = Vector3(cos(angle)*radius,t*5.0+(corner.x-0.5)*0.95,sin(angle)*radius)
				surface.set_uv(Vector2(corner.x,t*4.0+strand*0.37)); surface.add_vertex(at)
	surface.generate_normals()
	ribbon_material = ShaderMaterial.new(); ribbon_material.shader = preload("res://vortex_ribbon.gdshader")
	preload("res://surface_library.gd").bind(ribbon_material)
	ribbons = MeshInstance3D.new(); ribbons.name = "RisingFireHelix"; ribbons.mesh = surface.commit()
	ribbons.material_override = ribbon_material; ribbons.position = Vector3(to.x,0.18,to.z)
	ribbons.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; add_child(ribbons)
	var disc = PlaneMesh.new(); disc.size = Vector2(2,2)
	shock_material = ShaderMaterial.new(); shock_material.shader = preload("res://vortex_shock.gdshader")
	preload("res://surface_library.gd").bind(shock_material)
	shock = MeshInstance3D.new(); shock.name = "ImpactWave"; shock.mesh = disc; shock.material_override = shock_material
	shock.position = Vector3(to.x,0.16,to.z); shock.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; add_child(shock)
	light = OmniLight3D.new(); light.name = "LocalFireLight"; light.light_color = Color("ff913f")
	light.omni_range = 8.0; light.omni_attenuation = 1.8; light.shadow_enabled = false; add_child(light)
	advance(0.0)

func advance(elapsed: float):
	progress = clampf(elapsed/seconds,0,1)
	var p = progress
	var head = smoothstep(0.24,IMPACT,p)
	jet.visible = p>=0.24 and p<0.46
	jet.position = source.lerp(destination,head*0.5)
	jet.scale.y = maxf(0.001,source.distance_to(destination)*head)
	jet.material_override.set_shader_parameter("phase",p*4.0)
	jet.material_override.set_shader_parameter("strength",smoothstep(0.24,0.27,p)*(1.0-smoothstep(IMPACT,0.46,p))*0.85)
	var impact = smoothstep(IMPACT,IMPACT+0.055,p)*(1.0-smoothstep(0.62,0.88,p))
	impact_visible = p>=IMPACT and p<0.88
	ribbons.visible = impact_visible
	ribbons.rotation.y = (p-IMPACT)*6.0
	ribbons.scale = Vector3.ONE*lerpf(0.90,1.15,smoothstep(IMPACT,0.68,p))
	ribbon_material.set_shader_parameter("strength",impact*0.74)
	ribbon_material.set_shader_parameter("phase",p*3.5)
	var wave = clampf((p-IMPACT)/0.24,0,1)
	shock.visible = p>=IMPACT and wave<1.0
	shock.scale = Vector3.ONE*lerpf(0.3,4.2,wave)
	shock_material.set_shader_parameter("strength",sin(wave*PI)*0.62)
	shock_material.set_shader_parameter("phase",p)
	var charge = smoothstep(0.0,0.10,p)*(1.0-smoothstep(0.22,0.32,p))
	light.position = source.lerp(destination,smoothstep(0.22,IMPACT,p))+Vector3.UP*0.3
	light.light_energy = (charge*0.55+impact*1.8)*density
	var count = 48 if density<=0.5 else CAPACITY
	flame.multimesh.visible_instance_count = count
	var direction = (destination-source).normalized()
	var side = direction.cross(Vector3.UP).normalized()
	for i in range(count):
		var index = float(i)/count
		var angle = index*TAU*7.0+p*17.0
		var position = source
		var size = 0.001
		var opacity = 0.0
		var kind = 0.0
		if p<0.24:
			var radius = lerpf(1.2,0.08,smoothstep(0.0,0.24,p))
			position += (Vector3.UP*cos(angle)+side*sin(angle))*radius*(0.35+index*0.65)
			position -= direction*(1.0-index)*0.5
			size = 0.12+index*0.18; opacity = charge*0.6
		elif p<IMPACT:
			var along = maxf(0.0,head-index*0.42)
			position = source.lerp(destination,along)
			position += (Vector3.UP*cos(angle)+side*sin(angle))*(0.2+along*0.65)
			size = (0.22+along*0.35)*(0.7+fmod(i*0.618,1.0)*0.7); opacity = smoothstep(0.24,0.27,p)*(1.0-index*0.5)*0.55
		elif p<0.94:
			var age = (p-IMPACT)/0.56
			var a = index*TAU*9.0
			var radius = age*(1.4+fmod(i*0.618,1.0)*2.1)
			position = destination+Vector3(cos(a)*radius,sin(age*PI)*(0.8+index*1.7)-age*destination.y*0.6,sin(a)*radius)
			size = lerpf(0.55,0.08,age)*(0.5+index*0.6)
			opacity = smoothstep(0.0,0.04,age)*(1.0-smoothstep(0.4,1.0,age))
			kind = 1.0
			if i%3==0 and p<0.83:
				var height = fmod(index*3.0+age*0.85,1.0)
				var spiral = height*TAU*1.5+p*6.0
				position = Vector3(destination.x,0.18,destination.z)+Vector3(cos(spiral)*(1.8+height*0.85),height*4.8,sin(spiral)*(1.8+height*0.85))
				size = 0.65; opacity = impact*0.75
		flame.multimesh.set_instance_transform(i,Transform3D(Basis.IDENTITY.scaled(Vector3.ONE*size),position))
		flame.multimesh.set_instance_custom_data(i,Color(index,p,kind,opacity))
