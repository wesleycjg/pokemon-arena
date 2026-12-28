extends RefCounted
## Batched, original environmental storytelling: planted borders, trails and props.
static func add_parts(stage,g,palette: Dictionary,group_name: String):
	var root=Node3D.new();root.name=group_name;stage.add_child(root)
	for kind in g.surfaces:
		var tool=g.surfaces[kind];tool.index()
		var n=MeshInstance3D.new();n.name=kind;n.mesh=tool.commit();n.layers=2
		var m=ShaderMaterial.new();m.shader=preload("res://architecture.gdshader")
		m.set_shader_parameter("base_color",palette.get(kind,Color.WHITE))
		m.set_shader_parameter("grain",0.04)
		m.set_shader_parameter("finish",2 if kind=="Metal" else 1 if kind in ["Glass","WarmGlass","Reflection"] else 0)
		m.set_shader_parameter("warm",kind=="WarmGlass")
		n.material_override=m;n.visibility_range_end=100.0;root.add_child(n)
	return root

static func path(g, points: Array, width: float):
	for i in range(points.size()-1):
		var a=points[i];var b=points[i+1]
		var side=(b-a).cross(Vector3.UP).normalized()*width*0.5
		g.triangle("Trail",a-side,b-side,b+side,Vector3.UP)
		g.triangle("Trail",a-side,b+side,a+side,Vector3.UP)
		# Worn irregular grass-edge stones break up a ruler-straight trail.
		var steps=maxi(1,int(a.distance_to(b)/0.8))
		for n in range(steps):
			var at=a.lerp(b,float(n)/steps)
			for sign in [-1,1]:
				g.box("Stone",Vector3(0.22,0.09,0.33),at+side*sign,0.04,Vector3(0,n*0.7,0))

static func flower(g, at: Vector3, size: float, hue: Color):
	g.beam("Stems",at,at+Vector3.UP*size*0.70,0.025)
	var head=at+Vector3.UP*size*0.70
	var ball=SphereMesh.new();ball.radius=1;ball.height=2;ball.radial_segments=8;ball.rings=4
	for n in range(5):
		var a=float(n)/5*TAU
		var center=head+Vector3(cos(a)*size*0.16,0,sin(a)*size*0.16)
		var st=g.surface("Petals")
		var mesh=ball.get_mesh_arrays()
		for i in mesh[Mesh.ARRAY_INDEX]:
			st.set_normal(mesh[Mesh.ARRAY_NORMAL][i]);st.set_color(hue);st.set_uv(Vector2.ZERO)
			st.add_vertex(center+mesh[Mesh.ARRAY_VERTEX][i]*Vector3(size*0.14,size*0.06,size*0.14))
	g.mesh("Pollen",ball,head+Vector3.UP*0.025,Vector3(size*0.09,size*0.08,size*0.09))

static func build(stage):
	var id=str(stage.location.id)
	var g=preload("res://town_architecture.gd").new()
	var rng=RandomNumberGenerator.new();rng.seed=id.hash()+41071
	var palette={"Trail":Color("c4b088"),"Stone":Color("a9aa94"),"Timber":Color("8b7351"),"Trim":Color("efe5c9"),"Stems":Color("51713c"),"Petals":Color.WHITE,"Pollen":Color("edca55"),"Metal":Color("b2a36e")}
	if id in ["pallet","viridian","lavender"]:
		var route=[Vector3(-24,-0.80,-13),Vector3(-17,-0.80,-13.4),Vector3(-10,-0.80,-12),Vector3(0,-0.80,-12.4),Vector3(10,-0.80,-13.8),Vector3(18,-0.80,-19),Vector3(27,-0.80,-29)]
		if id=="viridian": route=[Vector3(-16,-0.80,-12),Vector3(-11,-0.80,-19),Vector3(-4,-0.80,-26),Vector3(1,-0.80,-35)]
		path(g,route,1.5 if id=="viridian" else 1.8)
		if id=="lavender":palette.Trail=Color("9f8d9a");palette.Stone=Color("8f8797")
	if id in ["pallet","viridian","cerulean","lavender","indigo"]:
		var colors=[Color("f9e4a6"),Color("f5c868"),Color("e4b2cc")] if id!="lavender" else [Color("bea4d6"),Color("d5c4df"),Color("9587bd")]
		for patch in range(12):
			var side=-1 if patch%2==0 else 1
			var center=Vector3(side*rng.randf_range(13.5,23),-0.77,rng.randf_range(-22,-10))
			if id=="cerulean":center.x=side*rng.randf_range(19,23);center.y=-0.25
			for n in range(12):
				var at=center+Vector3(rng.randf_range(-1.3,1.3),0,rng.randf_range(-0.6,0.6))
				flower(g,at,rng.randf_range(0.27,0.55),colors[patch%colors.size()])
	# A signed route post, lanterns and low planting walls make places feel inhabited.
	if id in ["pallet","viridian","lavender"]:
		var at=Vector3(-15,-0.8,-13.2)
		g.box("Timber",Vector3(0.16,1.85,0.16),at+Vector3.UP*0.92,0.04)
		g.box("Trim",Vector3(1.65,0.51,0.12),at+Vector3(0,1.65,0.07),0.08,Vector3(0,0,0.04))
		for n in range(3):g.box("Timber",Vector3(0.75-n*0.15,0.035,0.016),at+Vector3(-0.12,1.76-n*0.10,0.14),0.006)
	if id in ["cerulean","seafoam"]:
		for side in [-1,1]:
			for n in range(9):
				var at=Vector3(side*(17.5+rng.randf()*5),-0.47,-12-n*1.6)
				g.box("Stone",Vector3(0.65,0.22,0.5),at,0.10,Vector3(0,rng.randf()*TAU,0))
	if id=="indigo":
		for side in [-1,1]:
			for n in range(4):stage.pine(Vector3(side*(24+n*2.2),-0.2,-22-n*3),5+n*0.6,Color("436576"))
	if not g.surfaces.is_empty():add_parts(stage,g,palette,"WorldDetails")

