extends SceneTree
## Real-renderer regression: dense samples between the offline profile samples.
var failures=0
func check(ok:bool,message:String):
 if not ok: failures+=1;push_error(message)
func _initialize(): call_deferred("run")
func run():
 if DisplayServer.get_name()=="headless":
  push_error("Grounding tests need the real renderer.");quit(1);return
 Engine.max_fps=120
 DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED)
 DisplayServer.window_set_size(Vector2i(1280,720))
 var stage=load("res://stadium.gd").new()
 stage.asset_root=OS.get_environment("ARENA_ASSETS");root.add_child(stage)
 stage.set_quality("balanced")
 # This measures real skinned geometry, not scenery fill-rate. Keep the actual
 # model refinement but hide unrelated terrain while doing GPU pose readbacks.
 stage.scenery.hide()
 for child in stage.get_children():
  if child is VisualInstance3D: child.hide()
 stage.set_process(false);stage.fx.set_process(false);stage.scenery.set_process(false)
 if "--partial" not in OS.get_cmdline_user_args():check(stage.grounding.profiles.species.size()==151,"All 151 species need a measured profile")
 var game=JSON.parse_string(FileAccess.get_file_as_string("res://fixtures/charizard-blastoise.json")).game
 var report={"renderer":RenderingServer.get_video_adapter_name(),"species":{},"failures":0}
 var selection=["Dewgong","Gastly","Haunter","Seel","Charizard","Blastoise","Charmeleon"]
 if "--quick" in OS.get_cmdline_user_args():selection=["Dewgong"]
 for species in selection:
  game.players[0].active.card.name=species;game.players[0].active.card.species=species
  stage.sync_game(game);await process_frame
  var fighter=stage.fighters[1]
  var player=fighter.animation
  player.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
  var record={}
  for name in player.get_animation_list():
   var short=String(name).get_file()
   if not stage.grounding.profiles.species[species].clips.has(short): continue
   if "--cues-only" in OS.get_cmdline_user_args() and short!="idle":continue
   player.play(name,0.0)
   var clip=player.get_animation(name)
   var low=INF;var raw_low=INF;var worst={}
   for sample in range(97):
    fighter.ground_lift=0.0
    player.seek(clip.length*sample/96.0,true)
    stage.grounding.update(fighter,1.0/60)
    await process_frame
    RenderingServer.force_draw(false)
    var box=stage.posed_bounds(fighter.model)
    var world= fighter.fit.global_transform*box
    if world.position.y<low:worst={"sample":sample,"time":player.current_animation_position,"length":clip.length,"pose":box.position.y,"predicted":stage.grounding.floor_at(species,short,player.current_animation_position),"fit":fighter.fit.position.y,"scale":fighter.fit.scale.y}
    low=minf(low,world.position.y)
    raw_low=minf(raw_low,box.position.y*fighter.fit.scale.y+fighter.ground_base+fighter.node.position.y)
   record[short]={"min_floor":low,"uncorrected_min":raw_low,"worst":worst}
   print("CLIP_CHECK ",species," ",short," ",JSON.stringify(record[short]))
   if short in ["idle","attack","attack_7","attack_4"]:check(low>=0.06,species+" "+short+" sinks through court: "+str(low))
  # Check the actual visible cue sequence, including crossfades. Entrance
  # wind-up is hidden by the Poké Ball; recalled faint poses are also hidden.
  var blend_low=INF
  var worst_blend={}
  for scenario in [{"kind":"entrance","duration":1800},{"kind":"attack","duration":2500},{"kind":"knockout","duration":1600},{"kind":"entrance","duration":750},{"kind":"attack","duration":750},{"kind":"knockout","duration":750},{"kind":"entrance","duration":450,"reduced":true},{"kind":"attack","duration":450,"reduced":true},{"kind":"knockout","duration":450,"reduced":true}]:
   var kind=scenario.kind
   stage.reduced=scenario.get("reduced",false)
   stage.sync_game(game)
   var duration=scenario.duration
   stage.begin({"kind":kind,"title":"Body Slam","player":1,"target":2,"slot":0,"duration":duration,"damage":90,"profile":{"family":"impact","shake":0.0},"before":game,"after":game})
   for frame in range(int(duration*60/1000.0)+1):
    stage._process(1.0/60);player.advance(1.0/60)
    await process_frame
    RenderingServer.force_draw(false)
    if fighter.node.visible:
     var floor_y=(fighter.fit.global_transform*stage.posed_bounds(fighter.model)).position.y
     if floor_y<blend_low:worst_blend={"kind":kind,"duration":duration,"frame":frame,"time":player.current_animation_position}
     blend_low=minf(blend_low,floor_y)
   stage.finish()
   for frame in range(24):
    stage._process(1.0/60);player.advance(1.0/60)
    await process_frame
    RenderingServer.force_draw(false)
    if fighter.node.visible:
     var floor_y=(fighter.fit.global_transform*stage.posed_bounds(fighter.model)).position.y
     if floor_y<blend_low:worst_blend={"kind":kind+"-finish","duration":duration,"frame":frame,"time":player.current_animation_position}
     blend_low=minf(blend_low,floor_y)
  record.blend_min=blend_low;record.worst_blend=worst_blend
  check(blend_low>=0.045,species+" visible cue blend sinks: "+str(blend_low)+" "+JSON.stringify(worst_blend))
  report.species[species]=record
  print("GROUNDING_CHECK ",species," ",JSON.stringify(record))
 report.failures=failures
 var out="/private/tmp/arena-grounding-verification.json"
 for arg in OS.get_cmdline_user_args():
  if arg.begins_with("--out="):out=arg.trim_prefix("--out=")
 FileAccess.open(out,FileAccess.WRITE).store_string(JSON.stringify(report,"\t"))
 print("NATIVE_GROUNDING_TEST_OK failures=",failures)
 stage.queue_free();quit(1 if failures else 0)
