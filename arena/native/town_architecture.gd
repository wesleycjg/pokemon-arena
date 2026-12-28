extends RefCounted
## Original, batched town architecture. Built once per palette, with no external assets.
## Local +Z is the front. Geometry stays outside the court and never animates per part.
static var cache = {}
var surfaces = {}
var palette = {}
var frame = Transform3D.IDENTITY
var hip_roof = false
var roof_depth = 1.0

static func build(stage, at: Vector3, size: float, color: Color, lab: bool, yaw: float, style="cottage"):
	var key = color.to_html()+str(lab)+str(stage.location.id)+style
	if not cache.has(key):
		var builder = new()
		cache[key] = builder.make(color,lab,str(stage.location.id),style)
	var root = Node3D.new()
	root.name = "TownLab" if lab else "TownCottage"
	root.set_meta("architecture_style",style)
	root.position = at
	root.rotation.y = yaw
	root.scale = Vector3.ONE*size
	stage.add_child(root,true)
	for part in cache[key]:
		var node = MeshInstance3D.new()
		node.name = part.name
		node.mesh = part.mesh
		node.material_override = part.material
		node.layers = 2
		node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		node.visibility_range_end = 125.0
		root.add_child(node)
	return root

func surface(kind: String) -> SurfaceTool:
	if not surfaces.has(kind):
		var tool = SurfaceTool.new()
		tool.begin(Mesh.PRIMITIVE_TRIANGLES)
		surfaces[kind] = tool
	return surfaces[kind]

func triangle(kind: String, a: Vector3, b: Vector3, c: Vector3, normal: Vector3, tint=Color.WHITE):
	var points = [a,b,c] if (b-a).cross(c-a).dot(normal)<0 else [a,c,b]
	var tool = surface(kind)
	for point in points:
		tool.set_normal((frame.basis*normal).normalized())
		tool.set_color(tint)
		tool.set_uv(Vector2(point.x+point.z,point.y))
		tool.add_vertex(frame*point)

func quad(kind: String, a: Vector3, b: Vector3, c: Vector3, d: Vector3, tint=Color.WHITE):
	var n = (d-a).cross(b-a).normalized()
	triangle(kind,a,b,c,n,tint)
	triangle(kind,a,c,d,n,tint)

func box(kind: String, size: Vector3, at: Vector3, bevel=0.035, rotation=Vector3.ZERO, tint=Color.WHITE):
	# Rounded chamfers give every wall, sill and beam a lit edge instead of a hard cube.
	var h = size*0.5
	var radius = minf(bevel,minf(h.x,minf(h.y,h.z))*0.7)
	var rounded = radius>=0.02
	if not rounded: radius=0.0
	var inner = h-Vector3.ONE*radius
	var rotation_basis = Basis.from_euler(rotation)
	var tool = surface(kind)
	for axis in range(3):
		var u = (axis+1)%3
		var v = (axis+2)%3
		var us = [-h[u],-inner[u],inner[u],h[u]] if rounded else [-h[u],h[u]]
		var vs = [-h[v],-inner[v],inner[v],h[v]] if rounded else [-h[v],h[v]]
		for side in [-1,1]:
			for i in range(us.size()-1):
				for j in range(vs.size()-1):
					var indices = [Vector2i(i,j),Vector2i(i+1,j),Vector2i(i+1,j+1),Vector2i(i,j+1)]
					var positions = []
					var normals = []
					for index in indices:
						var point = Vector3.ZERO
						point[axis]=h[axis]*side
						point[u]=us[index.x]
						point[v]=vs[index.y]
						var center = point.clamp(-inner,inner)
						var normal = (point-center).normalized()
						if not rounded: normal[axis]=side
						positions.append(at+rotation_basis*(center+normal*radius))
						normals.append(rotation_basis*normal)
					var order = [0,2,1,0,3,2] if side>0 else [0,1,2,0,2,3]
					for k in order:
						tool.set_normal((frame.basis*normals[k]).normalized())
						tool.set_color(tint)
						tool.set_uv(Vector2(positions[k][u],positions[k][v]))
						tool.add_vertex(frame*positions[k])

