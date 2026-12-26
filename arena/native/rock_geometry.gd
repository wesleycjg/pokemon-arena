extends RefCounted
## Original seeded geological silhouettes. Shared meshes with generated index LODs.
static var meshes = {}
static func get_mesh(variant: int = 0) -> ArrayMesh:
	if meshes.has(variant): return meshes[variant]
	var sphere = SphereMesh.new()
	sphere.radial_segments = 24
	sphere.rings = 12
	sphere.radius = 1.0
	sphere.height = 2.0
	var arrays = sphere.get_mesh_arrays()
	var vertices: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var noise = FastNoiseLite.new()
	noise.seed = 8721+variant*179
	noise.frequency = 1.7
	noise.fractal_octaves = 3
	for i in range(vertices.size()):
		var v = vertices[i]
		var erosion = noise.get_noise_3dv(v*1.9)
		var strata = sin(v.y*17.0+float(variant))*0.05
		v.x *= 1.0+erosion*0.28+strata
		v.z *= 1.0+erosion*0.24+strata
		v.y = clampf(v.y*1.12+erosion*0.11,-0.85,0.86)
		v.x += v.y*0.14*sin(float(variant)*2.8)
		vertices[i] = v
	arrays[Mesh.ARRAY_VERTEX] = vertices
	arrays[Mesh.ARRAY_NORMAL] = null
	arrays[Mesh.ARRAY_TANGENT] = null
	var rebuilt = ArrayMesh.new()
	rebuilt.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
	var surface = SurfaceTool.new()
	surface.create_from(rebuilt,0)
	surface.generate_normals()
	surface.generate_tangents()
	var mesh = surface.commit()
	var importer = ImporterMesh.new()
	importer.add_surface(Mesh.PRIMITIVE_TRIANGLES,mesh.surface_get_arrays(0))
	importer.generate_lods(60.0,60.0,[])
	meshes[variant] = importer.get_mesh()
	return meshes[variant]
