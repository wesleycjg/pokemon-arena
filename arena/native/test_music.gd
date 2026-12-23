extends SceneTree
func _initialize():
	call_deferred("check")
func check():
	var audio = load("res://audio.gd").new()
	root.add_child(audio)
	audio.set_volumes(0.3,0.0)
	assert(audio.current_music=="lobby")
	var songs = []
	for i in range(3):
		songs.append(audio.current_song)
		assert(audio.music_player.stream.get_length()>10)
		assert(not audio.music_player.stream.loop)
		audio.music_player.play(audio.music_player.stream.get_length()-0.08)
		await audio.music_player.finished
	assert(songs==["lobby-2","lobby-3","lobby"])
	assert(audio.current_song=="lobby-2")
	audio.set_scene(true,false)
	assert(audio.current_song=="battle" and audio.music_player.stream.loop)
	audio.set_scene(false,false)
	assert(audio.current_song=="lobby-3")
	audio.set_volumes(0.0,0.0)
	assert(audio.music_player.volume_db<=-70)
	audio.stop_all()
	assert(not audio.music_player.playing)
	print("NATIVE_MUSIC_OK playlist=3 repeat=off battle=separate mute=ready")
	await create_timer(0.2).timeout
	audio.queue_free()
	await process_frame
	await process_frame
	quit()
