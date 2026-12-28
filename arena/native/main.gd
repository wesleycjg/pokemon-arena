extends Node3D

var stadium
var hud
var audio
var socket = WebSocketPeer.new()
var last_attempt = -5.0
var was_open = false
var room = {}
var queue = []
var cue = {}
var cue_end = 0.0
var menu: PanelContainer
var arena_theme = preload("res://arena_theme.gd").create()
var settings = ConfigFile.new()
var music = 0.3
var sound = 0.7
var reduced = false
var express = false
var low = false
var graphics_quality = "balanced"
var frame_limit = 60
var asset_root = ""
var testing = false
var closing = false
var venue_mode = "tour"
var venues = JSON.parse_string(FileAccess.get_file_as_string("res://kanto_locations.json"))
var venue_rotation = preload("res://venue_rotation.gd").new()

func _ready():
	# Establish fixture isolation before loading resources: a failed font/model
	# import must never let a capture attempt connect to the live bridge.
	for arg in OS.get_cmdline_user_args():
		if arg=="--self-test" or arg.begins_with("--capture="): testing=true
	get_tree().auto_accept_quit = false
	asset_root = OS.get_environment("ARENA_ASSETS")
	if asset_root.is_empty(): asset_root = OS.get_executable_path().get_base_dir().path_join("../arena/public").simplify_path()
	settings.load("user://settings.cfg")
	music = settings.get_value("audio","music",0.3)
	sound = settings.get_value("audio","sound",0.7)
	reduced = settings.get_value("display","reduced",false)
	express = settings.get_value("display","express",false)
	low = settings.get_value("display","low",false)
	graphics_quality = preload("res://graphics_settings.gd").migrate(settings)
	frame_limit = 30 if int(settings.get_value("display","frame_limit",60))==30 else 60
	Engine.max_fps = frame_limit
	venue_mode = settings.get_value("display","venue","tour")
	venue_rotation.restore(settings.get_value("display","tour",{}))
	stadium = load("res://stadium.gd").new()
	stadium.asset_root = asset_root
	stadium.reduced = reduced or express
	stadium.quality_low = low
	add_child(stadium)
	stadium.set_quality(graphics_quality)
	stadium.sync_game(null)
	var canvas = CanvasLayer.new()
	add_child(canvas)
	hud = load("res://hud.gd").new()
	hud.asset_root = asset_root
	hud.stadium = stadium
	hud.reduced = reduced or express
	canvas.add_child(hud)
	apply_venue()
	audio = load("res://audio.gd").new()
	add_child(audio)
	audio.set_volumes(music,sound)
	stadium.attack_released.connect(audio.attack_release)
	stadium.attack_impacted.connect(audio.attack_impact)
	build_menu(canvas)
	var button = Button.new()
	button.text = "MENU  ☰"
	button.theme = arena_theme
	button.position = Vector2(35,1018)
	button.size = Vector2(150,45)
	button.add_theme_font_size_override("font_size",19)
	button.pressed.connect(toggle_menu)
	canvas.add_child(button)
	for arg in OS.get_cmdline_user_args():
		if arg == "--self-test":
			testing = true
			call_deferred("self_test")
		if arg.begins_with("--capture="):
			testing = true
			call_deferred("capture",arg.trim_prefix("--capture="))

func save_settings():
	settings.set_value("audio","music",music)
	settings.set_value("audio","sound",sound)
	settings.set_value("display","reduced",reduced)
	settings.set_value("display","express",express)
	settings.set_value("display","low",low)
	settings.set_value("display","quality",graphics_quality)
	settings.set_value("display","frame_limit",frame_limit)
	settings.set_value("display","venue",venue_mode)
	settings.save("user://settings.cfg")
	audio.set_volumes(music,sound)
	stadium.reduced = reduced or express
	hud.reduced = reduced or express
	stadium.set_quality(graphics_quality)
	Engine.max_fps = frame_limit
	apply_venue()

func apply_venue():
	var chosen = venues[int(venue_rotation.state.index)]
	if venue_mode!="tour":
		for venue in venues:
			if venue.id==venue_mode: chosen=venue
	var challenge = room.get("challenge")
	if challenge:
		for venue in venues:
			if venue.id==challenge.get("venue"): chosen=venue
	stadium.set_location(str(chosen.id))
	hud.venue_name = str(chosen.name)
	hud.venue_caption = "KANTO TOUR · %02d / %02d" % [int(venue_rotation.state.index)+1,venues.size()] if venue_mode=="tour" else "KANTO · "+str(chosen.subtitle).to_upper()
	if challenge: hud.venue_caption = str(challenge.badge).to_upper()+" BADGE CHALLENGE · "+str(challenge.leader).to_upper()
	if room.get("series"): hud.venue_caption = "LIVING ROOM LEAGUE · FIRST TO TWO WINS"
	if room.get("testDeck"): hud.venue_caption = "LOAN-DECK PRACTICE · NO BADGES OR RECORDS"
	hud.queue_redraw()

