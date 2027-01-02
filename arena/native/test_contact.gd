extends SceneTree
var failures = 0
var hits = []
var releases = []
func check(ok: bool, message: String):
	if not ok: failures+=1;push_error(message)
func _initialize(): call_deferred("run")
func run():
	Engine.max_fps = 120
	var stage = preload("res://stadium.gd").new()
	stage.asset_root = OS.get_environment("ARENA_ASSETS")
	root.add_child(stage)
	stage.set_process(false);stage.fx.set_process(false);stage.scenery.set_process(false)
	stage.scenery.hide()
	var audio = preload("res://audio.gd").new();root.add_child(audio)
	audio.set_volumes(0,0.7)
	stage.attack_released.connect(func(c): releases.append(stage.cue_progress());audio.attack_release(c))
	stage.attack_impacted.connect(func(c): hits.append(stage.cue_progress());audio.attack_impact(c))
	var game = JSON.parse_string(FileAccess.get_file_as_string("res://fixtures/charizard-blastoise.json")).game
	var Contact = preload("res://fighter_contact.gd")
	var min_gap = INF
	for pair in [["Dewgong","Machamp"],["Charmander","Snorlax"],["Charizard","Blastoise"],["Onix","Pikachu"]]:
		for i in range(2): game.players[i].active.card.name=pair[i];game.players[i].active.card.species=pair[i]
		stage.sync_game(game);await process_frame
		for fighter in stage.fighters.values(): fighter.animation.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
		for side in [1,2]:
			for fps in [30,60]:
				var duration = 2500 if fps==60 else 750
				var cue = {"kind":"attack","title":"Body Slam","player":side,"target":3-side,"duration":duration,"damage":90,"profile":{"family":"impact","sound":"impact","color":"ffa857","shake":0.0},"before":game,"after":game}
				var original = JSON.stringify(cue)
				stage.begin(cue);audio.play_cue(stage.cue)
				hits.clear();releases.clear()
				var actor = stage.fighters[side];var defender = stage.fighters[3-side]
				var home = -4.3 if side==1 else 4.3
				var moved = 0.0;var stagger = 0.0
				for frame in range(int(ceil(float(duration)/1000.0*fps))+1):
					for fighter in stage.fighters.values():
						if not fighter.has("attack_clip"): fighter.animation.advance(1.0/fps)
					stage._process(1.0/fps)
					var p = stage.cue_progress()
					var left = Contact.world_bounds(stage.fighters[1]);var right = Contact.world_bounds(stage.fighters[2])
					var gap = right.position.x-left.end.x
					min_gap=minf(min_gap,gap)
					check(gap>=0.065,"Animated contact envelopes must not overlap: "+str([pair,side,p,gap]))
					moved=maxf(moved,absf(actor.node.position.x-home));stagger=maxf(stagger,absf(defender.node.position.x-(-4.3 if side==2 else 4.3)))
					if p<0.48:
						check(hits.is_empty() and not audio.attack_hit and not audio.hurt_player.playing,"No early hit sound, recoil or damage beat")
						check(is_zero_approx(defender.node.rotation.z),"Defender must wait for contact")
						for piece in stage.fx.pieces: check(not piece.node.visible,"Contact burst must wait for collision")
				check(hits.size()==1 and releases.size()==1,"Exactly one release and hit per cue")
				check(hits[0]>=0.48 and hits[0]<=0.48+1000.0/duration/fps+0.0001,"Impact is dispatched on the contact frame")
				check(moved>0.2 and stagger>0.09,"Attacker approaches; defender visibly staggers")
				check(absf(actor.node.position.x-home)<0.001,"Attacker returns home "+str([pair,side,fps,actor.node.position.x,Contact.world_bounds(actor),Contact.world_bounds(defender)]))
				check(JSON.stringify(cue)==original,"Presentation must not mutate authoritative cues")
				stage.finish();audio.cancel()
				for frame in range(24):
					for fighter in stage.fighters.values(): fighter.animation.advance(1.0/60)
					stage._process(1.0/60)
				check(not actor.has("attack_anchor") and actor.fit.position.x==actor.fit_base.x and actor.fit.position.z==actor.fit_base.z,"Cancellation restores fit and animation ownership")
	stage.reduced=true
	var quiet={"kind":"attack","title":"Body Slam","player":1,"target":2,"duration":450,"damage":0,"profile":{"family":"impact","sound":"impact"},"before":game,"after":game}
	stage.begin(quiet);audio.play_cue(stage.cue)
	for frame in range(30):
		stage._process(1.0/60)
		check(is_equal_approx(stage.fighters[1].node.position.x,-4.3) and is_equal_approx(stage.fighters[2].node.position.x,4.3),"Reduced motion keeps fighters in place")
	check(not audio.hurt_player.playing and stage.fx.light==null,"Blocked/Reduced Motion cannot add hurt or flash")
	stage.finish();audio.cancel();audio.attack_impact(quiet)
	check(not audio.attack_armed,"Cancelled audio cannot fire late")
	stage.queue_free();audio.queue_free();await process_frame
	print("NATIVE_CONTACT_TEST_OK failures=",failures," min_envelope_gap=",min_gap," sides=both rates=30/60 sizes/root-motion/recoil/audio/burst/reduced/cancel/state=checked")
	quit(1 if failures else 0)
