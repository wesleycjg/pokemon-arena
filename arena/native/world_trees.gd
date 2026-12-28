extends RefCounted
## Original, cached botanical meshes: branching trunks, opaque crowns and curved leaves.
## No alpha cards or per-leaf nodes. Core foliage is retained in every quality preset.
static var geometry = {}
static var leaf_materials = {}
static var bark_material: ShaderMaterial

static func build(stage, at: Vector3, height: float, color: Color, species: String):
	var variant = stage.rng.randi_range(0,2)
	var key = species+str(variant)
	if not geometry.has(key): geometry[key] = make(species,variant)
	if not bark_material: bark_material = preload("res://surface_library.gd").stone(Color("78614d"),5)
	var palette_key = color.to_html()+species
	if not leaf_materials.has(palette_key):
		var m=ShaderMaterial.new()
		m.shader=preload("res://canopy.gdshader")
		m.set_shader_parameter("leaf_color",color)
		leaf_materials[palette_key]=m
	var root=Node3D.new()
	root.name="WorldTree"
	root.set_meta("species",species)
	root.set_meta("geometry_key",key)
	root.position=at+Vector3(0,-0.8,0)
	root.scale=Vector3.ONE*height
	root.rotation.y=stage.rng.randf()*TAU
	stage.add_child(root,true)
	for part in geometry[key]:
		var n=MeshInstance3D.new()
		n.name=part.name
		n.mesh=part.mesh
		n.layers=2
		n.material_override=bark_material if part.name=="Bark" else leaf_materials[palette_key]
		n.visibility_range_end=135.0 if part.name!="LeafTips" else 65.0
		n.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		root.add_child(n)
	stage.wind_materials.append(leaf_materials[palette_key])
	stage.detailed_materials.append(bark_material)
	return root

static func tube(g, points: Array, radii: Array, sides=10):
	for segment in range(points.size()-1):
		var direction=(points[segment+1]-points[segment]).normalized()
		var axis=Vector3.FORWARD if absf(direction.dot(Vector3.UP))>0.9 else Vector3.UP
		var u=direction.cross(axis).normalized()
		var v=direction.cross(u).normalized()
		for ring in range(sides):
			var a=float(ring)/sides*TAU
			var b=float(ring+1)/sides*TAU
			var na=u*cos(a)+v*sin(a)
			var nb=u*cos(b)+v*sin(b)
			var verts=[points[segment]+na*radii[segment],points[segment+1]+na*radii[segment+1],points[segment+1]+nb*radii[segment+1],points[segment]+nb*radii[segment]]
			var normal=(na+nb).normalized()
			g.triangle("Bark",verts[0],verts[1],verts[2],normal)
			g.triangle("Bark",verts[0],verts[2],verts[3],normal)

static func crown(g, center: Vector3, scale: Vector3, seed_value: int):
	var sphere=SphereMesh.new()
	sphere.radius=1;sphere.height=2;sphere.radial_segments=20;sphere.rings=12
	var data=sphere.get_mesh_arrays()
	var noise=FastNoiseLite.new();noise.seed=seed_value;noise.frequency=3.8
	var points=data[Mesh.ARRAY_VERTEX]
	for i in range(points.size()):
		var p=points[i]
		points[i]=center+p*scale*(1.0+noise.get_noise_3dv(p)*0.13)
	var tool=g.surface("Crown")
	for i in data[Mesh.ARRAY_INDEX]:
		var normal=(data[Mesh.ARRAY_NORMAL][i]/scale).normalized()
		tool.set_normal(normal)
		tool.set_color(Color.WHITE.darkened(0.12*(1.0-normal.y)))
		tool.set_uv(Vector2(0.5,points[i].y))
		tool.add_vertex(points[i])

