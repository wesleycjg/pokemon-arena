extends SceneTree
var failures = 0
func check(ok: bool, message: String):
	if not ok: failures+=1;push_error(message)
func _initialize():
	create_timer(40).timeout.connect(func():quit(1))
	call_deferred("run")
func run():
	var stage=preload("res://kanto_scenery.gd").new()
	root.add_child(stage)
	stage.build("pallet")
	stage.set_process(false)
	var homes=stage.get_children().filter(func(n):return str(n.name).begins_with("Town"))
	check(homes.size()==3,"Pallet retains two cottages and its lab")
	var triangles=0
	for home in homes:
		check(home.get_child_count()<=14,"House materials must be batched, never a node per roof tile")
		for part in home.get_children():
			check(part.mesh is ArrayMesh,"Homes use shaped custom geometry")
			check(part.layers==2,"Homes stay on the scenery lighting layer")
			var arrays=part.mesh.surface_get_arrays(0)
			triangles+=arrays[Mesh.ARRAY_INDEX].size()/3
			for normal in arrays[Mesh.ARRAY_NORMAL]: check(normal.is_finite() and normal.length()>0.99,"Finite, unit surface normals")
			for point in arrays[Mesh.ARRAY_VERTEX]: check(point.is_finite(),"Finite geometry")
	check(triangles<80000,"Pallet buildings keep a bounded geometry budget")
	var cached=homes[0].get_node("Tiles").mesh
	stage.build("lavender")
	stage.build("pallet")
	var restored=stage.get_children().filter(func(n):return str(n.name).begins_with("Town"))
	check(restored[0].get_node("Tiles").mesh==cached,"Venue revisits reuse roof geometry instead of rebuilding tiles")
	stage.queue_free()
	await process_frame
	await process_frame
	print("ARCHITECTURE_TEST_OK failures=",failures," pallet_triangles=",triangles," material_batching / cache / normals")
	quit(1 if failures else 0)
