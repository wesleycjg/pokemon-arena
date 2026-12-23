extends StyleBox

var fill = Color("183b52f5")
var stroke = Color("7ee6ff")
var cut = 24.0
var glow = true
var dotted = false

func margins(value: float):
	for side in [SIDE_LEFT,SIDE_TOP,SIDE_RIGHT,SIDE_BOTTOM]: set_content_margin(side,value)

func _draw(item: RID, rect: Rect2) -> void:
	var p = rect.position
	var z = rect.size
	var c = minf(cut,minf(z.x,z.y)/3.0)
	var points = PackedVector2Array([p+Vector2(c,0),p+Vector2(z.x,0),p+Vector2(z.x,z.y-c),p+Vector2(z.x-c,z.y),p+Vector2(0,z.y),p+Vector2(0,c)])
	RenderingServer.canvas_item_add_polygon(item,points,PackedColorArray([fill]))
	if dotted:
		for x in range(24,int(z.x)-20,22):
			for y in range(24,int(z.y)-20,22):
				RenderingServer.canvas_item_add_circle(item,p+Vector2(x,y),1.3,Color("8ce5f518"),true)
	points.append(points[0])
	if glow:
		RenderingServer.canvas_item_add_polyline(item,points,PackedColorArray([Color(stroke,0.08)]),10.0,true)
		RenderingServer.canvas_item_add_polyline(item,points,PackedColorArray([Color(stroke,0.16)]),5.0,true)
	RenderingServer.canvas_item_add_polyline(item,points,PackedColorArray([stroke]),1.7,true)