static func leaf(g, center: Vector3, outward: Vector3, size: float, rng):
	var axis=Vector3.FORWARD if absf(outward.y)>0.85 else Vector3.UP
	var u=outward.cross(axis).normalized()
	var v=u.cross(outward).normalized()
	var angle=rng.randf()*TAU
	var right=u*cos(angle)+v*sin(angle)
	var up=-u*sin(angle)+v*cos(angle)
	var tint=Color.WHITE.darkened(rng.randf_range(0,0.20))
	# Rounded almond outline, a gently raised centre and smooth outward shading.
	var outline=[]
	for n in range(8):
		var a=float(n)/8*TAU
		outline.append(center+right*sin(a)*size*0.50+up*cos(a)*size)
	var mid=center+outward*size*0.18
	for n in range(8):
		g.triangle("LeafTips",mid,outline[n],outline[(n+1)%8],outward,tint)

static func make(species: String, variant: int) -> Array:
	var g=preload("res://town_architecture.gd").new()
	var rng=RandomNumberGenerator.new();rng.seed=4179+variant*371+species.hash()
	var lean=Vector3(rng.randf_range(-0.025,0.025),0,rng.randf_range(-0.02,0.02))
	tube(g,[Vector3.ZERO,Vector3(0,0.15,0)+lean*0.2,Vector3(0,0.40,0)+lean,Vector3(0,0.70,0)+lean*1.5],[0.055,0.037,0.026,0.009],12)
	for n in range(5):
		var a=float(n)/5*TAU
		var dir=Vector3(cos(a),0,sin(a))
		tube(g,[dir*0.11,dir*0.05+Vector3.UP*0.055,Vector3.UP*0.19],[0.012,0.023,0.025],8)
	var clusters=[]
	if species=="cedar":
		for level in range(6):
			var y=0.28+level*0.115
			var width=0.30*(1.0-level*0.13)
			for n in range(5):
				var a=float(n)/5*TAU+level*1.3
				var dir=Vector3(cos(a),0,sin(a))
				tube(g,[Vector3(0,y,0),dir*width*0.56+Vector3.UP*(y+0.02),dir*width+Vector3.UP*(y-0.035)],[0.012,0.007,0.002],7)
				clusters.append({"at":dir*width*0.62+Vector3.UP*(y+0.02),"scale":Vector3(width*0.72,0.073,width*0.68),"leaves":14})
		clusters.append({"at":Vector3(0,0.97,0),"scale":Vector3(0.055,0.11,0.055),"leaves":12})
	else:
		for n in range(9):
			var a=float(n)*2.399+variant*0.4
			var y=0.56+float(n%3)*0.125
			var extent=0.22 if n<6 else 0.11
			var end=Vector3(cos(a)*extent,y,sin(a)*extent)
			tube(g,[Vector3(0,0.31+n*0.024,0),end*Vector3(0.55,0.85,0.55),end],[0.017,0.01,0.003],8)
			var size=Vector3(0.20,0.18,0.19)*rng.randf_range(0.85,1.12)
			if species=="willow": size=Vector3(0.19,0.24,0.18);end.y-=0.03
			clusters.append({"at":end,"scale":size,"leaves":54})
		clusters.append({"at":Vector3(0,0.85,0),"scale":Vector3(0.22,0.19,0.20),"leaves":64})
	for i in range(clusters.size()):
		var c=clusters[i]
		crown(g,c.at,c.scale,variant*47+i)
		for n in range(c.leaves):
			var y=1.0-2.0*(float(n)+0.5)/c.leaves
			var a=float(n)*2.399+rng.randf()*0.3
			var direction=Vector3(sqrt(1-y*y)*cos(a),y,sqrt(1-y*y)*sin(a))
			var at=c.at+direction*c.scale*rng.randf_range(0.96,1.08)
			leaf(g,at,(direction/c.scale).normalized(),0.035 if species=="cedar" else rng.randf_range(0.033,0.052),rng)
	var parts=[]
	for kind in g.surfaces:
		var st=g.surfaces[kind];st.index()
		var mesh=st.commit()
		var importer=ImporterMesh.new()
		importer.add_surface(Mesh.PRIMITIVE_TRIANGLES,mesh.surface_get_arrays(0))
		importer.generate_lods(40.0,60.0,[])
		parts.append({"name":kind,"mesh":importer.get_mesh()})
	return parts
