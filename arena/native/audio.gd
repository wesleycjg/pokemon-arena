extends Node
var attack_armed = false
var attack_released = false
var attack_hit = false


var music_player: AudioStreamPlayer
var cry_player: AudioStreamPlayer
var hurt_player: AudioStreamPlayer
var reaction_counts = {}
var species_heights = JSON.parse_string(FileAccess.get_file_as_string("res://species.json"))
var cry_species = {}
var music_duck = 1.0
var duck_tween: Tween
var effects = []
var streams = {}
var music_volume = 0.3
var effect_volume = 0.7
var current_music = ""
var current_song = ""
var lobby_tracks = ["lobby-2","lobby-3","lobby"]
var lobby_index = 0
var music_fade = 1.0
var music_tween: Tween
var generation = 0

func _ready():
	music_player = AudioStreamPlayer.new()
	add_child(music_player)
	music_player.finished.connect(func():
		if current_music=="lobby": play_lobby_track())
	cry_player = AudioStreamPlayer.new()
	add_child(cry_player)
	cry_player.finished.connect(refresh_voice_duck)
	hurt_player = AudioStreamPlayer.new()
	add_child(hurt_player)
	hurt_player.finished.connect(refresh_voice_duck)
	var cry_index = "res://assets/cries/index.json"
	if FileAccess.file_exists(cry_index):
		cry_species = JSON.parse_string(FileAccess.get_file_as_string(cry_index))
	for i in range(10):
		var player = AudioStreamPlayer.new()
		add_child(player)
		effects.append(player)
	set_scene(false,false)

func stream(key: String):
	if streams.has(key): return streams[key]
	var file = "res://assets/"+key+".ogg"
	if not ResourceLoader.exists(file): return null
	streams[key] = load(file)
	return streams[key]

func set_volumes(music: float, sounds: float):
	music_volume = music
	effect_volume = sounds
	set_music_duck(music_duck)
	cry_player.volume_db = linear_to_db(maxf(0.0001,sounds*0.85))
	hurt_player.volume_db = linear_to_db(maxf(0.0001,sounds*0.8))
	if sounds<=0:
		cry_player.stop()
		hurt_player.stop()
		duck_music(1.0)
	for p in effects: p.volume_db = linear_to_db(maxf(0.0001,sounds*0.65))

func set_music_duck(value: float):
	music_duck = value
	music_player.volume_db = linear_to_db(maxf(0.0001,music_volume*0.6*value*music_fade))

func duck_music(value: float):
	if duck_tween: duck_tween.kill()
	duck_tween = create_tween()
	duck_tween.tween_method(set_music_duck,music_duck,value,0.15)

func cry(pokemon: String):
	if effect_volume<=0 or not cry_species.has(pokemon): return
	var sample = stream("cries/"+str(int(cry_species[pokemon])))
	if not sample: return
	cry_player.stream = sample
	cry_player.pitch_scale = 1.0
	cry_player.play()
	duck_music(0.4)

func refresh_voice_duck():
	duck_music(0.4 if cry_player.playing else 0.65 if hurt_player.playing else 1.0)

func reaction_size(pokemon: String) -> String:
	var height = float(species_heights.get(pokemon,1.0))
	return "small" if height<0.8 else "medium" if height<1.5 else "large"

func hurt(pokemon: String):
	if effect_volume<=0: return
	var count = int(reaction_counts.get(pokemon,0))
	var sample = stream("reactions/"+reaction_size(pokemon)+"-"+str(count%2+1))
	if not sample: return
	reaction_counts[pokemon] = count+1
	hurt_player.stream = sample
	hurt_player.pitch_scale = 0.98+float(abs(pokemon.hash())%7)*0.007
	hurt_player.play()
	refresh_voice_duck()

func set_scene(battle: bool, finished: bool):
	var key = "victory" if finished else "battle" if battle else "lobby"
	if key == current_music: return
	current_music = key
	if key=="lobby": play_lobby_track()
	else: play_music(key,true)

func play_lobby_track():
	var key = str(lobby_tracks[lobby_index])
	lobby_index = (lobby_index+1)%lobby_tracks.size()
	play_music(key,false)

