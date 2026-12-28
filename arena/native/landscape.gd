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
	# Eroded radial ridges and an inset crater, rather than a perfect cone.
	var surface=SurfaceTool.new();surface.begin(Mesh.PRIMITIVE_TRIANGLES);surface.set_smooth_group(0)
	var rings=[Vector2(17.5,-0.55),Vector2(14.0,0.4),Vector2(10.5,3.0),Vector2(7.1,6.6),Vector2(4.7,9.9),Vector2(3.2,12.4),Vector2(2.3,11.5),Vector2(1.9,10.9)]
	var count=80
	var points=[]
	for level in range(rings.size()):
		for n in range(count):
			var a=float(n)/count*TAU
			var erosion=sin(a*7+0.8)*0.055+cos(a*13)*0.03+sin(a*3)*0.05
			var r=rings[level].x*(1+erosion)
			var y=rings[level].y+(sin(a*5+1.0)*0.38+cos(a*9)*0.16)*sin(float(level)/7*PI)
			points.append(Vector3(cos(a)*r,y,sin(a)*r))
	for level in range(rings.size()-1):
		for n in range(count):
			var a=level*count+n;var b=level*count+(n+1)%count;var c=a+count;var d=b+count
			for i in [a,b,c,b,d,c]:
				surface.set_uv(Vector2(points[i].x,points[i].z)*0.07);surface.add_vertex(points[i])
	surface.index();surface.generate_normals()
	var node=stage.shape(surface.commit(),Color("655d63"),Vector3(2,-0.7,-36))
	node.name="VolcanicRidge"
	node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	stage.water(Vector3(2,10.3,-36),Vector2(3.6,3.6),Color("d9713e"),true)
	for n in range(5):
		var quad=QuadMesh.new();quad.size=Vector2(5+n*1.2,5+n*0.6)
		var smoke=MeshInstance3D.new();smoke.mesh=quad;smoke.layers=2
		smoke.position=Vector3(2+n*0.6,13.2+n*1.6,-37-n*0.5)
		var m=ShaderMaterial.new();m.shader=preload("res://volcanic_smoke.gdshader")
		m.set_shader_parameter("grain_map",preload("res://surface_library.gd").grain())
		m.set_shader_parameter("phase",n*0.21)
		smoke.material_override=m;smoke.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		stage.add_child(smoke);stage.wind_materials.append(m)
