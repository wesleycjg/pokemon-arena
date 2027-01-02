extends SceneTree
## Offline asset analysis, never part of the match loop. Run with a real renderer.
## Stores sampled original-mesh lower bounds, not modified animations or assets.
var stage
func _initialize(): call_deferred("run")
func run():
 if DisplayServer.get_name()=="headless":
  push_error("Grounding measurements need a real rendering device.");quit(1);return
 Engine.max_fps=120
 DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED)
 DisplayServer.window_set_size(Vector2i(640,360))
 DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
 stage=load("res://stadium.gd").new()
 stage.asset_root=OS.get_environment("ARENA_ASSETS")
 root.add_child(stage)
 stage.set_quality("performance")
 stage.scenery.hide()
 for child in stage.get_children():
  if child is VisualInstance3D: child.hide()
 stage.set_process(false);stage.scenery.set_process(false);stage.fx.set_process(false)
 var selected=[]
 var destination="res://grounding_profiles.json"
 var samples=65
 for arg in OS.get_cmdline_user_args():
  if arg.begins_with("--species="): selected=Array(arg.trim_prefix("--species=").split(","))
  if arg.begins_with("--out="): destination=arg.trim_prefix("--out=")
  if arg.begins_with("--samples="):samples=int(arg.trim_prefix("--samples="))
 var report={"version":1,"sample_count":samples,"species":{}}
 if "--resume" in OS.get_cmdline_user_args() and FileAccess.file_exists(destination):
  report=JSON.parse_string(FileAccess.get_file_as_string(destination))
 var species_order=["Dewgong","Gastly","Haunter","Seel","Magnemite","Magneton"]
 for species in stage.heights:
  if species not in species_order: species_order.append(species)
 for species in species_order:
  if report.species.has(species): continue
  if not selected.is_empty() and species not in selected: continue
  var model=stage.model_for(species)
  stage.add_child(model)
  var player=stage.animation(model)
  player.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
  var entry={"clips":{}}
  # Idle is measured first and supplies a deterministic reference pose.
  var clips=Array(player.get_animation_list())
  clips.sort_custom(func(a,b):return String(a).get_file()=="idle" and String(b).get_file()!="idle")
  for name in clips:
   var short=String(name).get_file()
   if short not in ["idle","attack","attack_default","entrance","faint"] and not (species=="Blastoise" and short in ["attack_7","attack_4"]): continue
   player.play(name,0.0)
   var clip=player.get_animation(name)
   var floors=[]
   for sample in range(samples):
    player.seek(clip.length*sample/float(samples-1),true)
    await process_frame
    RenderingServer.force_draw(false)
    var box=stage.posed_bounds(model)
    if short=="idle" and sample==0:
     entry.reference={"position":[box.position.x,box.position.y,box.position.z],"size":[box.size.x,box.size.y,box.size.z]}
    floors.append(snappedf(box.position.y,0.0001))
   entry.clips[short]={"length":clip.length,"floor":floors}
  report.species[species]=entry
  var checkpoint=FileAccess.open(destination,FileAccess.WRITE)
  checkpoint.store_string(JSON.stringify(report)+"\n");checkpoint.close()
  print("GROUND_PROFILE ",species," ",entry.clips.size())
  stage.remove_child(model);model.queue_free()
  await process_frame
 var file=FileAccess.open(destination,FileAccess.WRITE)
 file.store_string(JSON.stringify(report,"\t")+"\n")
 print("GROUND_PROFILES_OK species=",report.species.size())
 stage.queue_free();quit()
