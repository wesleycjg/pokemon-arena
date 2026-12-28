extends Node3D
## Original volcanic scenery. Built once; eruptions reuse two bounded draw batches.
const ORIGIN=Vector3(0,-0.7,-40)
const RINGS=[Vector2(18,-0.55),Vector2(14.5,0.6),Vector2(11,2.0),Vector2(8,3.7),Vector2(5.4,5.6),Vector2(3.5,7.7),Vector2(2.65,6.9),Vector2(2.0,6.05)]
const PERIOD=20.0
const CAPACITY=48
const LOW_CAPACITY=18
const VENT=Vector3(0,6.4,0)
var bombs: MultiMeshInstance3D
var trails: MultiMeshInstance3D
var vent_light: OmniLight3D
var lava_material: ShaderMaterial
var vent_burst: MeshInstance3D
var smoke_materials=[]
var seeds=[]
var last_active=0

static func rim(level:float,angle:float)->Vector3:
 var index=mini(int(level),RINGS.size()-2)
 var ring=RINGS[index].lerp(RINGS[index+1],level-index)
 var erosion=sin(angle*7+0.8)*0.055+cos(angle*13)*0.03+sin(angle*3)*0.05
 var radius=ring.x*(1.0+erosion)
 var rough=(sin(angle*5+1.0)*0.30+cos(angle*9)*0.13)*sin(level/7.0*PI)
 # Two natural breaches let the lava connect to the crater instead of floating.
 var breach=maxf(exp(-pow(angle_difference(angle,1.48)/0.24,2.0)),0.75*exp(-pow(angle_difference(angle,0.62)/0.22,2.0)))
 var cut=1.45*breach*exp(-pow((level-5.25)/1.05,2.0))
 return Vector3(cos(angle)*radius,ring.y+rough-cut,sin(angle)*radius)

func geometry(stage,mesh:Mesh,label:String,material:Material,at=Vector3.ZERO)->MeshInstance3D:
 var node=MeshInstance3D.new();node.name=label;node.mesh=mesh;node.material_override=material;node.position=at;node.layers=2
 node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 add_child(node);return node