func play_music(key: String, repeat: bool):
	var song = stream(key)
	if not song: return
	current_song = key
	song.loop = repeat
	music_player.stream = song
	if music_tween: music_tween.kill()
	set_music_fade(0.0)
	music_player.play()
	music_tween = create_tween()
	music_tween.tween_method(set_music_fade,0.0,1.0,0.65)

func set_music_fade(value: float):
	music_fade = value
	set_music_duck(music_duck)

func _process(_delta):
	if current_music=="lobby" and music_player.playing and music_player.stream:
		var remaining = music_player.stream.get_length()-music_player.get_playback_position()
		if remaining<0.8: set_music_fade(clampf(remaining/0.8,0.0,1.0))

func sound(key: String, pitch=1.0):
	if effect_volume<=0: return
	var sample = stream(key)
	if not sample: return
	var player = effects[0]
	for p in effects:
		if not p.playing:
			player = p
			break
	player.stream = sample
	player.pitch_scale = pitch
	player.play()

func cancel():
	attack_armed = false
	generation += 1
	for p in effects: p.stop()
	cry_player.stop()
	hurt_player.stop()
	duck_music(1.0)

func stop_all():
	cancel()
	if duck_tween: duck_tween.kill()
	if music_tween: music_tween.kill()
	music_player.stop()
	music_player.stream = null
	cry_player.stream = null
	hurt_player.stream = null
	for p in effects: p.stream = null
	streams.clear()

func play_cue(cue: Dictionary):
	attack_armed = cue.kind=="attack" and not preload("res://move_presentation.gd").is_support(cue)
	attack_released = false
	attack_hit = false
	generation += 1
	var token = generation
	match str(cue.kind):
		"attack":
			if preload("res://move_presentation.gd").is_support(cue):
				sound("card",1.0)
				return
			stream("wind");stream("impact");stream(str(cue.get("profile",{}).get("sound","impact")))
			for defender in cue.get("before",{}).get("players",[]):
				if int(defender.id)==int(cue.get("target",-1)):
					var card=defender.get("active",{}).get("card")
					if card:
						var size=reaction_size(str(card.get("species",card.name)))
						stream("reactions/"+size+"-1");stream("reactions/"+size+"-2")
			# Attack audio is dispatched by the stadium at release/contact, not timers.
			return
		"trainer": sound("card",0.85)
		"draw":
			for n in range(int(cue.get("count",1))):
				if token!=generation: return
				sound("card",1.0+n*0.02)
				await get_tree().create_timer(0.16).timeout
		"entrance":
			sound("wind")
			await get_tree().create_timer(minf(0.82,float(cue.duration)/2000)).timeout
			if token==generation: sound("magic",1.25)
			await get_tree().create_timer(0.12).timeout
			if token==generation: cry(str(cue.get("card",{}).get("species",cue.get("card",{}).get("name",""))))
		"evolve":
			sound("magic",1.15)
			await get_tree().create_timer(float(cue.duration)/2000.0).timeout
			if token==generation and int(cue.get("slot",0))==0:
				cry(str(cue.get("card",{}).get("species",cue.get("card",{}).get("name",""))))
		"energy": sound("magic",1.15)
		"knockout": sound("earth",0.8)

func attack_release(cue: Dictionary):
	if not attack_armed or attack_released: return
	attack_released = true
	var profile = cue.get("profile",{})
	if preload("res://attack_timing.gd").is_contact(cue): sound("wind",1.25)
	else: sound(str(profile.get("sound","impact")),float(profile.get("pitch",1)))

func attack_impact(cue: Dictionary):
	if not attack_armed or attack_hit: return
	attack_hit = true
	var profile = cue.get("profile",{})
	if preload("res://attack_timing.gd").is_contact(cue): sound(str(profile.get("sound","impact")),float(profile.get("pitch",1)))
	elif str(profile.get("family","")) not in ["status","heal","drain"]: sound("impact",0.8)
	if preload("res://attack_timing.gd").damaged(cue):
		for defender in cue.get("before",{}).get("players",[]):
			if int(defender.id)==int(cue.get("target",-1)):
				var card = defender.get("active",{}).get("card")
				if card: hurt(str(card.get("species",card.name)))
