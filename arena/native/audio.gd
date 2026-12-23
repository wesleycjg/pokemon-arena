extends Node

var music_player: AudioStreamPlayer
var cry_player: AudioStreamPlayer
var cry_species = {}
var music_duck = 1.0
var duck_tween: Tween
var effects = []
var streams = {}
var music_volume = 0.3
var effect_volume = 0.7
var current_music = ""
var generation = 0

func _ready():
	music_player = AudioStreamPlayer.new()
	add_child(music_player)
	cry_player = AudioStreamPlayer.new()
	add_child(cry_player)
	cry_player.finished.connect(func(): duck_music(1.0))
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
	if sounds<=0:
		cry_player.stop()
		duck_music(1.0)
	for p in effects: p.volume_db = linear_to_db(maxf(0.0001,sounds*0.65))

func set_music_duck(value: float):
	music_duck = value
	music_player.volume_db = linear_to_db(maxf(0.0001,music_volume*0.6*value))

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

func set_scene(battle: bool, finished: bool):
	var key = "victory" if finished else "battle" if battle else "lobby"
	if key == current_music: return
	current_music = key
	var song = stream(key)
	if not song: return
	song.loop = true
	music_player.stream = song
	music_player.play()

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
	generation += 1
	for p in effects: p.stop()
	cry_player.stop()
	duck_music(1.0)

func stop_all():
	cancel()
	if duck_tween: duck_tween.kill()
	music_player.stop()
	music_player.stream = null
	cry_player.stream = null
	for p in effects: p.stream = null
	streams.clear()

func play_cue(cue: Dictionary):
	generation += 1
	var token = generation
	match str(cue.kind):
		"attack":
			var profile = cue.get("profile",{})
			sound(str(profile.get("sound","impact")),float(profile.get("pitch",1)))
			await get_tree().create_timer(minf(0.75,float(cue.duration)/2000)).timeout
			if token==generation and str(profile.get("family","")) not in ["status","heal","drain"]: sound("impact",0.8)
			# Use the defender from the pre-hit board, including a Pokémon that
			# has already been removed from the latest state by a knockout.
			await get_tree().create_timer(0.18).timeout
			var damage = cue.get("damage")
			var hurt = cue.get("knockedOut",false) or ((damage is float or damage is int) and damage>0)
			if token==generation and hurt:
				for defender in cue.get("before",{}).get("players",[]):
					if int(defender.id)==int(cue.get("target",-1)):
						var card = defender.get("active",{}).get("card")
						if card: cry(str(card.name))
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
			if token==generation: cry(str(cue.get("card",{}).get("name","")))
		"evolve":
			sound("magic",1.15)
			await get_tree().create_timer(float(cue.duration)/2000.0).timeout
			if token==generation and int(cue.get("slot",0))==0:
				cry(str(cue.get("card",{}).get("name","")))
		"energy": sound("magic",1.15)
		"knockout": sound("earth",0.8)
