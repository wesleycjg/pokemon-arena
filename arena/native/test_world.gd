extends SceneTree
var failures=0
func check(value: bool,message: String):
	if not value: failures+=1;push_error(message)
func _initialize():
	create_timer(70).timeout.connect(func():quit(1))
	call_deferred("run")
func run():
	var stage=preload("res://kanto_scenery.gd").new();root.add_child(stage);stage.set_process(false)
	var seen_styles={};var seen_species={};var total_triangles=0
	for id in ["pallet","viridian","cerulean","lavender","cinnabar","indigo"]:
		stage.build(id)
		for child in stage.get_children():
			if child.has_meta("architecture_style"):seen_styles[child.get_meta("architecture_style")]=true
			if child.has_meta("species"):
				seen_species[child.get_meta("species")]=true
				check(child.get_child_count()==3,"Trees use three batched meshes, never a node per leaf")
				check(child.has_node("Crown") and child.has_node("Bark") and child.has_node("LeafTips"),"Solid crown and branching trunk remain present")
				for part in child.get_children():
					var a=part.mesh.surface_get_arrays(0)
					var count=a[Mesh.ARRAY_INDEX].size()/3
					check(count<18000,"Each botanical surface has a bounded triangle budget")
					total_triangles+=count
					for normal in a[Mesh.ARRAY_NORMAL]:check(normal.is_finite() and normal.length()>0.99,"Tree normals are finite and unit length")
		if id=="cinnabar":
			var ridge=stage.get_node("Volcano/VolcanicRidge").mesh.surface_get_arrays(0)
			for i in range(ridge[Mesh.ARRAY_VERTEX].size()):
				var v=ridge[Mesh.ARRAY_VERTEX][i];var n=ridge[Mesh.ARRAY_NORMAL][i]
				if Vector2(v.x,v.z).length()>4.0:check(n.y>0.0 and n.dot(Vector3(v.x,0,v.z))>0.0,"Volcanic slopes face upward and outward")
		stage.low=true;stage.reduced=true;stage._process(0.1)
		for mat in stage.wind_materials:check(mat.get_shader_parameter("motion")==0.0,"Reduced Motion freezes every foliage material")
		for child in stage.get_children():
			if child.has_meta("species"):check(child.get_node("Crown").visible,"Performance preserves opaque tree silhouettes")
		stage.low=false;stage.reduced=false
		await process_frame
	check(seen_styles.size()>=5,"Town houses have five genuinely distinct architecture variants")
	check(seen_species.size()==3,"Broadleaf, willow and cedar populations are present")
	stage.build("pallet")
	var trees=stage.get_children().filter(func(n):return n.has_meta("species"))
	var first=trees[0].get_node("Crown").mesh
	stage.build("viridian");stage.build("pallet")
	trees=stage.get_children().filter(func(n):return n.has_meta("species"))
	check(trees[0].get_node("Crown").mesh==first,"Returning to a venue reuses seeded tree geometry")
	stage.queue_free();await process_frame;await process_frame
	print("NATIVE_WORLD_TEST_OK failures=",failures," styles=",seen_styles.size()," tree_species=",seen_species.size()," total_tree_triangles=",total_triangles)
	quit(1 if failures else 0)