func build_menu(canvas):
	menu = PanelContainer.new()
	menu.theme = arena_theme
	menu.position = Vector2(610,60)
	menu.size = Vector2(700,960)
	var style = preload("res://cut_box.gd").new()
	style.fill = Color("183b52fc")
	style.dotted = true
	style.margins(36)
	menu.add_theme_stylebox_override("panel",style)
	var list = VBoxContainer.new()
	list.add_theme_constant_override("separation",16)
	menu.add_child(list)
	var title = Label.new()
	title.text = "Your stadium. Your way."
	title.add_theme_font_override("font",load("res://assets/fonts/BaiJamjuree-BoldItalic.ttf"))
	title.add_theme_color_override("font_color",Color("f5f81c"))
	title.add_theme_font_size_override("font_size",29)
	list.add_child(title)
	var venue_label = Label.new()
	venue_label.text = "Arena scenery"
	venue_label.add_theme_font_size_override("font_size",22)
	list.add_child(venue_label)
	var venue_picker = OptionButton.new()
	venue_picker.add_item("Kanto tour · new scenery each match")
	for i in range(venues.size()):
		venue_picker.add_item(venues[i].name)
		if venues[i].id==venue_mode: venue_picker.select(i+1)
	venue_picker.custom_minimum_size.y = 44
	venue_picker.add_theme_font_size_override("font_size",21)
	venue_picker.item_selected.connect(func(index):
		venue_mode = "tour" if index==0 else str(venues[index-1].id)
		save_settings())
	list.add_child(venue_picker)
	for item in [["Music",music],["Effects & Pokémon cries",sound]]:
		var label = Label.new()
		label.text = item[0]
		label.add_theme_font_size_override("font_size",22)
		list.add_child(label)
		var slider = HSlider.new()
		slider.max_value = 1.0
		slider.step = 0.05
		slider.value = item[1]
		slider.custom_minimum_size.y = 35
		var key = item[0]
		slider.value_changed.connect(func(value):
			if key == "Music": music = value
			else: sound = value
			save_settings())
		list.add_child(slider)
	var graphics_picker = OptionButton.new()
	for name in ["Performance · lighter effects", "Balanced · recommended", "Cinematic · richer lighting"]: graphics_picker.add_item(name)
	graphics_picker.select(["performance","balanced","cinematic"].find(graphics_quality))
	graphics_picker.custom_minimum_size.y = 44
	graphics_picker.item_selected.connect(func(index):
		graphics_quality = ["performance","balanced","cinematic"][index]
		low = graphics_quality=="performance"
		save_settings())
	list.add_child(graphics_picker)
	var pacing = OptionButton.new()
	pacing.add_item("Frame target · 60 fps")
	pacing.add_item("Frame target · 30 fps")
	pacing.select(1 if frame_limit==30 else 0)
	pacing.item_selected.connect(func(index):
		frame_limit = 30 if index==1 else 60
		save_settings())
	list.add_child(pacing)
	for item in [["Reduce motion",reduced],["Express · faster effects",express]]:
		var check = CheckButton.new()
		check.text = item[0]
		check.button_pressed = item[1]
		check.add_theme_font_size_override("font_size",22)
		var key = item[0]
		check.toggled.connect(func(value):
			if key == "Reduce motion": reduced = value
			elif key == "Express · faster effects": express = value
			save_settings())
		list.add_child(check)
	for item in ["Resume arena","Full screen / window","Return to Steam"]:
		var button = Button.new()
		button.text = item
		button.custom_minimum_size.y = 50
		button.add_theme_font_size_override("font_size",22)
		var action = item
		button.pressed.connect(func():
			if action == "Resume arena": toggle_menu()
			elif action == "Full screen / window": DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED if DisplayServer.window_get_mode()==DisplayServer.WINDOW_MODE_FULLSCREEN else DisplayServer.WINDOW_MODE_FULLSCREEN)
			else: shutdown())
		list.add_child(button)
	canvas.add_child(menu)
	menu.hide()

