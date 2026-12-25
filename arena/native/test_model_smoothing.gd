extends SceneTree
const Smooth = preload("res://model_smoothing.gd")
var failures = 0
var checked = 0
var refined_models = 0
var largest_ratio = 0.0

func check(condition: bool, message: String):
	if not condition:
		failures+=1
		push_error(message)

func _initialize():
	create_timer(120).timeout.connect(func(): quit(1))
	call_deferred("run")

func validate(node: Node):
	if node is MeshInstance3D and node.has_meta("arena_mesh_variants"):
		var variants = node.get_meta("arena_mesh_variants")
		var source: Mesh = variants[0]
		var result: Mesh = node.mesh
		check(source.get_surface_count()==result.get_surface_count(),"Material surfaces must be retained")
		for s in range(source.get_surface_count()):
			var before = source.surface_get_arrays(s)
			var after = result.surface_get_arrays(s)
			var count = before[Mesh.ARRAY_VERTEX].size()
			var expanded = after[Mesh.ARRAY_VERTEX].size()
			check(expanded>=count,"Original vertices must remain present")
			check(before[Mesh.ARRAY_VERTEX]==after[Mesh.ARRAY_VERTEX].slice(0,count),"Original vertex positions must remain exact")
			check(before[Mesh.ARRAY_TEX_UV]==after[Mesh.ARRAY_TEX_UV].slice(0,count),"Original texture coordinates must remain exact")
			check(after[Mesh.ARRAY_NORMAL].size()==expanded,"Every vertex needs a normal")
			check(source.surface_get_material(s)==result.surface_get_material(s),"Source materials must remain attached")
			var stride = int(before[Mesh.ARRAY_BONES].size()/count)
			check(after[Mesh.ARRAY_BONES].size()==expanded*stride and after[Mesh.ARRAY_WEIGHTS].size()==expanded*stride,"Skin array lengths must remain consistent")
			check(before[Mesh.ARRAY_BONES]==after[Mesh.ARRAY_BONES].slice(0,count*stride),"Original bone indices must remain exact")
			check(before[Mesh.ARRAY_WEIGHTS]==after[Mesh.ARRAY_WEIGHTS].slice(0,count*stride),"Original bone weights must remain exact")
			var skins = {}
			for i in range(count): skins[Smooth.skin_key(before,i,stride)]=true
			var box = AABB(before[Mesh.ARRAY_VERTEX][0],Vector3.ZERO)
			for p in before[Mesh.ARRAY_VERTEX]: box=box.expand(p)
			box=box.grow(maxf(0.0001,box.size.length()*0.00001))
			for i in range(expanded):
				check(after[Mesh.ARRAY_VERTEX][i].is_finite() and box.has_point(after[Mesh.ARRAY_VERTEX][i]),"Refinement must preserve source bounds")
				check(after[Mesh.ARRAY_NORMAL][i].is_finite() and absf(after[Mesh.ARRAY_NORMAL][i].length()-1.0)<0.01,"Refined normals must remain finite/unit length")
				if i>=count: check(skins.has(Smooth.skin_key(after,i,stride)),"Refinement must not invent blended skin joints")
			for i in after[Mesh.ARRAY_INDEX]: check(i>=0 and i<expanded,"All triangle indices must be valid")
			var ratio = float(after[Mesh.ARRAY_INDEX].size())/maxi(1,before[Mesh.ARRAY_INDEX].size())
			largest_ratio=maxf(largest_ratio,ratio)
			check(ratio<=16.0,"Two refinement passes must remain bounded")
			checked+=1
	for child in node.get_children(): validate(child)

func run():
	check(Smooth.level_for("performance","Charizard")==0,"Performance retains original geometry")
	check(Smooth.level_for("balanced","Charizard")==1 and Smooth.level_for("cinematic","Charizard")==2,"Rounded geometry follows the graphics budget")
	for pokemon in Smooth.FACETED_SPECIES: check(Smooth.level_for("cinematic",pokemon)==0,"Rock and polygon designs keep their intended facets")
	var arrays = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX]=PackedVector3Array([Vector3.ZERO,Vector3.RIGHT,Vector3.UP])
	arrays[Mesh.ARRAY_NORMAL]=PackedVector3Array([Vector3.BACK,Vector3.BACK,Vector3.BACK])
	arrays[Mesh.ARRAY_INDEX]=PackedInt32Array([0,1,2])
	var open = Smooth.refine_surface(arrays)
	check(open[Mesh.ARRAY_VERTEX]==arrays[Mesh.ARRAY_VERTEX] and open[Mesh.ARRAY_INDEX]==arrays[Mesh.ARRAY_INDEX],"Open sheets/borders must stay intact")
	var stage = preload("res://stadium.gd").new()
	stage.asset_root=OS.get_environment("ARENA_ASSETS")
	root.add_child(stage)
	stage.set_quality("cinematic")
	var synthetic = AnimationPlayer.new()
	var library = AnimationLibrary.new()
	var clip = Animation.new()
	var track = clip.add_track(Animation.TYPE_SCALE_3D)
	clip.track_insert_key(track,0.0,Vector3.ZERO)
	clip.track_insert_key(track,0.5,Vector3(1,-1,2))
	library.add_animation("hidden_helper",clip)
	synthetic.add_animation_library("",library)
	stage.prepare_model_animations(synthetic)
	check(clip.track_get_key_value(track,0).is_equal_approx(Vector3.ONE*0.00001),"Hidden helper keys must remain tiny but invertible")
	check(clip.track_get_key_value(track,1)==Vector3(1,-1,2) and clip.track_get_key_time(track,1)==0.5,"Visible animation scales and timing must remain exact")
	synthetic.free()
	var entries = JSON.parse_string(FileAccess.get_file_as_string("res://species.json"))
	for pokemon in entries:
		var model = stage.model_for(pokemon)
		validate(model)
		for skeleton in model.find_children("*","Skeleton3D",true,false):
			for bone in range(skeleton.get_bone_count()):
				check(skeleton.get_bone_rest(bone).basis.determinant()!=0.0,"Imported rest transforms must remain invertible: "+pokemon)
		if Smooth.level_for("cinematic",pokemon)>0: refined_models+=1
		var player = stage.animation(model)
		check(player!=null and player.get_animation_list().size()>0,"Imported animations must remain present: "+pokemon)
		for name in player.get_animation_list():
			var imported_clip = player.get_animation(name)
			for t in range(imported_clip.get_track_count()):
				if imported_clip.track_get_type(t)!=Animation.TYPE_SCALE_3D: continue
				for key in range(imported_clip.track_get_key_count(t)):
					var scale: Vector3 = imported_clip.track_get_key_value(t,key)
					check(scale.is_finite() and absf(scale.x)>=0.000009 and absf(scale.y)>=0.000009 and absf(scale.z)>=0.000009,"Hidden helper animation scale must be invertible: "+pokemon)
		Smooth.apply(model,0)
		for mesh in model.find_children("*","MeshInstance3D",true,false):
			check(mesh.mesh==mesh.get_meta("arena_mesh_variants")[0],"Performance must restore the original mesh resource")
		model.free()
		await process_frame
	stage.queue_free()
	await process_frame
	print("MODEL_SMOOTHING_TEST_OK failures=",failures," models=",entries.size()," refined_species=",refined_models," surfaces=",checked," max_triangle_ratio=",largest_ratio," original_vertices/uvs/skin/materials/bounds/animations=checked")
	quit(1 if failures else 0)
