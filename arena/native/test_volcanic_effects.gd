extends SceneTree
var failures=0
func check(value: bool,message: String):
	if not value: failures+=1; push_error(message)
func _initialize():
	create_timer(60).timeout.connect(func():quit(1))
	call_deferred("run")
func run():
	var stage=preload("res://stadium.gd").new();stage.asset_root=OS.get_environment("ARENA_ASSETS");root.add_child(stage)
	stage.set_process(false);stage.fx.set_process(false);stage.scenery.set_process(false)
	stage.set_location("cinnabar")
	var volcano=stage.scenery.volcano
	var children=volcano.get_child_count()
	for name in ["CraterLava","LavaSpill148","LavaSpill62","LavaRunoff","CooledRunoffBank"]:
		var arrays=volcano.get_node(name).mesh.surface_get_arrays(0)
		check(Array(arrays[Mesh.ARRAY_NORMAL]).all(func(n):return n.is_finite() and n.y>0),"Lava and banks face upward: "+name)
	check(volcano.get_node("LavaRunoff").get_aabb().position.y+volcano.position.y>-0.60,"Runoff stays above the highest ocean ripple")
	var seen=0
	for frame in range(2400):
		var time=frame/60.0
		volcano.advance(time,false,false)
		seen=maxi(seen,volcano.last_active)
		check(volcano.get_child_count()==children,"Eruptions must never allocate extra scene nodes")
		for i in range(volcano.CAPACITY):
			var state=volcano.trajectory(i,time)
			if state.active:
				check(state.position.is_finite() and state.position.y<12.0,"Magma remains bounded above the crater")
				check((state.position+volcano.position).z<-30.0,"No magma enters the battlefield")
	check(seen>20,"The eruption includes visible bursts")
	volcano.advance(12,false,false);check(volcano.last_active==0,"There is a quiet interval between eruptions")
	volcano.advance(3,true,false)
	check(volcano.last_active>0 and volcano.bombs.multimesh.visible_instance_count==18 and volcano.trails.multimesh.visible_instance_count==0 and not volcano.vent_light.visible,"Performance uses a small fragment budget without trails or lights")
	volcano.advance(3,false,true)
	check(volcano.last_active==0 and volcano.bombs.multimesh.visible_instance_count==0 and volcano.trails.multimesh.visible_instance_count==0,"Reduced Motion suppresses the eruption")
	stage.scenery.reduced=true;stage.scenery._process(1.0)
	check(stage.scenery.water_materials.all(func(m):return m.get_shader_parameter("motion")==0.0),"Reduced Motion freezes lava flow")
	stage.set_location("moon");await process_frame
	check(stage.scenery.volcano==null,"Changing venues releases volcano animation")
	var fixture=JSON.parse_string(FileAccess.get_file_as_string("res://fixtures/charizard-blastoise.json"))
	var snapshot=JSON.stringify(fixture)
	var profile={}
	for item in JSON.parse_string(FileAccess.get_file_as_string("res://profiles.json")):
		if item.name=="Explosive Vortex":profile=item
	var cue={"kind":"attack","title":"Explosive Vortex","player":1,"target":2,"damage":90,"profile":profile,"before":fixture.game,"after":fixture.game,"duration":2500}
	stage.begin(cue)
	var special=stage.fx.signature_effect
	check(is_instance_valid(special),"Explosive Vortex uses the signature animation")
	stage.fx._process(0.949)
	check(not special.impact_visible,"Vortex must not hit before the existing 38% beat")
	stage.fx._process(0.002)
	check(special.impact_visible,"Vortex begins its impact at the existing beat")
	stage.fx._process(0.4)
	check(special.light.light_energy>0 and special.ribbons.visible,"Impact has a fire helix and local illumination")
	stage.fx._process(1.3)
	check(not special.ribbons.visible and not special.jet.visible and not special.shock.visible and special.light.light_energy==0,"All signature layers end within the cue")
	var reuse=stage.fx.effect_root;stage.finish();stage.begin(cue)
	check(stage.fx.effect_root==reuse and stage.fx.signature_effect==special and special.progress==0,"Repeated Vortex attacks reuse resources and reset cleanly")
	stage.finish();check(not reuse.visible,"Cancelled signature attacks leave no particles")
	stage.reduced=true;stage.begin(cue)
	check(stage.fx.signature_effect==null and stage.fx.light==null and stage.fx.pieces.size()==1,"Express/Reduced Motion retain the small non-flashing effect")
	stage.finish();stage.reduced=false
	# A zero-damage result does not suppress a printed damaging attack attempt.
	var blocked=cue.duplicate();blocked.damage=0
	check(not preload("res://move_presentation.gd").is_support(blocked),"A blocked damaging move remains an attack attempt")
	var support=cue.duplicate(true);support.title="Hop on My Back";support.damage=0
	support.card={"name":"Lapras","fullName":"Lapras MEW","attacks":[{"name":"Hop on My Back","damage":""},{"name":"Aqua Edge","damage":"90"}]}
	check(preload("res://move_presentation.gd").is_support(support),"Lapras's search move is supportive")
	stage.begin(support);stage._process(0.7)
	check(stage.cue.support_move and is_equal_approx(stage.fighters[1].node.position.x,-4.3) and not stage.impact_sent and stage.fx.light==null,"Support moves must not lunge, hit or flash on the opponent")
	var hud=preload("res://hud.gd").new();hud.cue=support
	check(hud.damage_readout().number.is_empty(),"Support moves do not show a zero damage counter");hud.free()
	support.after=support.after.duplicate(true);support.after.hits=[{"id":1,"player":1,"amount":30,"slot":1}]
	check(not preload("res://move_presentation.gd").is_support(support),"Blank printed damage cannot hide applied bench damage")
	check(JSON.stringify(fixture)==snapshot and cue.duration==2500 and not cue.has("support_move"),"Presentation does not mutate state, caller cue or attack timing")
	stage.queue_free();await process_frame;await process_frame
	print("VOLCANIC_EFFECTS_TEST_OK failures=",failures," eruption / budgets / accessibility / timing / reuse / support moves / state")
	quit(1 if failures else 0)
