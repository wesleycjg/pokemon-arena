extends Node3D
## Original, lightweight cartoon hand. Shares the contact attack's 48% hit beat.
var hand: Node3D
var destination: Vector3
var direction = 1.0
var seconds = 2.5
var skin: StandardMaterial3D

func build(origin: Vector3, target: Vector3, duration: float):
	destination=target
	direction=1.0 if target.x>origin.x else -1.0
	seconds=maxf(0.001,duration)
	skin=StandardMaterial3D.new()
	skin.albedo_color=Color("ffe6ee")
	skin.roughness=0.75
	skin.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	skin.emission_enabled=true
	skin.emission=Color("f6a6c6")
	skin.emission_energy_multiplier=0.3
	hand=Node3D.new();add_child(hand)
	# Rounded palm and four separated fingers form a readable open-hand silhouette.
	part(Vector3.ZERO,Vector3(0.62,0.62,0.19))
	for i in range(4):
		var length=0.53 if i in [1,2] else 0.43
		part(Vector3(-0.24+i*0.16,0.26+length*0.30,0),Vector3(0.145,length,0.17))
	var thumb=part(Vector3(-0.39,0.06,0),Vector3(0.19,0.42,0.18))
	thumb.rotation.z=-0.85
	part(Vector3(0,-0.34,0),Vector3(0.32,0.21,0.18))
	advance(0)

func part(at: Vector3, size: Vector3) -> MeshInstance3D:
	var mesh=SphereMesh.new();mesh.radius=0.5;mesh.height=1.0
	mesh.radial_segments=16;mesh.rings=8
	var node=MeshInstance3D.new();node.mesh=mesh;node.material_override=skin
	node.position=at;node.scale=size
	node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	hand.add_child(node)
	return node

func advance(time: float):
	var p=clampf(time/seconds,0,1)
	visible=p>=0.20 and p<0.74
	if not visible:return
	var swing=smoothstep(0.28,0.48,p)
	var recover=smoothstep(0.52,0.74,p)
	# The palm meets the collision plane exactly at the existing impact beat.
	position=destination+Vector3(-direction*(1.45*(1.0-swing)+recover*0.45),sin(swing*PI)*0.28,0.32)
	hand.rotation.z=direction*lerpf(-0.85,0.12,swing)+direction*recover*0.25
	hand.rotation.y=direction*lerpf(-0.45,0.1,swing)
	var appear=smoothstep(0.20,0.28,p)
	hand.scale=Vector3.ONE*lerpf(0.65,1.35,appear)
	skin.albedo_color.a=appear*(1.0-recover)*0.92