func build(stage):
 name="Volcano";position=ORIGIN
 var surface=SurfaceTool.new();surface.begin(Mesh.PRIMITIVE_TRIANGLES);surface.set_smooth_group(0)
 var points=[];var count=96
 for level in range(RINGS.size()):
  for n in range(count):points.append(rim(float(level),float(n)/count*TAU))
 for level in range(RINGS.size()-1):
  for n in range(count):
   var a=level*count+n;var b=level*count+(n+1)%count;var c=a+count;var d=b+count
   for i in [a,b,c,b,d,c]:surface.set_uv(Vector2(points[i].x,points[i].z)*0.07);surface.add_vertex(points[i])
 surface.index();surface.generate_normals();surface.generate_tangents()
 var basalt=stage.material(Color("484044"),false,0)
 var ridge=geometry(stage,surface.commit(),"VolcanicRidge",basalt)
 ridge.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_ON
 lava_material=ShaderMaterial.new();lava_material.shader=preload("res://volcanic_lava.gdshader")
 preload("res://surface_library.gd").bind(lava_material);stage.water_materials.append(lava_material)
 var pool=SurfaceTool.new();pool.begin(Mesh.PRIMITIVE_TRIANGLES)
 for n in range(64):
  var a=TAU*n/64.0;var b=TAU*(n+1)/64.0
  for p in [Vector3.ZERO,Vector3(cos(a),0,sin(a))*2.35,Vector3(cos(b),0,sin(b))*2.35]:pool.set_uv(Vector2(p.x/4.7+0.5,p.z/4.7+0.5));pool.add_vertex(p)
 pool.generate_normals()
 var pool_mat=lava_material.duplicate();pool_mat.set_shader_parameter("pool",true);stage.water_materials.append(pool_mat)
 geometry(stage,pool.commit(),"CraterLava",pool_mat,Vector3(0,6.1,0))
 for channel in [{"angle":1.48,"width":1.5},{"angle":0.62,"width":0.9}]:
  flow_on_slope(stage,channel.angle,channel.width)
 # Meandering runoff stays behind the entire court and clear of the research house.
 var end=rim(0.7,1.48+sin(10.0)*0.07)
 river(stage,[end,Vector3(5,0.22,18.0),Vector3(9,0.22,18.7),Vector3(13,0.22,16.5),Vector3(18,0.22,17.8),Vector3(25,0.22,19.2)])
 # Instanced broken basalt at the lip, with an open front spillway.
 var rocks=MultiMesh.new();rocks.transform_format=MultiMesh.TRANSFORM_3D;rocks.mesh=preload("res://rock_geometry.gd").get_mesh(3);rocks.instance_count=22
 for i in range(22):
  var a=TAU*(i+0.3)/22.0
  var at=rim(5.0,a)
  var scale=Vector3(0.48,0.28+0.16*sin(i*2.3),0.55)
  if absf(angle_difference(a,1.48))<0.23 or absf(angle_difference(a,0.62))<0.18: scale*=0.001
  rocks.set_instance_transform(i,Transform3D(Basis.from_euler(Vector3(0,a,0)).scaled(scale),at+Vector3(0,0.05,0)))
 var lip=MultiMeshInstance3D.new();lip.name="BrokenCraterLip";lip.multimesh=rocks;lip.material_override=basalt;lip.layers=2;lip.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF;add_child(lip)
 for i in range(5):
  var quad=QuadMesh.new();quad.size=Vector2(3.0+i*0.8,3.5+i*0.45)
  var smoke=ShaderMaterial.new();smoke.shader=preload("res://volcanic_smoke.gdshader");smoke.set_shader_parameter("grain_map",preload("res://surface_library.gd").grain());smoke.set_shader_parameter("phase",i*0.21)
  smoke.set_shader_parameter("warm_base",1.0 if i==0 else 0.0)
  geometry(stage,quad,"CraterSmoke"+str(i),smoke,Vector3(i*0.65,8.0+i*1.1,-0.5-i*0.7))
  stage.wind_materials.append(smoke);smoke_materials.append(smoke)
 var random=RandomNumberGenerator.new();random.seed=151006
 for i in range(CAPACITY):
  seeds.append({"angle":random.randf_range(0,TAU),"speed":random.randf_range(0.85,1.85),"up":random.randf_range(4.5,5.9),"delay":float(i%3)*0.62+random.randf_range(0.0,0.22),"scale":random.randf_range(0.10,0.24),"spin":random.randf_range(-4,4)})
 bombs=make_batch("MagmaFragments",preload("res://rock_geometry.gd").get_mesh(1),preload("res://volcanic_bomb.gdshader"))
 var trail_mesh=QuadMesh.new();trail_mesh.size=Vector2(1,1)
 trails=make_batch("MagmaTrails",trail_mesh,preload("res://volcanic_trail.gdshader"))
 var burst_quad=QuadMesh.new();burst_quad.size=Vector2(2.6,1.9)
 var burst_material=ShaderMaterial.new();burst_material.shader=preload("res://volcanic_vent.gdshader");preload("res://surface_library.gd").bind(burst_material)
 vent_burst=geometry(stage,burst_quad,"VentBurst",burst_material,VENT+Vector3(0,0.3,0.5))
 vent_light=OmniLight3D.new();vent_light.name="CraterGlow";vent_light.position=VENT;vent_light.light_color=Color("ff732a");vent_light.omni_range=12;vent_light.omni_attenuation=1.8;vent_light.light_cull_mask=2;vent_light.shadow_enabled=false;add_child(vent_light)
 advance(0.0,false,false)

func flow_on_slope(stage,angle:float,width:float):
 var surface=SurfaceTool.new();surface.begin(Mesh.PRIMITIVE_TRIANGLES)
 var points=[];var uvs=[];var across=[0.0,0.18,0.5,0.82,1.0]
 for n in range(73):
  var t=n/72.0;var level=lerpf(5.6,0.7,t)
  var center=angle+sin(t*10.0)*0.07
  var radius=maxf(2.0,rim(level,center).length())
  for u in across:
   var a=center+(u-0.5)*width*(0.8+0.3*sin(t*13.0))/radius
   var p=rim(level,a);p.y+=0.065+sin(u*PI)*0.025
   points.append(p);uvs.append(Vector2(u,t*4.0))
 for n in range(72):
  for j in range(4):
   var a=n*5+j;var b=a+1;var c=a+5;var d=c+1
   for i in [a,c,b,b,c,d]:surface.set_uv(uvs[i]);surface.add_vertex(points[i])
 surface.index();surface.generate_normals();surface.generate_tangents()
 geometry(stage,surface.commit(),"LavaSpill"+str(int(angle*100)),lava_material)

