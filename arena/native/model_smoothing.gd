extends RefCounted
## Render-only refinement of the existing meshes. Original GLBs and rigs stay intact.
## Curved edge subdivision is restricted to rigid, closed, gently joined faces.
const FACETED_SPECIES = ["Geodude","Graveler","Golem","Onix","Porygon"]
const NORMAL_LIMIT = 0.819152 # cos(35 degrees): preserve hard seams and thin sheets.
const FACE_LIMIT = 0.642788 # cos(50 degrees): preserve creases, claws and cannon rims.

static func level_for(quality: String, pokemon: String) -> int:
	if pokemon in FACETED_SPECIES or "--original-models" in OS.get_cmdline_user_args(): return 0
	return 0 if quality=="performance" else (2 if quality=="cinematic" else 1)

static func apply(node: Node, level: int):
	if node is MeshInstance3D and node.mesh:
		if not node.has_meta("arena_mesh_variants"):
			node.set_meta("arena_mesh_variants",{0:node.mesh})
		var variants: Dictionary = node.get_meta("arena_mesh_variants")
		for step in range(1,level+1):
			if not variants.has(step): variants[step] = refine(variants[step-1])
		node.mesh = variants[level]
	for child in node.get_children(): apply(child,level)

static func skin_key(arrays: Array, vertex: int, stride: int) -> String:
	if stride==0: return "static"
	var influences = []
	for i in range(stride):
		var weight = float(arrays[Mesh.ARRAY_WEIGHTS][vertex*stride+i])
		if weight>0.000001: influences.append(Vector2i(int(arrays[Mesh.ARRAY_BONES][vertex*stride+i]),roundi(weight*1000000.0)))
	influences.sort_custom(func(a,b): return a.x<b.x)
	return str(influences)

static func refine(source: Mesh) -> Mesh:
	# Unknown/custom layouts and morph targets fall back to the supplied mesh.
	if not source is ArrayMesh or source.get_blend_shape_count()>0: return source
	for surface in range(source.get_surface_count()):
		if source.surface_get_primitive_type(surface)!=Mesh.PRIMITIVE_TRIANGLES: return source
		var arrays = source.surface_get_arrays(surface)
		if arrays[Mesh.ARRAY_NORMAL]==null: return source
		for channel in [Mesh.ARRAY_CUSTOM0,Mesh.ARRAY_CUSTOM1,Mesh.ARRAY_CUSTOM2,Mesh.ARRAY_CUSTOM3]:
			if arrays[channel]!=null and arrays[channel].size()>0: return source
	var result = ArrayMesh.new()
	result.resource_name = source.resource_name+"_rounded"
	for surface in range(source.get_surface_count()):
		var arrays = refine_surface(source.surface_get_arrays(surface))
		var flags = Mesh.ARRAY_FLAG_USE_8_BONE_WEIGHTS if arrays[Mesh.ARRAY_BONES]!=null and arrays[Mesh.ARRAY_BONES].size()==arrays[Mesh.ARRAY_VERTEX].size()*8 else 0
		result.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays,[],{},flags)
		result.surface_set_material(surface,source.surface_get_material(surface))
		result.surface_set_name(surface,source.surface_get_name(surface))
	return result

