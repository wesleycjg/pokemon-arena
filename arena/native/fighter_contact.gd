extends RefCounted
## Conservative skinned collision envelopes. Prepare bone-local boxes once;
## animate a bounded number of boxes, never read back/bake meshes in a battle.
static func prepare(model: Node3D) -> Array:
	var result = []
	for node in model.find_children("*","MeshInstance3D",true,false):
		if not node.mesh: continue
		var skeleton = node.get_node_or_null(node.skeleton) if node.skin else null
		if not skeleton is Skeleton3D:
			result.append({"node":node,"box":node.mesh.get_aabb()})
			continue
		var boxes = {}
		var mesh = node.get_meta("arena_mesh_variants",{}).get(0,node.mesh)
		for surface in range(mesh.get_surface_count()):
			var arrays = mesh.surface_get_arrays(surface)
			var vertices = arrays[Mesh.ARRAY_VERTEX]
			var bones = arrays[Mesh.ARRAY_BONES]
			var weights = arrays[Mesh.ARRAY_WEIGHTS]
			if bones==null or weights==null or vertices.is_empty(): continue
			var stride = int(bones.size()/vertices.size())
			for vertex in range(vertices.size()):
				for i in range(stride):
					var index = vertex*stride+i
					var bind = int(bones[index])
					if float(weights[index])<=0.000001 or bind>=node.skin.get_bind_count(): continue
					var bone = node.skin.get_bind_bone(bind)
					if bone<0: bone=skeleton.find_bone(node.skin.get_bind_name(bind))
					if bone<0: continue
					var point = node.skin.get_bind_pose(bind)*vertices[vertex]
					boxes[bone] = boxes[bone].expand(point) if boxes.has(bone) else AABB(point,Vector3.ZERO)
		for bone in boxes: result.append({"skeleton":skeleton,"bone":bone,"box":boxes[bone]})
	return result

static func world_bounds(fighter: Dictionary) -> AABB:
	if not fighter.has("contact_boxes"): fighter.contact_boxes=prepare(fighter.model)
	var found = false
	var result = AABB()
	var skeletons = {}
	for entry in fighter.contact_boxes:
		var transform: Transform3D
		if entry.has("skeleton"):
			var skeleton = entry.skeleton
			if not skeletons.has(skeleton):
				skeleton.force_update_all_bone_transforms()
				skeletons[skeleton] = {}
			var poses = skeletons[skeleton]
			if not poses.has(entry.bone): poses[entry.bone]=skeleton.global_transform*skeleton.get_bone_global_pose(entry.bone)
			transform = poses[entry.bone]
		else: transform=entry.node.global_transform
		var box = transform*entry.box
		result = result.merge(box) if found else box
		found = true
	return result if found else fighter.node.global_transform*fighter.reference_box

static func anchor(fighter: Dictionary) -> Vector3:
	# The existing Kanto imports use bone_1 for body displacement, often with
	# all child translations baked in. Countertranslate the fit instead of
	# editing the shared clips, so a swim/dive cannot carry it through a rival.
	for skeleton in fighter.model.find_children("*","Skeleton3D",true,false):
		var bone = skeleton.find_bone("bone_1")
		if bone<0: continue
		skeleton.force_update_all_bone_transforms()
		return fighter.fit.global_transform.affine_inverse()*(skeleton.global_transform*skeleton.get_bone_global_pose(bone).origin)
	return Vector3.ZERO

static func pin_horizontal(fighter: Dictionary):
	if not fighter.has("attack_anchor"): return
	var offset = (anchor(fighter)-fighter.attack_anchor)*fighter.fit.scale
	# Fit coordinates are in the rotated fighter's local space.
	fighter.fit.position.x = fighter.fit_base.x-offset.x
	fighter.fit.position.z = fighter.fit_base.z-offset.z

static func approach_distance(actor: Dictionary, defender: Dictionary, gap=0.07) -> float:
	var a = world_bounds(actor)
	var b = world_bounds(defender)
	return maxf(0.0,b.position.x-a.end.x-gap) if actor.index==0 else maxf(0.0,a.position.x-b.end.x-gap)

static func enforce(actor: Dictionary, defender: Dictionary, gap=0.07):
	var a = world_bounds(actor)
	var b = world_bounds(defender)
	var overlap = a.end.x+gap-b.position.x if actor.index==0 else b.end.x+gap-a.position.x
	if overlap>0: actor.node.position.x+=overlap*(-1.0 if actor.index==0 else 1.0)
