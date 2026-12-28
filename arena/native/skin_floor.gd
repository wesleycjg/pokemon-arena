extends RefCounted
## CPU skin support during short crossfades only. Avoid GPU readbacks in play.
## Normal idle/attack playback uses the premeasured animation envelopes.
static func prepare(model: Node3D) -> Array:
 var result=[]
 for node in model.find_children("*","MeshInstance3D",true,false):
  if not node.mesh or not node.skin:continue
  var skeleton=node.get_node_or_null(node.skeleton)
  if not skeleton is Skeleton3D:continue
  var mesh=node.get_meta("arena_mesh_variants",{}).get(0,node.mesh)
  var bind_bones=[];var bind_poses=[]
  for bind in range(node.skin.get_bind_count()):
   var bone=node.skin.get_bind_bone(bind)
   if bone<0:bone=skeleton.find_bone(node.skin.get_bind_name(bind))
   bind_bones.append(bone);bind_poses.append(node.skin.get_bind_pose(bind))
  for surface in range(mesh.get_surface_count()):
   var arrays=mesh.surface_get_arrays(surface)
   var vertices=arrays[Mesh.ARRAY_VERTEX];var bones=arrays[Mesh.ARRAY_BONES];var weights=arrays[Mesh.ARRAY_WEIGHTS]
   if bones==null or weights==null or vertices.is_empty():continue
   var stride=int(bones.size()/vertices.size())
   var points=[];var seen={};var used_bones={}
   for vertex in range(vertices.size()):
    var influences=[];var key=str(vertices[vertex])
    for i in range(stride):
     var index=vertex*stride+i
     var weight=float(weights[index]);var bind=int(bones[index])
     if weight<=0.000001 or bind>=bind_bones.size() or bind_bones[bind]<0:continue
     var point=bind_poses[bind]*vertices[vertex]
     used_bones[bind_bones[bind]]=true
     influences.append([bind_bones[bind],point,weight]);key+=str(bind)+":"+str(weight)
    if not influences.is_empty() and not seen.has(key):points.append(influences);seen[key]=true
   result.append({"skeleton":skeleton,"points":points,"bones":used_bones.keys()})
 return result

static func lowest(support: Array, fit: Node3D) -> float:
 var low=INF
 var inverse=fit.global_transform.affine_inverse()
 var skeleton_rows={}
 for entry in support:
  var skeleton=entry.skeleton
  if not is_instance_valid(skeleton):continue
  skeleton.force_update_all_bone_transforms()
  var transform=inverse*skeleton.global_transform
  if not skeleton_rows.has(skeleton):skeleton_rows[skeleton]={}
  var rows=skeleton_rows[skeleton]
  for bone in entry.bones:
   if bone<0 or rows.has(bone):continue
   var pose=transform*skeleton.get_bone_global_pose(bone)
   rows[bone]=Vector4(pose.basis.x.y,pose.basis.y.y,pose.basis.z.y,pose.origin.y)
  for influences in entry.points:
   var y=0.0
   for item in influences:
    var row=rows[item[0]];var p=item[1]
    y+=(row.x*p.x+row.y*p.y+row.z*p.z+row.w)*item[2]
   low=minf(low,y)
 return low
