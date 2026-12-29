extends SceneTree
## Returning from any imported clip must reproduce a clean idle skeleton.
var failures = 0
var transitions = 0
func check(ok: bool, message: String):
	if not ok: failures+=1;push_error(message)
func _initialize(): call_deferred("run")
func pose(model: Node) -> Array:
	var result = []
	for skeleton in model.find_children("*","Skeleton3D",true,false):
		for bone in range(skeleton.get_bone_count()): result.append(skeleton.get_bone_pose(bone))
	return result
func run():
	var stage = load("res://stadium.gd").new()
	stage.asset_root = OS.get_environment("ARENA_ASSETS")
	stage.quality = "performance"
	var species = JSON.parse_string(FileAccess.get_file_as_string("res://species.json"))
	if "--chansey-only" in OS.get_cmdline_user_args():species={"Chansey":1.1}
	for name in species:
		var model = stage.model_for(name)
		root.add_child(model)
		var player = stage.animation(model)
		check(player!=null,name+" needs an animation player")
		if not player: model.free();continue
		player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
		var idle = ""
		for clip in player.get_animation_list():
			if str(clip).get_file()=="idle":idle=clip
		check(not idle.is_empty(),name+" needs idle")
		if idle.is_empty():model.free();continue
		player.play(idle,0.0);player.seek(0.4,true);player.advance(0)
		var expected = pose(model)
		for clip in player.get_animation_list():
			player.play(clip,0.0)
			player.seek(player.get_animation(clip).length*0.49,true);player.advance(0)
			player.play(idle,0.28);player.advance(0.6)
			player.seek(0.4,true);player.advance(0)
			var actual = pose(model)
			for bone in range(expected.size()):
				check(expected[bone].is_equal_approx(actual[bone]),name+" retains "+str(clip)+" pose on bone "+str(bone))
			transitions+=1
		model.free()
	print("NATIVE_ANIMATION_TRACKS_OK species=",species.size()," transitions=",transitions," failures=",failures)
	stage.free();quit(1 if failures else 0)