func toggle_menu():
	menu.visible = not menu.visible
	if menu.visible:
		var slider = menu.find_children("*","HSlider",true,false)
		if slider.size(): slider[0].grab_focus()

func _unhandled_input(event):
	if event.is_action_pressed("ui_cancel") or (event is InputEventJoypadButton and event.pressed and event.button_index == JOY_BUTTON_START):
		toggle_menu()
		get_viewport().set_input_as_handled()

func _notification(what):
	if what == NOTIFICATION_WM_CLOSE_REQUEST: shutdown()

func shutdown():
	if closing: return
	closing = true
	audio.stop_all()
	socket.close()
	# Allow the audio driver to release its last mixed buffer before exit.
	await get_tree().create_timer(maxf(0.25,AudioServer.get_output_latency()+0.1)).timeout
	get_tree().quit()

func _process(_delta):
	if testing or closing: return
	var now = Time.get_ticks_msec()/1000.0
	socket.poll()
	var state = socket.get_ready_state()
	if state == WebSocketPeer.STATE_OPEN:
		was_open = true
		while socket.get_available_packet_count():
			var value = JSON.parse_string(socket.get_packet().get_string_from_utf8())
			if value is Dictionary: receive(value)
	elif state == WebSocketPeer.STATE_CLOSED:
		if was_open:
			was_open = false
			hud.connected = false
			queue.clear()
			cue = {}
			stadium.finish()
			audio.cancel()
			hud.cue = {}
			hud.queue_redraw()
		if now-last_attempt > 2:
			last_attempt = now
			socket = WebSocketPeer.new()
			# Late-game discards plus before/after animation snapshots exceed 64 KiB.
			socket.inbound_buffer_size = 4*1024*1024
			socket.max_queued_packets = 64
			socket.heartbeat_interval = 10
			socket.connect_to_url("ws://127.0.0.1:3001")
	if not cue.is_empty() and now >= cue_end:
		cue = {}
		stadium.finish()
		start_next()

func receive(value: Dictionary):
	match value.get("type", ""):
		"connection":
			hud.connected = value.connected
			hud.queue_redraw()
		"qr": hud.load_qr(value.png)
		"state":
			var previous_game = room.get("game")
			room = value.room
			if venue_rotation.observe(str(room.code),room.get("game")):
				settings.set_value("display","tour",venue_rotation.state)
				settings.save("user://settings.cfg")
			apply_venue()
			hud.room = room
			hud.info = value.get("info",{})
			if not str(value.get("qr", "")).is_empty(): hud.load_qr(value.qr)
			if value.get("reset",false):
				queue.clear()
				cue = {}
				stadium.finish()
				audio.cancel()
				hud.cue = {}
			else:
				queue.append_array(value.get("cues",[]))
				if queue.size()>10: queue = queue.filter(func(c): return c.kind in ["attack","knockout","trainer","draw","result"])
			if (previous_game == null or previous_game.phase != "SETUP") and room.get("game") and room.game.phase == "SETUP":
				var names = []
				for p in room.game.players: names.append(str(p.name))
				queue.push_front({"kind":"intro","title":"  VS  ".join(names),"before":room.game,"after":room.game,"duration":1100})
			if queue.size()>16: queue = [queue[0]]+queue.slice(queue.size()-15)
			if cue.is_empty(): start_next()

func presentation_duration(duration):
	return minf(float(duration),450) if reduced else minf(float(duration),750) if express else float(duration)

func start_next():
	if queue.is_empty():
		stadium.sync_game(room.get("game"))
		audio.set_scene(room.get("game")!=null,room.get("game")!=null and room.game.phase=="FINISHED")
		hud.show_game(room.get("game"))
		hud.cue = {}
		return
	cue = queue.pop_front()
	cue.duration = presentation_duration(cue.duration)
	stadium.begin(cue)
	var now = Time.get_ticks_msec()/1000.0
	cue_end = now+float(cue.duration)/1000.0
	audio.set_scene(true,cue.kind=="result")
	hud.show_game(cue.get("before"))
	hud.cue = cue
	hud.cue_time = now
	hud.queue_redraw()
	audio.play_cue(stadium.cue)
	if cue.kind=="attack":
		stadium.cue_started_msec=Time.get_ticks_msec()
		hud.cue_time=stadium.cue_started_msec/1000.0
		cue_end=hud.cue_time+float(cue.duration)/1000.0