func mesh(kind: String, source: Mesh, at: Vector3, scale=Vector3.ONE, rotation=Vector3.ZERO):
	var data = source.get_mesh_arrays()
	var vertices = data[Mesh.ARRAY_VERTEX]
	var normals = data[Mesh.ARRAY_NORMAL]
	var indices = data[Mesh.ARRAY_INDEX]
	var basis = Basis.from_euler(rotation).scaled(scale)
	var tool = surface(kind)
	for index in indices:
		tool.set_normal((frame.basis*basis.inverse().transposed()*normals[index]).normalized())
		tool.set_color(Color.WHITE)
		tool.set_uv(Vector2(vertices[index].x,vertices[index].y))
		tool.add_vertex(frame*(at+basis*vertices[index]))

func beam(kind: String, a: Vector3, b: Vector3, width: float):
	var delta = b-a
	box(kind,Vector3(width,delta.length(),width),(a+b)*0.5,width*0.24,Quaternion(Vector3.UP,delta.normalized()).get_euler())

func roof(center: Vector3, half_width: float, half_depth: float, eave: float, rise: float):
	# Individual overlapping, shallow barrel tiles follow a gently flared roof profile.
	# All tiles share one mesh/material, rather than hundreds of draw calls.
	roof_depth = half_depth
	var rows = 8
	var columns = maxi(6,int(half_depth*5.5))
	var tile_width = half_depth*2.0/columns
	for side in [-1,1]:
		# Continuous dark underlay closes the tile joints: no sky leaks or bright seams.
		for segment in range(8):
			var u0=float(segment)/8
			var u1=float(segment+1)/8
			var a=roof_point(center,side,half_width,eave,rise,u0,-half_depth,0)-Vector3.UP*0.06
			var b=roof_point(center,side,half_width,eave,rise,u1,-half_depth,0)-Vector3.UP*0.06
			var c=roof_point(center,side,half_width,eave,rise,u1,half_depth,0)-Vector3.UP*0.06
			var d=roof_point(center,side,half_width,eave,rise,u0,half_depth,0)-Vector3.UP*0.06
			var normal=Vector3(side*rise,half_width,0).normalized()
			triangle("TileEdges",a,b,c,normal)
			triangle("TileEdges",a,c,d,normal)
		for row in range(rows):
			var u0 = float(row)/rows
			var u1 = minf(1.018,float(row+1)/rows+0.018)
			for column in range(columns):
				var z0 = -half_depth+column*tile_width+0.012
				var tint = Color.WHITE.darkened(fmod(float(row*17+column*11),9.0)*0.009)
				for segment in range(4):
					var v0 = float(segment)/4
					var v1 = float(segment+1)/4
					var a = roof_point(center,side,half_width,eave,rise,u0,z0+v0*(tile_width-0.024),v0)
					var b = roof_point(center,side,half_width,eave,rise,u1,z0+v0*(tile_width-0.024),v0)
					var c = roof_point(center,side,half_width,eave,rise,u1,z0+v1*(tile_width-0.024),v1)
					var d = roof_point(center,side,half_width,eave,rise,u0,z0+v1*(tile_width-0.024),v1)
					var normal = Vector3(side*rise,half_width,0).normalized()
					triangle("Tiles",a,b,c,normal,tint)
					triangle("Tiles",a,c,d,normal,tint)
					triangle("TileEdges",b,b-Vector3.UP*0.055,c-Vector3.UP*0.055,Vector3(side,0,0),tint)
					triangle("TileEdges",b,c-Vector3.UP*0.055,c,Vector3(side,0,0),tint)
		# Wide eaves, visible soffits and gently flared bargeboards.
		box("Timber",Vector3(0.13,0.18,half_depth*2+0.13),center+Vector3(side*half_width,eave-0.045,0),0.04)
		for z in [-half_depth,half_depth]:
			for n in range(5):
				var a = roof_point(center,side,half_width,eave,rise,float(n)/5,z,0)-Vector3.UP*0.06
				var b = roof_point(center,side,half_width,eave,rise,float(n+1)/5,z,0)-Vector3.UP*0.06
				beam("Trim",a,b,0.15)
	# Follow the exact flared roof profile into the gable, with a small overlap.
	# A straight triangle stops short of the curved underside and leaves a sky gap.
	for z in [] if hip_roof else [-half_depth+0.18,half_depth-0.18]:
		for side in [-1,1]:
			for n in range(12):
				var a=roof_point(center,side,half_width,eave,rise,float(n)/12,z,0)-Vector3.UP*0.025
				var b=roof_point(center,side,half_width,eave,rise,float(n+1)/12,z,0)-Vector3.UP*0.025
				var low_a=Vector3(a.x,center.y+eave-0.18,a.z)
				var low_b=Vector3(b.x,center.y+eave-0.18,b.z)
				triangle("Plaster",low_a,a,b,Vector3(0,0,signf(z)))
				triangle("Plaster",low_a,b,low_b,Vector3(0,0,signf(z)))
		box("Trim",Vector3(half_width*2-0.12,0.12,0.12),center+Vector3(0,eave-0.09,z+signf(z)*0.02),0.035)
	var ridge = CylinderMesh.new()
	ridge.top_radius=0.14
	ridge.bottom_radius=0.14
	ridge.height=half_depth*(0.7 if hip_roof else 2.0)+0.18
	ridge.radial_segments=20
	mesh("TileEdges",ridge,center+Vector3(0,eave+rise+0.025,0),Vector3.ONE,Vector3(PI/2,0,0))

