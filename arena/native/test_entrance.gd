extends SceneTree

# Isolated native geometry/audio regression; never connects to the live room.
# godot --headless --path arena/native --script res://test_entrance.gd
func _initialize():
	create_timer(30).timeout.connect(func():
		push_error("Entrance/audio regression timed out")
		quit(1))
	call_deferred("run")

func run():
	var scene = Node3D.new()
	root.add_child(scene)
	var fx = load("res://effects.gd").new()
	scene.add_child(fx)
	fx.set_process(false)
	fx.send_out(Vector3.ZERO)
	var body_bounds = AABB()
	var shells = 0
	for child in fx.ball.find_children("*","MeshInstance3D",true,false):
		if child.mesh is SphereMesh:
			var local = fx.ball.global_transform.affine_inverse()*child.global_transform
			var box = local*child.get_aabb()
			body_bounds = box if shells==0 else body_bounds.merge(box)
			shells += 1
	assert(shells==2)
	assert(body_bounds.size.distance_to(Vector3.ONE*0.64)<0.003,"Closed Poké Ball must be spherical")
	for step in range(10):
		fx._process(0.1)
		assert(fx.ball.scale.is_equal_approx(Vector3.ONE))
		assert(fx.ball_lid.scale.is_equal_approx(Vector3.ONE))
	assert(fx.ball_lid.rotation.x < -1.6,"Lid must open on its rear hinge")
	fx._process(0.2)
	assert(not fx.ball.visible)

	var audio = load("res://audio.gd").new()
	scene.add_child(audio)
	audio.set_volumes(0.3,0.7)
	assert(audio.cry_species.size()==151)
	assert(int(audio.cry_species.Charmander)==4 and int(audio.cry_species.Pikachu)==25)
	var longest = 0.0
	for pokemon in audio.cry_species:
		var sample = audio.stream("cries/"+str(int(audio.cry_species[pokemon])))
		assert(sample!=null,"Missing anime voice: "+pokemon)
		assert(sample.get_length()>0.1 and sample.get_length()<12,"Invalid voice duration: "+pokemon)
		longest = maxf(longest,sample.get_length())
	var cue = {"kind":"entrance","duration":1800,"card":{"name":"Charmander"}}
	audio.play_cue(cue)
	await create_timer(0.2).timeout
	assert(not audio.cry_player.playing,"Voice must wait for the Pokémon to emerge")
	await create_timer(0.95).timeout
	assert(audio.cry_player.playing and audio.cry_player.stream==audio.stream("cries/4"))
	assert(audio.music_duck<0.5 and audio.cry_player.pitch_scale==1.0)
	audio.cancel()
	assert(not audio.cry_player.playing)
	audio.play_cue(cue)
	audio.cancel()
	await create_timer(1.1).timeout
	assert(not audio.cry_player.playing,"Cancelled entrance must not speak later")
	assert(is_equal_approx(audio.music_duck,1.0))
	audio.set_volumes(0.3,0.0)
	audio.cry("Pikachu")
	assert(not audio.cry_player.playing,"Effects mute must silence voices")
	audio.set_volumes(0.3,0.7)
	audio.play_cue({"kind":"entrance","duration":650,"card":{"name":"Pikachu"}})
	await create_timer(0.6).timeout
	assert(audio.cry_player.playing and audio.cry_player.stream==audio.stream("cries/25"))
	audio.cancel()
	audio.play_cue({"kind":"evolve","duration":1500,"slot":0,"card":{"name":"Charmeleon"}})
	await create_timer(0.9).timeout
	assert(audio.cry_player.playing and audio.cry_player.stream==audio.stream("cries/5"))
	audio.cancel()
	var attack = {"kind":"attack","duration":2500,"target":2,"damage":20,"profile":{"sound":"fire"},"before":{"players":[{"id":1,"active":{"card":{"name":"Charmander"}}},{"id":2,"active":{"card":{"name":"Squirtle"}}}]}}
	audio.play_cue(attack)
	assert(not audio.hurt_player.playing,"Attack announcement must not play an early hurt reaction")
	audio.attack_release(attack)
	audio.attack_impact(attack)
	assert(audio.hurt_player.playing and not audio.cry_player.playing and audio.hurt_player.stream==audio.stream("reactions/small-1"),"The defender must react to damage")
	audio.cancel()
	attack.damage = 0
	audio.play_cue(attack)
	audio.attack_release(attack)
	audio.attack_impact(attack)
	assert(not audio.hurt_player.playing and not audio.cry_player.playing,"Prevented damage must not trigger a hurt voice")
	audio.cancel()
	attack.damage = null
	attack.knockedOut = true
	audio.play_cue(attack)
	assert(not audio.hurt_player.playing,"Attack announcement must not play an early hurt reaction")
	audio.attack_release(attack)
	audio.attack_impact(attack)
	assert(audio.hurt_player.playing and not audio.cry_player.playing and audio.hurt_player.stream==audio.stream("reactions/small-2"),"A knockout uses the pre-hit defender")
	audio.cancel()
	assert(not audio.hurt_player.playing)
	assert(audio.reaction_size("Charmander")=="small")
	assert(audio.reaction_size("Charmeleon")=="medium")
	assert(audio.reaction_size("Charizard")=="large")
	for size in ["small","medium","large"]:
		for number in [1,2]:
			var reaction = audio.stream("reactions/"+size+"-"+str(number))
			assert(reaction and reaction.get_length()>0.1 and reaction.get_length()<0.9)
	audio.play_cue(attack)
	audio.cancel()
	await create_timer(1.1).timeout
	assert(not audio.hurt_player.playing,"Cancelled attacks must not react later")
	audio.set_volumes(0.3,0.0)
	audio.hurt("Charizard")
	assert(not audio.hurt_player.playing,"Effects mute includes hurt reactions")
	audio.set_volumes(0.3,0.7)
	audio.hurt("Charizard")
	assert(audio.hurt_player.stream==audio.stream("reactions/large-1"))
	await create_timer(1.1).timeout
	assert(not audio.hurt_player.playing and is_equal_approx(audio.music_duck,1.0))
	audio.cry("Pikachu")
	await create_timer(audio.cry_player.stream.get_length()+0.3).timeout
	assert(not audio.cry_player.playing and is_equal_approx(audio.music_duck,1.0))
	print("ENTRANCE_TEST_OK spherical_shells=",shells," voices=",audio.cry_species.size()," timing=ready cancellation=ready mute=ready reduced_motion=ready evolution=ready hurt_reactions=6 longest_voice=",longest)
	audio.stop_all()
	fx.clear()
	await process_frame
	await create_timer(0.2).timeout
	quit()
