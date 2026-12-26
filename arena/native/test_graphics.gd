extends SceneTree
## Offline presentation regressions. No main scene, bridge, database or settings writes.
var failures = 0
func check(value: bool, message: String):
	if not value:
		failures += 1
		push_error(message)
func _initialize():
	create_timer(40).timeout.connect(func(): quit(1))
	call_deferred("run")
func run():
	var config = ConfigFile.new()
	var settings = preload("res://graphics_settings.gd")
	check(settings.migrate(config)=="balanced","New installations use Balanced/Compatibility")
	config.set_value("display","low",true)
	check(settings.migrate(config)=="performance","Existing Low Graphics preference must migrate")
	config.set_value("display","quality","cinematic")
	check(settings.migrate(config)=="cinematic","An explicit preset wins over legacy low")
	var stage = preload("res://stadium.gd").new()
	stage.asset_root = OS.get_environment("ARENA_ASSETS")
	root.add_child(stage)
	stage.set_process(false)
	stage.fx.set_process(false)
	stage.scenery.set_process(false)
	var fixture = JSON.parse_string(FileAccess.get_file_as_string("res://fixtures/charizard-blastoise.json"))
	var snapshot = JSON.stringify(fixture)
	stage.sync_game(fixture.game)
	await process_frame
	var player = stage.fighters[1].animation
	player.seek(0.8,true)
	stage.play(stage.fighters[1],"idle")
	check(is_equal_approx(player.current_animation_position,0.8),"State refresh must not restart idle animation")
	for preset in settings.PRESETS:
		stage.set_quality(preset)
		check(stage.key_light.shadow_enabled==(preset!="performance"),"Performance must remove shadow-map cost")
		check(stage.fighters[1].node.get_child_count()==2,"Contact shadow remains available in every preset")
		if RenderingServer.get_current_rendering_method()!="forward_plus":
			check(not stage.environment.volumetric_fog_enabled and not stage.environment.ssr_enabled,"Compatibility must not enable Forward+ effects")
	var profile = {}
	for item in JSON.parse_string(FileAccess.get_file_as_string("res://profiles.json")):
		if item.name=="Twin Cannons": profile=item
	var cue = {"kind":"attack","title":"Twin Cannons","player":2,"target":1,"duration":2500,"damage":90,"profile":profile,"before":fixture.game,"after":fixture.game}
	stage.set_quality("balanced")
	stage.begin(cue)
	var previous = Vector3.ZERO
	for frame in range(150):
		stage._process(1.0/60.0)
		stage.fx._process(1.0/60.0)
		if frame>0: check(stage.camera.position.distance_to(previous)<0.3,"Attack camera must not jump across the centreline")
		previous = stage.camera.position
	check(cue.duration==2500 and JSON.stringify(fixture)==snapshot,"Graphics must not alter authoritative timing or state")
	var reused_root = stage.fx.effect_root
	stage.finish()
	check(not reused_root.visible and stage.fx.pieces.is_empty(),"Completed effects must stop rendering and processing")
	stage.begin(cue)
	check(stage.fx.effect_root==reused_root and stage.fx.elapsed==0.0,"Repeated attacks must reuse resources and restart their timeline")
	stage.finish()
	var blocked = cue.duplicate()
	blocked.damage = 0
	stage.begin(blocked)
	stage._process(1.0)
	check(is_zero_approx(stage.fighters[1].node.rotation.z),"Prevented damage must not produce defender recoil")
	stage.finish()
	for i in range(12):
		stage.fx.begin("cache-check-"+str(i),Vector3(-4,2,0),Vector3(4,2,0),{"family":"impact","count":1,"seed":i},false)
		stage.fx.clear()
	check(stage.fx.cached_attacks.size()==8,"Attack cache must stay bounded across different moves")
	for cached in stage.fx.cached_attacks.values():
		check(not cached.root.visible,"Cancelled cached attacks must remain hidden")
	stage.reduced = true
	stage.begin(cue)
	stage._process(0.1)
	var camera = stage.camera.transform
	stage._process(1.0)
	check(stage.camera.transform.is_equal_approx(camera),"Reduced motion must keep the camera still")
	check(stage.fx.light==null,"Reduced motion must suppress the dynamic attack flash")
	for venue in stage.scenery.locations:
		stage.set_location(venue.id)
		stage.scenery.reduced = true
		stage.scenery._process(0.1)
		for material in stage.scenery.wind_materials+stage.scenery.water_materials:
			check(float(material.get_shader_parameter("motion"))==0.0,"Reduced motion must freeze venue shaders")
		await process_frame
	stage.finish()
	stage.queue_free()
	await process_frame
	print("NATIVE_GRAPHICS_TEST_OK failures=",failures," migration/presets/idle/camera/accessibility/state=checked")
	quit(1 if failures else 0)