func roof_point(center: Vector3, side: int, width: float, eave: float, rise: float, u: float, z: float, v: float) -> Vector3:
	var profile = minf(1-u,1-maxf(0,absf(z)-roof_depth*0.35)/(roof_depth*0.65)) if hip_roof else 1-u
	return center+Vector3(side*width*u,eave+rise*profile+0.18*u*u*u+0.036*sin(v*PI),z)

func window(at: Vector3, yaw: float, warm=false, shutters=true):
	var saved = frame
	frame = Transform3D(Basis(Vector3.UP,yaw),at)
	box("Recess",Vector3(1.17,1.30,0.09),Vector3.ZERO,0.07)
	box("WarmGlass" if warm else "Glass",Vector3(0.90,1.04,0.05),Vector3(0,0,0.065),0.06)
	for x in [-0.51,0.51]: box("Trim",Vector3(0.095,1.22,0.17),Vector3(x,0,0.11),0.025)
	for y in [-0.58,0.58]: box("Trim",Vector3(1.12,0.095,0.17),Vector3(0,y,0.11),0.025)
	box("Trim",Vector3(0.055,1.10,0.13),Vector3(0,0,0.13),0.015)
	box("Trim",Vector3(1.0,0.055,0.13),Vector3(0,0.12,0.13),0.015)
	box("Trim",Vector3(1.31,0.12,0.40),Vector3(0,-0.67,0.16),0.04)
	if shutters:
		for side in [-1,1]:
			box("Paint",Vector3(0.32,1.22,0.095),Vector3(side*0.76,0,0.09),0.04,Vector3(0,side*0.20,0))
			for slat in range(6): box("Paint",Vector3(0.28,0.065,0.11),Vector3(side*0.76,-0.45+slat*0.18,0.16),0.02,Vector3(0.16,side*0.20,0),Color.WHITE.lightened(0.03))
	# A narrow sky highlight leaves the glass readable without glowing blue squares.
	box("Reflection",Vector3(0.18,0.77,0.012),Vector3(-0.24,0.09,0.10),0.01,Vector3(0,0,-0.14))
	frame=saved

func shrub(at: Vector3, size: float):
	var sphere=SphereMesh.new()
	sphere.radius=1.0
	sphere.height=2.0
	sphere.radial_segments=8 if size<0.5 else 12
	sphere.rings=4 if size<0.5 else 6
	for n in range(3 if size<0.5 else 5):
		mesh("Leaves",sphere,at+Vector3(sin(n*2.1)*0.31,0.24+sin(n)*0.11,cos(n*2.1)*0.24)*size,Vector3(0.38,0.35,0.36)*size)