static func refine_surface(source: Array) -> Array:
	var out = source.duplicate(true)
	var positions: PackedVector3Array = source[Mesh.ARRAY_VERTEX]
	var normals: PackedVector3Array = source[Mesh.ARRAY_NORMAL]
	var count = positions.size()
	if count==0 or normals.size()!=count: return out
	var bones = source[Mesh.ARRAY_BONES]
	var stride = int(bones.size()/count) if bones!=null else 0
	if stride not in [0,4,8]: return out
	var indices: PackedInt32Array = source[Mesh.ARRAY_INDEX] if source[Mesh.ARRAY_INDEX]!=null else PackedInt32Array()
	if indices.is_empty():
		for i in range(count): indices.append(i)
	if indices.size()%3!=0: return out
	var box = AABB(positions[0],Vector3.ZERO)
	for point in positions: box=box.expand(point)
	var epsilon = maxf(box.size.length()*0.000001,0.000001)
	var groups = []
	var group_ids = PackedInt32Array()
	var lookup = {}
	var skins = []
	for i in range(count):
		var skin = skin_key(source,i,stride)
		skins.append(skin)
		var p = positions[i]/epsilon
		var key = str(Vector3i(roundi(p.x),roundi(p.y),roundi(p.z)))+skin
		if not lookup.has(key):
			lookup[key] = groups.size()
			groups.append([])
		var id = int(lookup[key])
		groups[id].append(i)
		group_ids.append(id)
	var joined = []
	# Weld compatible shading across UV splits, but never UV coordinates or joints.
	for group in groups:
		var average = Vector3.ZERO
		for i in group: average+=normals[i]
		average=average.normalized()
		var compatible = average.length_squared()>0.9
		for i in group: compatible=compatible and average.dot(normals[i])>=NORMAL_LIMIT
		joined.append(compatible)
		if compatible:
			for i in group: out[Mesh.ARRAY_NORMAL][i]=average
	var faces = []
	var edges = {}
	for offset in range(0,indices.size(),3):
		var tri = [int(indices[offset]),int(indices[offset+1]),int(indices[offset+2])]
		var a = positions[tri[0]]
		var normal = (positions[tri[2]]-a).cross(positions[tri[1]]-a).normalized()
		var rigid = skins[tri[0]]==skins[tri[1]] and skins[tri[1]]==skins[tri[2]] and normal.length_squared()>0.9
		var face = {"vertices":tri,"normal":normal,"rigid":rigid,"edges":[]}
		for edge in range(3):
			var ga = group_ids[tri[edge]]
			var gb = group_ids[tri[(edge+1)%3]]
			var key = Vector2i(mini(ga,gb),maxi(ga,gb))
			if not edges.has(key): edges[key]=[]
			edges[key].append(faces.size())
			face.edges.append(key)
		faces.append(face)
	var curved = {}
	for edge in edges:
		var adjacent = edges[edge]
		# Open/material borders stay exactly linear; no gaps between separate parts.
		if adjacent.size()!=2 or not joined[edge.x] or not joined[edge.y]: continue
		var a = faces[adjacent[0]]
		var b = faces[adjacent[1]]
		if a.rigid and b.rigid and a.normal.dot(b.normal)>=FACE_LIMIT: curved[edge]=true
	var midpoints = {}
	var refined = PackedInt32Array()
	for face in faces:
		var tri = face.vertices
		var needs_rounding = false
		for edge in face.edges: needs_rounding=needs_rounding or curved.has(edge)
		if not face.rigid or not needs_rounding:
			refined.append_array(PackedInt32Array(tri))
			continue
		var mids = []
		for edge in range(3):
			var a = int(tri[edge])
			var b = int(tri[(edge+1)%3])
			var key = Vector2i(mini(a,b),maxi(a,b))
			if not midpoints.has(key): midpoints[key]=midpoint(out,a,b,stride,curved.has(face.edges[edge]),box)
			mids.append(midpoints[key])
		refined.append_array(PackedInt32Array([tri[0],mids[0],mids[2],mids[0],tri[1],mids[1],mids[2],mids[1],tri[2],mids[0],mids[1],mids[2]]))
	out[Mesh.ARRAY_INDEX] = refined
	return out

static func midpoint(out: Array, a: int, b: int, stride: int, curve: bool, box: AABB) -> int:
	var pa: Vector3 = out[Mesh.ARRAY_VERTEX][a]
	var pb: Vector3 = out[Mesh.ARRAY_VERTEX][b]
	var na: Vector3 = out[Mesh.ARRAY_NORMAL][a]
	var nb: Vector3 = out[Mesh.ARRAY_NORMAL][b]
	var middle = (pa+pb)*0.5
	if curve:
		# Phong-style projection rounds a chord toward its two tangent planes.
		var projected = middle-(na*(middle-pa).dot(na)+nb*(middle-pb).dot(nb))*0.5
		var displacement = (projected-middle)*0.8
		var limit = minf(pa.distance_to(pb)*0.12,box.size.length()*0.025)
		middle += displacement.limit_length(limit)
		middle = middle.clamp(box.position,box.end)
	var id = out[Mesh.ARRAY_VERTEX].size()
	out[Mesh.ARRAY_VERTEX].append(middle)
	var normal = (na+nb).normalized()
	out[Mesh.ARRAY_NORMAL].append(normal if normal.length_squared()>0.9 else na)
	for channel in [Mesh.ARRAY_TEX_UV,Mesh.ARRAY_TEX_UV2,Mesh.ARRAY_COLOR]:
		if out[channel]!=null and out[channel].size()>0: out[channel].append(out[channel][a].lerp(out[channel][b],0.5))
	if out[Mesh.ARRAY_TANGENT]!=null and out[Mesh.ARRAY_TANGENT].size()>0:
		var ta = Vector3(out[Mesh.ARRAY_TANGENT][a*4],out[Mesh.ARRAY_TANGENT][a*4+1],out[Mesh.ARRAY_TANGENT][a*4+2])
		var tb = Vector3(out[Mesh.ARRAY_TANGENT][b*4],out[Mesh.ARRAY_TANGENT][b*4+1],out[Mesh.ARRAY_TANGENT][b*4+2])
		var tangent = (ta+tb).normalized()
		out[Mesh.ARRAY_TANGENT].append_array(PackedFloat32Array([tangent.x,tangent.y,tangent.z,out[Mesh.ARRAY_TANGENT][a*4+3]]))
	# Only identical skin influences reach this path: do not invent blended joints.
	for i in range(stride):
		out[Mesh.ARRAY_BONES].append(out[Mesh.ARRAY_BONES][a*stride+i])
		out[Mesh.ARRAY_WEIGHTS].append(out[Mesh.ARRAY_WEIGHTS][a*stride+i])
	return id
