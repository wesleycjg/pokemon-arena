extends RefCounted
## Isolated, repeatable public-state fixture. Never opens a socket or saves settings.
## Captures are NOT a benchmark: PNG readback stalls the GPU. Benchmark separately.

const STEP = 1.0 / 60.0
const LOOP_FRAMES = 480

func argument(key: String, fallback: String = "") -> String:
	var value = fallback
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with(key+"="): value = arg.trim_prefix(key+"=")
	return value

func percentile(values: Array, fraction: float) -> float:
	var sorted = values.duplicate()
	sorted.sort()
	return sorted[mini(sorted.size()-1, int(ceil(sorted.size()*fraction))-1)] if not sorted.is_empty() else 0.0

func run(main, destination: String):
	main.testing = true
	main.audio.stop_all()
	Engine.max_fps = int(argument("--fps","60"))
	DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED)
	DisplayServer.window_set_size(Vector2i(1920,1080))
	main.get_window().content_scale_mode = Window.CONTENT_SCALE_MODE_VIEWPORT
	main.get_window().content_scale_size = Vector2i(1920,1080)
	var stage = main.stadium
	if "--subtle-turn-camera" in OS.get_cmdline_user_args():
		stage.turn_camera_distance = 1.65
		stage.turn_camera_focus = 0.45
	if "--legacy-grounding" in OS.get_cmdline_user_args():
		stage.grounding.profiles={"species":{}}
		stage.grounding.enabled=false
	var fixture = argument("--fixture", "res://fixtures/charizard-blastoise.json")
	main.room = JSON.parse_string(FileAccess.get_file_as_string(fixture))
	if "--transfers" in OS.get_cmdline_user_args():
		main.room.game.players[1].active.damage = 30
		main.room.game.players[1].active.hp = 300
	main.hud.room = main.room
	main.hud.connected = true
	main.hud.show_game(main.room.game)
	stage.sync_game(main.room.game)
	stage.set_location(argument("--venue", "moon"))
	main.hud.venue_name = str(stage.scenery.location.name)
	main.hud.venue_caption = "NATIVE GRAPHICS STUDY · OFFLINE FIXTURE"
	if stage.has_method("set_quality"): stage.set_quality(argument("--preset", "balanced"))
	stage.reduced = "--reduced" in OS.get_cmdline_user_args()
	# Capture-only baseline for the previous shipped lighting, same scene/camera.
	if "--legacy-lighting" in OS.get_cmdline_user_args():
		var look = preload("res://venue_look.gd").get_look(stage.venue_id)
		stage.environment.ambient_light_energy = 0.28
		stage.environment.adjustment_brightness = 1.0
		stage.environment.adjustment_contrast = 1.04
		stage.environment.adjustment_saturation = 0.97
		stage.environment.fog_density = float(look.density)
		stage.key_light.light_energy = 0.72 if stage.venue_id=="moon" else 0.88
		stage.fill_light.light_energy = 0.15
		stage.rim_light.light_energy = 0.35
		stage.scenery_light.light_energy = 0.22 if stage.venue_id=="moon" else 0.55
		stage.reflection.intensity = 0.35
	if "--menu-preview" in OS.get_cmdline_user_args(): main.menu.show()
	# Let skins calibrate and shaders compile before fixed-time animation/capture.
	await main.get_tree().create_timer(3.0).timeout
	if "--verify-scales" in OS.get_cmdline_user_args():
		var small = stage.fighters[1]
		var large = stage.fighters[2]
		if small.name!="Ekans" or large.name!="Arbok" or small.height>=large.height*0.6:
			push_error("Rendered coiled Ekans must be smaller than Arbok: "+str([small.height,large.height]))
			main.get_tree().quit(1)
			return
	stage.set_process(false)
	stage.scenery.set_process(false)
	stage.fx.set_process(false)
	for fighter in stage.fighters.values():
		if fighter.animation:
			fighter.animation.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
			fighter.animation.seek(0.0,true)
	stage.clock = 0.0
	stage.scenery.clock = 0.0
	var profiles = JSON.parse_string(FileAccess.get_file_as_string("res://profiles.json"))
	var moves = {}
	for profile in profiles: moves[profile.name] = profile
	var benchmark = "--benchmark" in OS.get_cmdline_user_args()
	var clip = argument("--clip")
	var study = "--animation-study" in OS.get_cmdline_user_args()
	var gallery = "--gallery" in OS.get_cmdline_user_args()
	var showcase = argument("--showcase")
	var transfers = "--transfers" in OS.get_cmdline_user_args()
	var entry_idle = "--entry-idle" in OS.get_cmdline_user_args()
	var camera_tour = "--camera-tour" in OS.get_cmdline_user_args()
	var loop_frames = 840 if camera_tour else LOOP_FRAMES
	var architecture = "--architecture-study" in OS.get_cmdline_user_args()
	var world_study = "--world-study" in OS.get_cmdline_user_args()
	if architecture or world_study:
		for child in main.get_children():
			if child is CanvasLayer: child.hide()
		for fighter in stage.fighters.values(): fighter.node.hide()
	main.hud.reduced = stage.reduced
	var study_clips = ["attack_default","attack","attack_2","attack_3","attack_4","attack_5","attack_6","attack_7","attack_8"]
	if not clip.is_empty():
		var player = stage.fighters[int(argument("--clip-player","1"))].animation
		for name in player.get_animation_list():
			if str(name).get_file()==clip: player.play(name,0.0)
	var frames = int(argument("--frames", "1800" if benchmark else str(loop_frames)))
	var stride = maxi(1, int(argument("--stride", "2")))
	DirAccess.make_dir_recursive_absolute(destination)
	var samples: Array = []
	var calls: Array = []
	var vertices: Array = []
	var previous = Time.get_ticks_usec()
	var sequence_seconds = 0.0
	var last_phase = -1
	for frame in range(frames):
		if "--turn-study" in OS.get_cmdline_user_args() and frame%240==0:
			main.room.game.activePlayer = 1 if (frame/240)%2==0 else 2
			stage.sync_game(main.room.game)
			main.hud.show_game(main.room.game)
		var beat = frame % loop_frames
		var step = clampf(main.get_process_delta_time(),0.001,0.1) if benchmark else STEP
		var seconds = fmod(sequence_seconds,14.0 if camera_tour else 8.0)
		var phase = 1 if seconds>=1.0 and seconds<3.5 else (2 if seconds>=4.0 and seconds<6.5 else 0)
		var begin_attack = phase!=last_phase and phase>0 if benchmark else beat in [60,240]
		var end_attack = phase!=last_phase and phase==0 if benchmark else beat in [0,210,390]
		if gallery and frame%60==0:
			stage.set_location(str(stage.scenery.locations[int(frame/60)%8].id))
			main.hud.venue_name = str(stage.scenery.location.name)
			main.hud.queue_redraw()
		if study and frame%180==0:
			var player = stage.fighters[int(argument("--clip-player","2"))].animation
			var wanted = study_clips[int(frame/180)%study_clips.size()]
			for name in player.get_animation_list():
				if str(name).get_file()==wanted:
					player.play(name,0.0)
					player.seek(0.0,true)
					main.hud.venue_caption = "ANIMATION STUDY · "+wanted.to_upper()
		if begin_attack and not transfers and not camera_tour and not (entry_idle and beat<240) and clip.is_empty() and not study and not gallery and showcase.is_empty():
			var fire_turn = phase==1 if benchmark else beat==60
			var move = argument("--first-move","Explosive Vortex") if fire_turn else argument("--second-move","Twin Cannons")
			var player = 1 if fire_turn else 2
			stage.begin({"kind":"attack", "title":move, "player":player, "target":3-player,"damage":int(argument("--first-damage","90")) if fire_turn else 90,
				"profile":moves[move], "before":main.room.game, "after":main.room.game, "duration":2500})
			main.hud.cue = stage.cue
		if frame==0 and not showcase.is_empty():
			var kind = "result" if showcase=="victory" else showcase
			var title = "Trainer Red plays Bill's Transfer." if kind=="trainer" else showcase.capitalize()
			stage.begin({"kind":kind,"player":1,"slot":0,"title":title,"before":main.room.game,"after":main.room.game,"duration":3000})
			main.hud.cue = stage.cue
			main.hud.cue_time = Time.get_ticks_msec()/1000.0
		if end_attack and not transfers and not camera_tour and clip.is_empty() and not study and showcase.is_empty():
			stage.finish()
			main.hud.cue = {}
		if entry_idle:
			if beat==0:
				stage.begin({"kind":"entrance","title":"Entrance transition study","player":2,"slot":0,"duration":1800,"before":main.room.game,"after":main.room.game})
			if beat==108: stage.finish()
		if transfers:
			var transfer_phase = 1 if seconds<1.8 else 2 if seconds<4.3 else 3 if seconds<5.9 else 0
			if transfer_phase!=last_phase:
				stage.finish()
				if transfer_phase==0:
					var after = main.room.game.duplicate(true)
					after.players[1].active = {"card":null,"damage":0,"hp":0,"energy":[],"conditions":[]}
					stage.sync_game(after)
					main.hud.show_game(after)
					main.hud.cue = {}
				else:
					var kind = "entrance" if transfer_phase==1 else "attack" if transfer_phase==2 else "knockout"
					var duration = 1800 if transfer_phase==1 else 2500 if transfer_phase==2 else 1600
					var title = "Charizard, let's go!" if transfer_phase==1 else "Explosive Vortex" if transfer_phase==2 else "Blastoise returns to its Poké Ball"
					stage.begin({"kind":kind,"title":title,"player":2 if transfer_phase==3 else 1,"target":2,"slot":0,"duration":duration,"damage":300,"knockedOut":true,"profile":moves["Explosive Vortex"],"before":main.room.game,"after":main.room.game})
					main.hud.cue = stage.cue
					main.hud.show_game(main.room.game)
			phase = transfer_phase
		if camera_tour:
			var tour_phase = 0 if seconds<1.0 else 1 if seconds<3.0 else 2 if seconds<4.1 else 3 if seconds<4.7 else 4 if seconds<6.5 else 5 if seconds<9.0 else 6 if seconds<12.0 else 7
			if tour_phase!=last_phase:
				stage.finish()
				var empty = main.room.game.duplicate(true)
				for player in empty.players: player.active={"card":null,"damage":0,"hp":0,"energy":[],"conditions":[]}
				if tour_phase in [0,1,3,7]:
					stage.sync_game(main.room.game if tour_phase==0 else empty)
					main.hud.show_game(main.room.game if tour_phase==0 else empty)
					main.hud.cue = {}
				else:
					var kind = "intro" if tour_phase==2 else "entrance" if tour_phase==4 else "attack" if tour_phase==5 else "result"
					var after = main.room.game.duplicate(true)
					if tour_phase==6: after.winner=1;after.phase="FINISHED"
					stage.begin({"kind":kind,"title":"Twin Cannons" if kind=="attack" else kind.capitalize(),"player":2 if kind=="attack" else 1,"target":1,"slot":0,"duration":1100 if tour_phase==2 else 1800 if tour_phase==4 else 2500 if tour_phase==5 else 3000,"damage":90,"profile":moves["Twin Cannons"],"before":empty if tour_phase in [2,4] else main.room.game,"after":empty if tour_phase==2 else after})
					main.hud.cue=stage.cue
					main.hud.show_game(stage.cue.after)
			phase=tour_phase
		stage._process(step)
		stage.scenery._process(step)
		stage.fx._process(step)
		last_phase = phase
		sequence_seconds += step
		if "--locked-camera" in OS.get_cmdline_user_args():
			stage.camera.position = Vector3(0,9.81,22.45)
			stage.camera.look_at(Vector3(0,1,0))
		if architecture:
			stage.camera.position = Vector3(-2.2,5.0,-5.2)
			stage.camera.look_at(Vector3(-9,1.7,-16))
		if world_study:
			stage.camera.position = Vector3(0,11,5)
			stage.camera.look_at(Vector3(0,2,-20))
		for fighter in stage.fighters.values():
			if fighter.animation and not fighter.has("attack_clip"): fighter.animation.advance(step)
		if "--force-draw" in OS.get_cmdline_user_args() and not benchmark:
			RenderingServer.force_draw(false)
		else:
			await RenderingServer.frame_post_draw
		var now = Time.get_ticks_usec()
		# Exclude one whole sequence for warm-up in performance runs.
		if benchmark and frame>=loop_frames:
			samples.append(float(now-previous)/1000.0)
			calls.append(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME))
			vertices.append(Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME))
		previous = now
		if not benchmark and frame%stride==0:
			var image = main.get_viewport().get_texture().get_image()
			if image.get_size()!=Vector2i(1920,1080):
				push_error("Capture must be native 1080p; do not upscale.")
				main.get_tree().quit(1)
				return
			if argument("--format")=="jpg":
				image.save_jpg(destination.path_join("frame-%04d.jpg" % frame),0.96)
				if frame in [0,30,120,300]: image.save_png(destination.path_join("frame-%04d.png" % frame))
			else: image.save_png(destination.path_join("frame-%04d.png" % frame))
		await main.get_tree().process_frame
	var report = {"mode":"battle-benchmark" if benchmark else "deterministic-capture-not-a-benchmark",
		"engine":Engine.get_version_info().string, "os":OS.get_name(),
		"adapter":RenderingServer.get_video_adapter_name(), "renderer":RenderingServer.get_current_rendering_method(),
		"driver":RenderingServer.get_current_rendering_driver_name(), "resolution":[1920,1080],
		"preset":argument("--preset","balanced"), "venue":stage.venue_id,
		"model_smoothing":"original" if "--original-models" in OS.get_cmdline_user_args() else "preset",
		"frames":frames, "step_seconds":"real-render-delta" if benchmark else STEP,
		"sequence":"populated / empty / intro / entrance / attack / victory / empty" if camera_tour else "Poké Ball release / 300-damage knockout / recall" if transfers else "imported clip: "+clip if not clip.is_empty() else ("eight venue material previews" if gallery else ("imported animation study" if study else "idle / "+argument("--first-move","Explosive Vortex")+" / Twin Cannons / idle")),
		"first_move":argument("--first-move","Explosive Vortex"),"forced_capture_draw":"--force-draw" in OS.get_cmdline_user_args() and not benchmark,
		"camera":"world-detail" if world_study else "architecture-detail" if architecture else ("locked" if "--locked-camera" in OS.get_cmdline_user_args() else "production-choreography"),"fps_cap":Engine.max_fps,
		"device_verification":"Match adapter/host evidence; the fixture does not infer a hardware model.", "lighting":"previous-shipped" if "--legacy-lighting" in OS.get_cmdline_user_args() else "balanced-colour", "warmup_frames":loop_frames if benchmark else 0}
	if benchmark:
		var total = 0.0
		for sample in samples: total += sample
		report.merge({"samples":samples.size(),"mean_ms":total/maxi(1,samples.size()),
			"p50_ms":percentile(samples,0.5),"p95_ms":percentile(samples,0.95),"p99_ms":percentile(samples,0.99),
			"draw_calls_p95":percentile(calls,0.95),"primitives_p95":percentile(vertices,0.95),
			"vsync":DisplayServer.window_get_vsync_mode(),"note":"Render-loop wall times, not GPU timer queries. Verify BC-250 separately."})
		var csv = FileAccess.open(destination.path_join("frametimes.csv"),FileAccess.WRITE)
		csv.store_line("frame,milliseconds,draw_calls,primitives")
		for i in range(samples.size()): csv.store_line("%d,%.4f,%d,%d" % [i,samples[i],calls[i],vertices[i]])
	var output = FileAccess.open(destination.path_join("report.json"),FileAccess.WRITE)
	report["fighters"] = stage.fighters.values().map(func(f): return {"species":f.name,"calibrated_height":f.height,"uniform_scale":f.fit.scale.x})
	output.store_string(JSON.stringify(report,"\t")+"\n")
	print("NATIVE_SEQUENCE_OK ",JSON.stringify(report))
	main.shutdown()
