extends RefCounted
## GLTF drops constant rest-pose tracks per clip. AnimationPlayer otherwise
## retains those properties from the previous clip instead of restoring them.
static func complete_rest_tracks(model: Node, player: AnimationPlayer):
	var animation_root = player.get_node_or_null(player.root_node)
	if not animation_root: return
	var defaults = {}
	for name in player.get_animation_list():
		var clip = player.get_animation(name)
		for track in range(clip.get_track_count()):
			var type = clip.track_get_type(track)
			if type not in [Animation.TYPE_POSITION_3D,Animation.TYPE_ROTATION_3D,Animation.TYPE_SCALE_3D]: continue
			var path = clip.track_get_path(track)
			if path.get_subname_count()!=1: continue
			var skeleton = animation_root.get_node_or_null(NodePath(path.get_concatenated_names()))
			if not skeleton is Skeleton3D or not model.is_ancestor_of(skeleton): continue
			var bone = skeleton.find_bone(path.get_subname(0))
			if bone<0: continue
			var key = str(path)+":"+str(type)
			if defaults.has(key): continue
			var value
			match type:
				Animation.TYPE_POSITION_3D: value=skeleton.get_bone_pose_position(bone)
				Animation.TYPE_ROTATION_3D: value=skeleton.get_bone_pose_rotation(bone)
				Animation.TYPE_SCALE_3D: value=skeleton.get_bone_pose_scale(bone)
			defaults[key]={"path":path,"type":type,"value":value}
	for name in player.get_animation_list():
		var clip = player.get_animation(name)
		for entry in defaults.values():
			if clip.find_track(entry.path,entry.type)>=0: continue
			var track = clip.add_track(entry.type)
			clip.track_set_path(track,entry.path)
			clip.track_insert_key(track,0.0,entry.value)