static func bridge(stage):
	var g=preload("res://town_architecture.gd").new()
	for n in range(23):
		var x=-5.5+n*0.5
		var y=0.40+0.48*(1.0-pow(x/6.0,2))
		g.box("Deck",Vector3(0.47,0.16,2.1),Vector3(x,y,-17),0.035)
		for side in [-1,1]:
			var z=-17+side*1.03
			if n%2==0:g.box("Trim",Vector3(0.12,1.1,0.12),Vector3(x,y+0.52,z),0.03)
			if n<22:
				var ny=0.40+0.48*(1-pow((x+0.5)/6,2))
				for h in [0.45,1.05]:g.beam("Trim",Vector3(x,y+h,z),Vector3(x+0.5,ny+h,z),0.11)
	for side in [-1,1]:g.box("Stone",Vector3(1.7,0.90,3.1),Vector3(side*6,-0.30,-17),0.18)
	add_parts(stage,g,{"Deck":Color("a38c60"),"Trim":Color("ecd098"),"Stone":Color("a9b3a0")},"CapeBridge")

static func tower(stage):
	var g=preload("res://town_architecture.gd").new()
	g.frame=Transform3D(Basis.IDENTITY,Vector3(4,-0.62,-25))
	g.box("Stone",Vector3(7.4,0.7,5.5),Vector3(0,0.2,0),0.16)
	for level in range(3):
		var w=3.25-level*0.45;var d=2.1-level*0.27;var y=0.55+level*2.75
		g.box("Plaster",Vector3(w*2,2.4,d*2),Vector3(0,y+1.2,0),0.10)
		for x in [-w+0.08,w-0.08]:
			for z in [-d+0.05,d-0.05]:g.box("Timber",Vector3(0.18,2.4,0.18),Vector3(x,y+1.2,z),0.025)
		for x in [-1.65,0,1.65]:
			if level==0 and x==0:continue
			# Window helper expects a world frame, so carry the tower origin explicitly.
			g.window(Vector3(4+x,y+0.65,-25+d+0.05),0,true,false)
		g.hip_roof=true
		g.roof(Vector3.ZERO,w+0.46,d+0.45,y+2.35,0.72)
		g.hip_roof=false
	# Recessed memorial doors and a broad grounded staircase.
	g.box("Recess",Vector3(1.6,2.15,0.12),Vector3(0,1.55,2.16),0.12)
	for side in [-1,1]:g.box("Timber",Vector3(0.68,1.9,0.15),Vector3(side*0.36,1.5,2.23),0.07)
	for n in range(4):g.box("Stone",Vector3(2.7+n*0.4,0.70-n*0.16,0.56),Vector3(0,0.1-n*0.08,2.4+n*0.5),0.08)
	var spire=CylinderMesh.new();spire.bottom_radius=0.18;spire.top_radius=0.04;spire.height=0.85;spire.radial_segments=12
	g.mesh("Metal",spire,Vector3(0,9.55,0))
	add_parts(stage,g,{"Plaster":Color("cec3d3"),"Trim":Color("e9dcd4"),"Timber":Color("6b566c"),"Stone":Color("9b94a2"),"Recess":Color("3d3649"),"WarmGlass":Color("e7b777"),"Glass":Color("8f99ae"),"Reflection":Color("c9c1c4"),"Tiles":Color("716080"),"TileEdges":Color("51475e"),"Metal":Color("c6ae6c")},"MemorialTower")

static func waterfall(stage,at: Vector3):
	var sheet=SurfaceTool.new();sheet.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rings=18;var columns=10
	for row in range(rings):
		for col in range(columns):
			for offset in [Vector2i(0,0),Vector2i(1,0),Vector2i(1,1),Vector2i(0,0),Vector2i(1,1),Vector2i(0,1)]:
				var u=float(col+offset.x)/columns;var v=float(row+offset.y)/rings
				var width=2.5+0.65*v
				var point=Vector3((u-0.5)*width,6.8*(1-v),sin(v*PI/2)*0.55+sin(u*PI*6)*0.035)
				sheet.set_normal(Vector3.BACK);sheet.set_uv(Vector2(u,v));sheet.add_vertex(point)
	sheet.index()
	for pool in [false,true]:
		var n=MeshInstance3D.new();n.layers=2
		if pool:
			var plane=PlaneMesh.new();plane.size=Vector2(5.0,3.7);n.mesh=plane;n.position=at+Vector3(0,0.06,0.8)
		else:n.mesh=sheet.commit();n.position=at
		var m=ShaderMaterial.new();m.shader=preload("res://waterfall.gdshader")
		m.set_shader_parameter("pool",pool)
		m.set_shader_parameter("grain_map",preload("res://surface_library.gd").grain())
		n.material_override=m
		n.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		stage.add_child(n);stage.wind_materials.append(m)
