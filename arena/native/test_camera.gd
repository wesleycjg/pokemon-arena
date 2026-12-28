extends SceneTree
var failures = 0
func check(value: bool, message: String):
	if not value:
		failures += 1
		push_error(message)
func _initialize():
	create_timer(45).timeout.connect(func(): quit(1))
	call_deferred("run")
func run():
	var motion = preload("res://camera_motion.gd")
	var positions = []
	for fps in [30,60,120]:
		var rig = motion.new()
		rig.reset(Vector3(0,6,24),Vector3(0,1,0))
		for frame in range(fps): rig.advance(Vector3(1,6.5,22),Vector3(2,2,0),1.0/fps)
		positions.append(rig.position)
		check(rig.position.distance_to(Vector3(1,6.5,22))<0.004,"Camera should settle without endlessly drifting")
	check(positions[0].distance_to(positions[2])<0.0001,"Response must match across frame rates")
	var rig = motion.new()
	rig.reset(Vector3(0,6,24),Vector3(0,1,0))
	rig.advance(Vector3(3,6,19),Vector3(2,1,0),1.0/60)
	check(rig.position.x>0 and rig.position.x<0.1,"New angle must ease in without snapping")
	var prior = rig.position
	rig.advance(Vector3(-3,7,25),Vector3(-2,2,0),1.0/60)
	check(rig.position.distance_to(prior)<0.15,"Interruptions must retain a continuous position")
	prior = rig.position
	rig.advance(Vector3(3,8,22),Vector3(2,1,0),5.0)
	check(rig.position.distance_to(prior)<1.0,"Resume after a long frame must not teleport")
	var stage = preload("res://stadium.gd").new()
	stage.asset_root = OS.get_environment("ARENA_ASSETS")
	root.add_child(stage)
	stage.set_process(false)
	stage.fx.set_process(false)
	stage.scenery.set_process(false)
	var game = JSON.parse_string(FileAccess.get_file_as_string("res://fixtures/charizard-blastoise.json")).game
	var empty = game.duplicate(true)
	for p in empty.players: p.active={"card":null,"damage":0,"hp":0,"energy":[],"conditions":[]}
	var snapshot = JSON.stringify(game)
	stage.sync_game(game)
	await process_frame
	var previous = stage.camera.transform
	var max_step = 0.0
	var max_angle = 0.0
	for frame in range(720):
		if frame==60: stage.sync_game(empty)
		if frame==120: stage.begin({"kind":"intro","player":1,"duration":1100,"before":empty,"after":empty})
		if frame==186: stage.finish()
		if frame==240: stage.begin({"kind":"entrance","player":1,"duration":1800,"before":empty,"after":game})
		if frame==348: stage.finish()
		if frame==360: stage.begin({"kind":"attack","title":"Twin Cannons","player":2,"target":1,"damage":90,"duration":2500,"profile":{"family":"waterbeam","shake":0.0},"before":game,"after":game})
		if frame==425: stage.finish() # Mid-attack reconnect/cancel.
		if frame==450:
			var won = game.duplicate(true)
			won.phase="FINISHED"
			won.winner=1
			stage.begin({"kind":"result","player":1,"duration":3000,"before":game,"after":won})
		if frame==630:
			stage.finish()
			stage.sync_game(empty)
		stage._process(1.0/60)
		stage.fx._process(1.0/60)
		var distance = stage.camera.position.distance_to(previous.origin)
		var angle = rad_to_deg(stage.camera.basis.get_rotation_quaternion().angle_to(previous.basis.get_rotation_quaternion()))
		max_step = maxf(max_step,distance)
		max_angle = maxf(max_angle,angle)
		check(distance<0.25 and angle<0.8,"Empty/setup/attack/interrupt/result transitions must glide without camera cuts")
		previous = stage.camera.transform
	stage.finish()
	stage.sync_game(game)
	for frame in range(180): stage._process(1.0/60)
	var first_turn = stage.camera.position.x
	var next_turn = game.duplicate(true)
	next_turn.activePlayer = 2 if int(game.activePlayer)==1 else 1
	stage.sync_game(next_turn)
	var handoff = stage.camera.position
	stage._process(1.0/60)
	check(stage.camera.position.distance_to(handoff)<0.1,"Turn changes must ease rather than snap")
	for frame in range(180): stage._process(1.0/60)
	check(absf(first_turn)>5.0 and absf(stage.camera.position.x)>5.0,"Active trainer view must have a clearly visible side angle")
	check(first_turn*stage.camera.position.x<0,"Camera should favour the current trainer on either side")
	for fighter in stage.fighters.values():
		check(not stage.camera.is_position_behind(fighter.node.position+Vector3.UP),"Both Pokémon stay in front of the turn camera")
	stage.reduced = true
	stage._process(1.0/60)
	var fixed = stage.camera.transform
	stage.sync_game(game)
	stage.begin({"kind":"result","player":1,"duration":450,"before":game,"after":game})
	for frame in range(60):
		stage._process(1.0/30)
		check(stage.camera.transform.is_equal_approx(fixed),"Reduced Motion stays fixed across board/cue changes")
	check(JSON.stringify(game)==snapshot,"Camera must not mutate the game")
	stage.finish()
	stage.queue_free()
	await process_frame
	print("NATIVE_CAMERA_TEST_OK failures=",failures," max_step=",max_step," max_angle_degrees=",max_angle," rates=30/60/120 transitions/interrupts/reduced/state=checked")
	quit(1 if failures else 0)
