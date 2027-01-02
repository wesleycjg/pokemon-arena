extends RefCounted
## Animation-space floor envelopes measured offline from the existing GLBs.
## Normal playback uses table lookups; short crossfades use CPU skin support.
## Neither path bakes meshes or reads the GPU during a match.
var enabled = true
var profiles = JSON.parse_string(FileAccess.get_file_as_string("res://grounding_profiles.json")) if FileAccess.file_exists("res://grounding_profiles.json") else {"species":{}}
func _init():
	if FileAccess.file_exists("res://grounding_detail_profiles.json"):
		var detail=JSON.parse_string(FileAccess.get_file_as_string("res://grounding_detail_profiles.json"))
		profiles.species.merge(detail.species,true)

const HOVER = {"Gastly":0.25,"Haunter":0.25,"Magnemite":0.25,"Magneton":0.25}

func reference_bounds(species: String, fallback: AABB) -> AABB:
	var data = profiles.species.get(species,{}).get("reference",{})
	if data.is_empty(): return fallback
	var p=data.position
	var s=data.size
	return AABB(Vector3(p[0],p[1],p[2]),Vector3(s[0],s[1],s[2]))

func floor_at(species: String, clip: String, time: float) -> float:
	var data = profiles.species.get(species,{}).get("clips",{}).get(clip,{})
	if data.is_empty(): return INF
	var values = data.floor
	var sample = clampf(time/maxf(0.001,float(data.length)),0.0,1.0)*(values.size()-1)
	var first = int(floor(sample))
	var left=float(values[first])
	var right=float(values[mini(first+1,values.size()-1)])
	# Protect the curve between samples when a fast swim/entry pose bends
	# sharply. Nearly linear idle sections receive virtually no padding.
	var curvature=maxf(absf(float(values[maxi(0,first-1)])-2.0*left+right),absf(left-2.0*right+float(values[mini(first+2,values.size()-1)])))
	return lerpf(left,right,sample-first)-curvature*0.5

func update(fighter: Dictionary, delta: float):
	if not enabled:return
	var player=fighter.get("animation")
	if not player or not fighter.has("ground_base") or not is_instance_valid(fighter.fit): return
	var floor_y = floor_at(fighter.name,String(player.assigned_animation).get_file(),player.current_animation_position)
	var clip=String(player.assigned_animation)
	if fighter.get("ground_clip","")!=clip:
		fighter.ground_clip=clip
		fighter.ground_hold=0.30
	fighter.ground_hold=maxf(0.0,float(fighter.get("ground_hold",0.0))-delta)
	if fighter.ground_hold>0.0 and delta==0.0:
		if not fighter.has("ground_support"):
			fighter.ground_support=preload("res://skin_floor.gd").prepare(fighter.model)
		var blended_floor=preload("res://skin_floor.gd").lowest(fighter.ground_support,fighter.fit)
		if is_finite(blended_floor):floor_y=minf(floor_y,blended_floor)
	var extra = 0.0
	if is_finite(floor_y):
		# A little clearance covers interpolation/refinement differences. Hover
		# species keep a visible gap; grounded species retain their contact shadow.
		var clearance = float(HOVER.get(fighter.name,0.035))
		extra=maxf(0.0,clearance-floor_y*fighter.fit.scale.y-fighter.ground_base)
	# Never ease through the floor. Release surplus clearance gradually across
	# animation crossfades, while upward jumps and ordinary bobbing stay intact.
	var lift=maxf(extra,float(fighter.get("ground_lift",0.0))*(1.0 if fighter.ground_hold>0.0 else exp(-8.0*maxf(0.0,delta))))
	fighter.ground_lift=lift
	fighter.fit.position.y=fighter.ground_base+lift
