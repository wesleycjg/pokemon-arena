extends SceneTree
var failures = 0
func check(value: bool, message: String):
	if not value:
		failures += 1
		push_error(message)
func _initialize():
	create_timer(35).timeout.connect(func(): quit(1))
	call_deferred("run")
func run():
	var stage = preload("res://stadium.gd").new()
	stage.asset_root = OS.get_environment("ARENA_ASSETS")
	root.add_child(stage)
	stage.set_process(false)
	stage.fx.set_process(false)
	stage.scenery.set_process(false)
	var game = JSON.parse_string(FileAccess.get_file_as_string("res://fixtures/charizard-blastoise.json")).game
	var snapshot = JSON.stringify(game)
	stage.sync_game(game)
	await process_frame
	for reduced in [false,true]:
		stage.reduced = reduced
		for duration in [1800,750,450]:
			stage.sync_game(game)
			var entrance = {"kind":"entrance","duration":duration,"player":1,"before":game,"after":game}
			stage.begin(entrance)
			check(not stage.fighters[1].node.visible,"New model must not pop in before the ball opens")
			for frame in range(60):
				stage._process(duration/60000.0)
				stage.fx._process(duration/60000.0)
				var p = stage.cue_progress()
				check(stage.fighters[1].node.visible==(p>=0.52),"Emergence follows cue progress, including shortened cues")
				if reduced: check(stage.fx.light==null and stage.fx.ball==null,"Reduced motion has no flash or thrown ball")
				elif p>0.54 and p<0.60:
					check(stage.fx.light.light_energy>0,"Opening flash must cover the model reveal")
					check(stage.fx.pieces.any(func(piece): return piece.node.visible),"Cloud must be visible at emergence")
			stage.finish()
			check(stage.fighters[1].node.visible and stage.fighters[1].node.scale==Vector3.ONE,"Finish restores the fighter")
			stage.begin({"kind":"knockout","duration":duration,"player":1,"slot":0,"before":game,"after":game})
			for frame in range(60):
				stage._process(duration/60000.0)
				stage.fx._process(duration/60000.0)
				if stage.cue_progress()>0.72: check(not stage.fighters[1].node.visible,"Recalled Pokémon must remain hidden through ball departure")
			stage.finish()
			check(not stage.fighters[1].has("overlays") and stage.fighters[1].contact.visible,"Reconnect/cancellation restores materials and contact shadow")
	stage.reduced = false
	stage.sync_game(game)
	stage.begin({"kind":"knockout","duration":1600,"player":1,"slot":2,"before":game,"after":game})
	stage._process(1.3)
	check(stage.fx.ball==null and stage.fighters[1].node.visible and stage.fighters[1].node.scale==Vector3.ONE,"Bench knockouts must not recall the active Pokémon")
	stage.finish()
	stage.begin({"kind":"knockout","duration":1600,"player":1,"slot":0,"before":game,"after":game})
	stage._process(0.7)
	stage.begin({"kind":"entrance","duration":1800,"player":2,"before":game,"after":game})
	check(not stage.fighters[1].has("overlays") and stage.fighters[1].node.visible,"Interrupted recall must not leave a glowing/invisible model")
	stage.finish()
	stage.sync_game(game)
	stage.begin({"kind":"knockout","duration":1600,"player":1,"slot":0,"before":game,"after":game})
	stage._process(1.5)
	stage.finish()
	stage.begin({"kind":"draw","duration":900,"player":2,"before":game,"after":game})
	check(not stage.fighters.has(1) and stage.fighters.has(2),"A later draw cue must not resurrect the recalled Pokémon")
	stage.finish()
	stage.sync_game(game)
	check(stage.fighters.has(1),"Authoritative refresh restores the real board, even for another copy of the same species")
	var hud = preload("res://hud.gd").new()
	for example in [{"damage":90,"knockedOut":true},{"damage":0},{"damage":null,"knockedOut":true},{"damage":null}]:
		hud.cue = example
		var readout = hud.damage_readout()
		check(readout.number==("90" if example.damage==90 else "0" if example.damage==0 else "K.O." if example.get("knockedOut",false) else ""),"Readout must never invent knockout damage")
	hud.free()
	check(JSON.stringify(game)==snapshot,"Visuals must not mutate authoritative snapshots")
	stage.finish()
	stage.queue_free()
	await process_frame
	print("NATIVE_TRANSFERS_TEST_OK failures=",failures," reveal/recall/short-cues/reduced/bench/cancel/damage/privacy=checked")
	quit(1 if failures else 0)
