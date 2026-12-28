extends SceneTree

func _initialize(): call_deferred("run")

func check_clear(node, clear_space: AABB, venue: String):
	if node is MeshInstance3D:
		assert(not (node.global_transform*node.get_aabb()).intersects(clear_space),"Scenery blocks the court: "+venue+" / "+str(node.name))
	for child in node.get_children(): check_clear(child,clear_space,venue)

func run():
	var rotation = load("res://venue_rotation.gd").new()
	rotation.observe("KANTO1",null)
	rotation.observe("KANTO1",{"phase":"SETUP","turn":0})
	assert(rotation.state.index==0)
	for match_index in range(1,10):
		rotation.observe("KANTO1",{"phase":"PLAYER_TURN","turn":12})
		var restored = load("res://venue_rotation.gd").new()
		restored.restore(rotation.state.duplicate())
		restored.observe("KANTO1",{"phase":"PLAYER_TURN","turn":12})
		assert(restored.state.index==rotation.state.index,"Reconnect must retain the arena")
		rotation.observe("KANTO1",{"phase":"FINISHED","turn":12})
		rotation.observe("KANTO1",{"phase":"SETUP","turn":0})
		assert(rotation.state.index==match_index%8)
		rotation.observe("KANTO1",{"phase":"SETUP","turn":0})
		assert(rotation.state.index==match_index%8,"Setup updates must not rotate repeatedly")
	rotation.observe("KANTO1",null)
	rotation.observe("KANTO1",{"phase":"SETUP","turn":0})
	assert(rotation.state.index==2,"Phone lobby/ready must also advance the tour")
	rotation.observe("KANTO2",{"phase":"SETUP","turn":0})
	assert(rotation.state.index==0)
	var stadium = load("res://stadium.gd").new()
	root.add_child(stadium)
	var places = stadium.scenery.locations
	var sky = stadium.environment.sky
	assert(places.size()==8)
	var ids = {}
	var clear_space = AABB(Vector3(-9,0.15,-8),Vector3(18,9,23))
	for place in places:
		assert(not ids.has(place.id))
		ids[place.id] = true
		stadium.set_location(place.id)
		assert(stadium.environment.sky==sky,"Reuse the sky when changing venues")
		assert(stadium.venue_id==place.id)
		assert(stadium.scenery.get_child_count()>20 and stadium.scenery.get_child_count()<400)
		check_clear(stadium.scenery,clear_space,str(place.id))
		stadium.scenery.reduced = true
		stadium.scenery._process(1.0)
		var poses = stadium.scenery.motions.map(func(m): return m.node.position)
		stadium.scenery._process(1.0)
		for i in range(poses.size()): assert(poses[i]==stadium.scenery.motions[i].node.position)
		await process_frame
	var hud = load("res://hud.gd").new()
	hud.asset_root = OS.get_environment("ARENA_ASSETS")
	root.add_child(hud)
	assert(hud.texture_filter==CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS)
	assert(hud.back.get_image().has_mipmaps())
	var scan = hud.texture({"fullName":"Charmander BS"})
	assert(scan!=null and scan.get_image().has_mipmaps())
	assert(scan.get_width()==600,"Retain the original scan, rather than an upscaled image")
	print("SCENERY_TEST_OK venues=",places.size()," rotation=ready reconnect=ready clear_court=ready reduced_motion=ready cards=mipmapped")
	stadium.queue_free()
	hud.queue_free()
	await process_frame
	await process_frame
	quit()
