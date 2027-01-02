extends SceneTree
var failures = 0
func check(value: bool,message: String):
	if not value:
		failures += 1
		push_error(message)
func _initialize():
	create_timer(45).timeout.connect(func(): quit(1))
	call_deferred("run")
func run():
	var art = preload("res://card_art.gd")
	var room = JSON.parse_string(FileAccess.get_file_as_string("res://fixtures/charizard-blastoise.json"))
	var snapshot = JSON.stringify(room)
	var cue = {"player":1,"kind":"trainer","title":"Trainer Red plays Bill's Transfer.","after":room.game}
	var card = art.trainer(cue)
	check(card!=null and card.name=="Bill's Transfer" and card.artworkFormat=="png","Pending Trainer play must resolve named public artwork before it reaches discard")
	check(not art.path_for(OS.get_environment("ARENA_ASSETS"),card).is_empty(),"Trainer artwork must exist locally")
	check(not art.path_for(OS.get_environment("ARENA_ASSETS"),{"fullName":card.fullName,"artworkFormat":"jpg"}).is_empty(),"Legacy/missing format must find the PNG scan")
	check(art.path_for(OS.get_environment("ARENA_ASSETS"),{"fullName":"../../private"}).is_empty(),"Image lookup must stay in the artwork directory")
	cue.title = "Trainer Blue plays Bill's Transfer."
	check(art.trainer(cue)==null,"Artwork inference must match the acting player's exact public log prefix")
	cue.title = "Trainer Red plays Unknown Trainer."
	check(art.trainer(cue).name=="Unknown Trainer","Missing scans must retain a readable named placeholder")
	check(JSON.stringify(room)==snapshot,"Artwork resolution must not mutate game state")
	var stage = preload("res://stadium.gd").new()
	stage.asset_root = OS.get_environment("ARENA_ASSETS")
	root.add_child(stage)
	stage.set_process(false)
	stage.fx.set_process(false)
	stage.scenery.set_process(false)
	var ekans = stage.model_for("Ekans")
	var arbok = stage.model_for("Arbok")
	var e = stage.bounds(ekans).size
	var a = stage.bounds(arbok).size
	check(e.is_finite() and a.is_finite() and e.length()>0 and a.length()>0,"Both original snake models must load")
	# A headless renderer cannot bake the animated idle skin; the rendered fixture
	# separately verifies calibrated heights with --verify-scales on the GPU.
	check(stage.model_scale("Ekans",Vector3.ONE)<stage.model_scale("Arbok",Vector3.ONE)*0.6,"Coiled posture targets must preserve the evolution size difference")
	check(stage.heights.Ekans==2.0 and stage.heights.Arbok==3.5,"Canonical species data must remain unchanged")
	ekans.free()
	arbok.free()
	stage.sync_game(room.game)
	for kind in ["energy","evolve","trainer","knockout","victory"]:
		stage.fx.moment(kind,Vector3.ZERO,Color.WHITE,false)
		check(stage.fx.pieces.size()>0 and stage.fx.pieces.size()<=80,"Presentation moments must have bounded effects")
		stage.fx._process(4.0)
		check(stage.fx.pieces.all(func(p):return not p.node.visible),"Every moment must complete without lingering particles")
		stage.fx.moment(kind,Vector3.ZERO,Color.WHITE,true)
		check(stage.fx.pieces.size()==1 and stage.fx.light==null,"Reduced Motion must suppress particles and flashes")
	stage.fx.clear()
	stage.set_location("moon")
	var land = stage.scenery.get_node("Landscape")
	var normals = land.mesh.surface_get_arrays(0)[Mesh.ARRAY_NORMAL]
	check(normals.size()>0 and Array(normals).all(func(n):return n.y>0.0),"Terrain must face upward, without invisible foreground slopes")
	stage.scenery.react_to_hit(0.04)
	stage.scenery._process(0.07)
	check(stage.scenery.reactive_props.any(func(p):return p.node.rotation!=p.rotation),"Impact must move rocky scenery")
	stage.scenery.reduced = true
	stage.scenery._process(0.07)
	check(stage.scenery.reactive_props.all(func(p):return p.node.rotation==p.rotation),"Reduced Motion must restore stationary scenery")
	stage.queue_free()
	await process_frame
	await process_frame
	print("NATIVE_POLISH_TEST_OK failures=",failures," public Trainer art / posture scaling / bounded effects / reduced motion")
	quit(1 if failures else 0)