func make(color: Color, lab: bool, venue: String, style="cottage") -> Array:
	hip_roof = style=="coastal"
	palette={"Plaster":Color("f5e7cf"),"Trim":Color("fff2d7"),"Timber":Color("776452"),"Stone":Color("a6a795"),"Tiles":color,"TileEdges":color.darkened(0.17),"Paint":color.darkened(0.24),"Recess":Color("374c50"),"Glass":Color("73a4af"),"WarmGlass":Color("edc989"),"Reflection":Color("c0dcdb"),"Leaves":Color("518353"),"Metal":Color("bd9e58")}
	if venue=="lavender": palette.Plaster=Color("e7dce4");palette.Leaves=Color("667a76")
	if venue=="cinnabar": palette.Plaster=Color("eadcc8");palette.Stone=Color("766e65")
	if style=="timber": palette.Plaster=Color("f1d7c5");palette.Timber=Color("59484a")
	if style=="coastal": palette.Plaster=Color("d6e8dc");palette.Trim=Color("fff4cf")
	var w = 3.0 if style=="coastal" else (2.8 if lab else 2.45)
	var d = 2.0
	var h = 4.45 if style=="timber" else (3.05 if lab else 2.7)
	box("Stone",Vector3(w*2+0.25,0.55,d*2+0.25),Vector3(0,-0.02,0),0.10)
	box("Plaster",Vector3(w*2,h,d*2),Vector3(0,h*0.5+0.18,0),0.10)
	box("Timber",Vector3(w*2+0.10,0.16,d*2+0.10),Vector3(0,0.32,0),0.035)
	box("Timber",Vector3(w*2+0.12,0.16,d*2+0.12),Vector3(0,h+0.12,0),0.035)
	# Fine stone courses belong on the plinth, not huge blocks across the plaster.
	for n in range(9): box("Stone",Vector3(w*2/9-0.035,0.23,0.16),Vector3(-w+(n+0.5)*w*2/9,0.02,d+0.12),0.04,Vector3.ZERO,Color.WHITE.darkened((n%3)*0.06))
	for x in [-w+0.07,w-0.07]:
		for z in [-d+0.06,d-0.06]: box("Trim",Vector3(0.18,h+0.10,0.18),Vector3(x,h*0.5+0.19,z),0.045)
	roof(Vector3.ZERO,w+0.42,d+0.42,h+0.19,1.9 if style=="timber" else 1.55 if lab else 1.43)
	hip_roof = false
	# Recessed door with inset panels, brass knob and a covered entrance.
	box("Recess",Vector3(1.25,2.15,0.10),Vector3(0,1.25,d+0.035),0.08)
	box("Paint",Vector3(1.04,1.98,0.12),Vector3(0,1.24,d+0.11),0.065)
	for y in [0.76,1.52]: box("Timber",Vector3(0.73,0.53,0.035),Vector3(0,y,d+0.19),0.055)
	box("Glass",Vector3(0.64,0.45,0.035),Vector3(0,1.53,d+0.22),0.05)
	for x in [-0.63,0.63]: box("Trim",Vector3(0.13,2.23,0.22),Vector3(x,1.25,d+0.12),0.035)
	box("Trim",Vector3(1.4,0.14,0.24),Vector3(0,2.36,d+0.12),0.04)
	var knob=SphereMesh.new()
	knob.radius=0.055;knob.height=0.11;knob.radial_segments=12;knob.rings=6
	mesh("Metal",knob,Vector3(0.36,1.20,d+0.25))
	for n in range(4):
		var top=0.36-n*0.21
		box("Stone",Vector3(1.65+n*0.20,top+0.64,0.44),Vector3(0,(top-0.64)*0.5,d+0.35+n*0.37),0.06)
	roof(Vector3(0,0,d+0.65),2.85 if style=="coastal" else 1.1,0.95,2.32,0.35 if style=="coastal" else 0.55)
	for x in ([-2.6,-0.91,0.91,2.6] if style=="coastal" else [-0.91,0.91]):
		box("Timber",Vector3(0.11,2.19,0.11),Vector3(x,1.23,d+1.25),0.035)
		beam("Trim",Vector3(x,1.90,d+1.25),Vector3(x*0.62,2.3,d+1.25),0.09)
	for x in [-1.53,1.53]:
		window(Vector3(x,1.66,d+0.03),0,venue=="lavender")
		box("Timber",Vector3(1.22,0.24,0.40),Vector3(x,0.89,d+0.24),0.055)
		for n in range(3): shrub(Vector3(x+(n-1)*0.35,1.05,d+0.26),0.33)
	for side in [-1,1]: window(Vector3(side*(w+0.02),1.65,0.13),side*PI/2,venue=="lavender",false)
	if style not in ["coastal","garden"]:
		# Round attic window and its deep contrasting surround.
		var ring=TorusMesh.new()
		ring.inner_radius=0.25;ring.outer_radius=0.36;ring.rings=24;ring.ring_segments=8
		mesh("Trim",ring,Vector3(0,h+0.72,d+0.32),Vector3.ONE,Vector3(PI/2,0,0))
		var pane=CylinderMesh.new()
		pane.top_radius=0.27;pane.bottom_radius=0.27;pane.height=0.06;pane.radial_segments=24
		mesh("Glass",pane,Vector3(0,h+0.72,d+0.30),Vector3.ONE,Vector3(PI/2,0,0))
		box("Trim",Vector3(0.055,0.52,0.08),Vector3(0,h+0.72,d+0.36),0.014)
		box("Trim",Vector3(0.52,0.055,0.08),Vector3(0,h+0.72,d+0.36),0.014)
	box("Stone",Vector3(0.61,1.15,0.64),Vector3(-w*0.62,h+1.20,-0.85),0.065)
	box("Trim",Vector3(0.80,0.17,0.82),Vector3(-w*0.62,h+1.83,-0.85),0.05)
	box("Recess",Vector3(0.48,0.025,0.50),Vector3(-w*0.62,h+1.93,-0.85),0.025)
	if lab:
		# An attached research wing creates a different footprint and silhouette.
		box("Stone",Vector3(1.65,0.42,2.9),Vector3(w+0.75,-0.05,-0.45),0.10)
		box("Plaster",Vector3(1.55,2.05,2.8),Vector3(w+0.75,1.12,-0.45),0.10)
		roof(Vector3(w+0.75,0,-0.45),1.02,1.63,2.10,0.65)
		window(Vector3(w+0.75,1.28,1.01),0,false,false)
		box("Paint",Vector3(1.70,0.37,0.10),Vector3(0,2.76,d+0.13),0.07)
		for x in [-0.48,0,0.48]: box("Trim",Vector3(0.26,0.075,0.035),Vector3(x,2.76,d+0.20),0.02)
	if style=="timber":
		for level in [2.75,4.42]: box("Timber",Vector3(w*2+0.15,0.17,d*2+0.15),Vector3(0,level,0),0.03)
		for x in [-1.5,1.5]: window(Vector3(x,3.53,d+0.05),0,true,false)
		for x in [-w+0.12,0,w-0.12]: box("Timber",Vector3(0.16,h,0.16),Vector3(x,h*0.5+0.2,d+0.08),0.025)
		for side in [-1,1]:
			beam("Timber",Vector3(side*0.15,2.84,d+0.10),Vector3(side*0.85,4.35,d+0.10),0.10)
			window(Vector3(side*(w+0.04),3.52,0.13),side*PI/2,true,false)
	if style=="garden":
		# Off-centre gabled dormer and a glazed sunroom change the silhouette.
		box("Plaster",Vector3(1.38,0.97,1.4),Vector3(-0.85,3.43,1.8),0.08)
		roof(Vector3(-0.85,0,1.8),0.88,0.92,3.85,0.58)
		window(Vector3(-0.85,3.45,2.54),0,false,false)
		box("Stone",Vector3(1.7,0.35,2.7),Vector3(w+0.75,0.0,0.1),0.08)
		box("Timber",Vector3(1.6,2.0,2.6),Vector3(w+0.75,1.1,0.1),0.06)
		roof(Vector3(w+0.75,0,0.1),0.98,1.5,2.1,0.48)
		window(Vector3(w+0.75,1.3,1.43),0,false,false)
		window(Vector3(w+1.57,1.3,0.1),PI/2,false,false)
	if style=="research":
		var dome=SphereMesh.new()
		dome.radius=0.95;dome.height=1.9;dome.radial_segments=32;dome.rings=16
		mesh("Glass",dome,Vector3(0.65,h+1.5,-0.55),Vector3(1,0.9,1))
		var rim=CylinderMesh.new()
		rim.top_radius=1.0;rim.bottom_radius=1.0;rim.height=0.18;rim.radial_segments=32
		mesh("Trim",rim,Vector3(0.65,h+1.4,-0.55))
	# A path, planted edge and low garden wall anchor the house to the landscape.
	for n in range(3): box("Stone",Vector3(1.45,0.11,0.46),Vector3(sin(n*0.9)*0.08,-0.54,d+1.8+n*0.54),0.10,Vector3(0,(n-1)*0.06,0))
	for side in [-1,1]:
		shrub(Vector3(side*(w+0.38),-0.15,d-0.13),1.25)
		box("Stone",Vector3(1.65,0.42,0.42),Vector3(side*(w-0.30),-0.21,d+1.43),0.12)
	var result = []
	for kind in surfaces:
		var tool=surfaces[kind]
		tool.index()
		var material=ShaderMaterial.new()
		material.shader=preload("res://architecture.gdshader")
		material.set_shader_parameter("base_color",palette[kind])
		material.set_shader_parameter("finish",1 if kind in ["Glass","WarmGlass","Reflection"] else 2 if kind=="Metal" else 0)
		material.set_shader_parameter("grain",0.025 if kind=="Plaster" else 0.065)
		material.set_shader_parameter("warm",kind=="WarmGlass")
		result.append({"name":kind,"mesh":tool.commit(),"material":material})
	return result