func river(stage,anchors:Array):
 var path=[]
 for i in range(anchors.size()-1):
  for j in range(12):
   path.append(anchors[i].cubic_interpolate(anchors[i+1],anchors[maxi(0,i-1)],anchors[mini(anchors.size()-1,i+2)],j/12.0))
 path.append(anchors.back())
 for bank in [true,false]:
  var surface=SurfaceTool.new();surface.begin(Mesh.PRIMITIVE_TRIANGLES)
  var points=[];var uvs=[]
  for i in range(path.size()):
   var tangent=(path[mini(i+1,path.size()-1)]-path[maxi(i-1,0)]).normalized()
   var side=Vector3(-tangent.z,0,tangent.x)
   for u in [0.0,0.18,0.5,0.82,1.0]:
    points.append(path[i]+side*(u-0.5)*(3.8 if bank else 1.7)+Vector3(0,-0.015 if bank else 0.06,0))
    uvs.append(Vector2(u,i*0.05))
  for n in range(path.size()-1):
   for j in range(4):
    var a=n*5+j;var b=a+1;var c=a+5;var d=c+1
    for i in [a,c,b,b,c,d]:surface.set_uv(uvs[i]);surface.add_vertex(points[i])
  surface.index();surface.generate_normals();surface.generate_tangents()
  geometry(stage,surface.commit(),"CooledRunoffBank" if bank else "LavaRunoff",stage.material(Color("302d30"),false,0) if bank else lava_material)

func make_batch(label:String,mesh:Mesh,shader:Shader)->MultiMeshInstance3D:
 var batch=MultiMesh.new();batch.transform_format=MultiMesh.TRANSFORM_3D;batch.use_custom_data=true;batch.mesh=mesh;batch.instance_count=CAPACITY;batch.visible_instance_count=0
 var node=MultiMeshInstance3D.new();node.name=label;node.multimesh=batch;node.layers=2;node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 var mat=ShaderMaterial.new();mat.shader=shader;preload("res://surface_library.gd").bind(mat);node.material_override=mat
 add_child(node);return node

func trajectory(index:int,time:float)->Dictionary:
 var seed=seeds[index];var cycle=floor(time/PERIOD)
 var age=fmod(time,PERIOD)-(2.0+seed.delay)
 var lifetime=1.9+seed.speed*0.22
 if age<0.0 or age>=lifetime:return {"active":false}
 var angle=seed.angle+cycle*1.618
 var velocity=Vector3(cos(angle)*seed.speed,seed.up,sin(angle)*seed.speed)
 var p=VENT+velocity*age+Vector3(0,-3.2*age*age,0)
 return {"active":true,"position":p,"velocity":velocity+Vector3(0,-6.4*age,0),"life":age/lifetime,"scale":seed.scale,"spin":seed.spin*age}

func advance(time:float,low:bool,reduced:bool):
 var count=LOW_CAPACITY if low else CAPACITY
 bombs.multimesh.visible_instance_count=0 if reduced else count;trails.multimesh.visible_instance_count=0 if reduced or low else count
 last_active=0;var pulse=0.0
 for i in range(count):
  var state=trajectory(i,time)
  var transform=Transform3D(Basis.IDENTITY.scaled(Vector3.ONE*0.00001),VENT)
  var trail_transform=transform
  var custom=Color(0,0,0,0)
  if state.active and not reduced:
   last_active+=1
   var fade=(1.0-smoothstep(0.72,1.0,state.life))*smoothstep(0.0,0.05,state.life)
   var size=state.scale*fade
   transform=Transform3D(Basis.from_euler(Vector3(state.spin,state.spin*0.7,0)).scaled(Vector3.ONE*size),state.position)
   var velocity:Vector3=state.velocity
   var length=clampf(velocity.length()*0.12,0.22,1.0)*fade
   var rotation=atan2(-velocity.x,velocity.y)
   trail_transform=Transform3D(Basis(Vector3.BACK,rotation).scaled(Vector3(size*1.6,length,1)),state.position-velocity.normalized()*length*0.4)
   custom=Color(float(i)/CAPACITY,state.life,0,fade)
   pulse=maxf(pulse,(1.0-smoothstep(0.05,0.4,state.life))*fade)
  bombs.multimesh.set_instance_transform(i,transform);bombs.multimesh.set_instance_custom_data(i,custom)
  trails.multimesh.set_instance_transform(i,trail_transform);trails.multimesh.set_instance_custom_data(i,custom)
 vent_light.visible=not low
 vent_light.light_energy=0.36 if reduced else 0.36+pulse*0.48
 vent_burst.visible=not reduced and not low
 vent_burst.material_override.set_shader_parameter("strength",0.0 if reduced else pulse*0.65)
 for material in smoke_materials:material.set_shader_parameter("eruption_warmth",0.0 if reduced else pulse*0.12)
