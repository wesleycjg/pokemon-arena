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
	check(triangles<100000,"Pallet buildings including the new garden wing stay below 100k triangles")
	var cached=homes[0].get_node("Tiles").mesh
	stage.build("lavender")
	stage.build("pallet")
	var restored=stage.get_children().filter(func(n):return str(n.name).begins_with("Town"))
	check(restored[0].get_node("Tiles").mesh==cached,"Venue revisits reuse roof geometry instead of rebuilding tiles")
	var roof=preload("res://town_architecture.gd").new()
	roof.roof(Vector3.ZERO,2.9,2.4,2.9,1.43)
	var gable=roof.surfaces.Plaster.commit().surface_get_arrays(0)[Mesh.ARRAY_VERTEX]
	for n in range(13):
		var expected=roof.roof_point(Vector3.ZERO,1,2.9,2.9,1.43,float(n)/12,2.22,0)-Vector3.UP*0.025
		check(Array(gable).any(func(v):return v.distance_to(expected)<0.001),"The gable must meet every segment of the curved roof underside, including its apex")
	stage.queue_free()
	await process_frame
	await process_frame
	print("ARCHITECTURE_TEST_OK failures=",failures," pallet_triangles=",triangles," material_batching / cache / normals")
	quit(1 if failures else 0)