func self_test():
	await get_tree().process_frame
	assert(stadium.camera != null)
	assert(stadium.fighters.size()==2)
	var checked = 0
	for pokemon in stadium.heights:
		var model = stadium.model_for(pokemon)
		var b = stadium.bounds(model)
		assert(b.size.y>0.01,"Missing mesh: "+pokemon)
		var scale_factor = stadium.model_scale(pokemon,b.size)
		assert(scale_factor>0 and is_finite(scale_factor),"Invalid scale: "+pokemon)
		assert(b.size.y*scale_factor<=4.81)
		assert(stadium.animation(model)!=null,"Missing animations: "+pokemon)
		model.free()
		checked += 1
		if checked%10==0: await get_tree().process_frame
	var profiles = JSON.parse_string(FileAccess.get_file_as_string("res://profiles.json"))
	for profile in profiles:
		stadium.fx.begin(profile.name,Vector3(-4,1,0),Vector3(4,1,0),profile,false)
		for frame in range(6): stadium.fx._process(0.25)
		if profile.name=="Explosive Vortex":
			assert(is_instance_valid(stadium.fx.signature_effect) and stadium.fx.signature_effect.ribbons.visible)
		else: assert(stadium.fx.pieces.size()>0)
		stadium.fx.clear()
		await get_tree().process_frame
	stadium.fx.send_out(Vector3(-4,0,0))
	stadium.fx._process(0.5)
	assert(stadium.fx.ball.position.y>1)
	assert(stadium.model_scale("Charmander",Vector3.ONE)<stadium.model_scale("Magmar",Vector3.ONE))
	assert(stadium.model_scale("Charmeleon",Vector3.ONE)<stadium.model_scale("Charizard",Vector3.ONE))
	var victory = {"phase":"FINISHED","activePlayer":1,"winner":1,"players":[{"id":1,"active":{"card":{"name":"Charizard"}}},{"id":2,"active":{"card":{"name":"Blastoise"}}}]}
	stadium.sync_game(victory)
	stadium._process(0.01)
	assert(stadium.podium.visible)
	assert(stadium.fighters[1].node.position.y > 0.4)
	stadium.sync_game(null)
	assert(not stadium.podium.visible)
	print("NATIVE_SELF_TEST_OK models="+str(checked)+" moves="+str(profiles.size())+" entrance=ready sizing=ready menu=ready renderer="+RenderingServer.get_current_rendering_method())
	stadium.fx.clear()
	stadium.model_cache.clear()
	await get_tree().process_frame
	await get_tree().process_frame
	shutdown()

func capture(file: String):
	if "--sequence" in OS.get_cmdline_user_args() or "--benchmark" in OS.get_cmdline_user_args():
		await preload("res://capture_sequence.gd").new().run(self,file)
		return
	var fixture_file = ""
	var move = ""
	var entrance_time = -1.0
	var venue = "pallet"
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--fixture="): fixture_file = arg.trim_prefix("--fixture=")
		if arg.begins_with("--move="): move = arg.trim_prefix("--move=")
		if arg.begins_with("--entrance-time="): entrance_time = float(arg.trim_prefix("--entrance-time="))
		if arg.begins_with("--venue="): venue = arg.trim_prefix("--venue=")
	stadium.set_location(venue)
	hud.venue_name = str(stadium.scenery.location.name)
	hud.venue_caption = "KANTO · "+str(stadium.scenery.location.subtitle).to_upper()
	if not fixture_file.is_empty():
		room = JSON.parse_string(FileAccess.get_file_as_string(fixture_file))
		hud.room = room
		hud.connected = true
		stadium.sync_game(room.game)
		hud.show_game(room.game)
	if not move.is_empty():
		await get_tree().create_timer(3.0).timeout
		var profiles = JSON.parse_string(FileAccess.get_file_as_string("res://profiles.json"))
		for profile in profiles:
			if profile.name==move:
				stadium.begin({"kind":"attack","title":move,"player":1,"target":2,"profile":profile,"before":room.game,"after":room.game,"duration":2500})
	await get_tree().create_timer(1.0 if not move.is_empty() else 2.5).timeout
	if "--menu-preview" in OS.get_cmdline_user_args(): menu.show()
	if entrance_time>=0:
		stadium.fx.send_out(Vector3(-4.3,0.11,0))
		stadium.fx.set_process(false)
		stadium.fx._process(entrance_time)
		if "--ball-closeup" in OS.get_cmdline_user_args():
			stadium.set_process(false)
			var at = stadium.fx.ball.position
			stadium.camera.position = at+Vector3(0,0.35,2.3)
			stadium.camera.look_at(at)
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(file)
	print("NATIVE_CAPTURE_OK "+file+" fps="+str(Engine.get_frames_per_second()))
	shutdown()
