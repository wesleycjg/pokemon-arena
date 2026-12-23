extends Control

var asset_root = ""
var room = {}
var game = null
var info = {}
var cue = {}
var cue_time = 0.0
var connected = false
var qr: Texture2D
var textures = {}
var font = ThemeDB.fallback_font
var gold = Color("ffdb8c")
var pale = Color("ecf3fa")
var muted = Color("9cb6cb")
var back: Texture2D
var venue_name = "Pallet Town"
var venue_caption = "KANTO TOUR"

func _ready():
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	if ResourceLoader.exists("res://assets/card-back.jpg"):
		var image = load("res://assets/card-back.jpg").get_image()
		image.generate_mipmaps()
		back = ImageTexture.create_from_image(image)

func texture(card):
	if not card: return null
	var key = str(card.fullName)
	if textures.has(key): return textures[key]
	var file = asset_root.path_join("art").path_join(key + ".jpg")
	var image = Image.load_from_file(file)
	if image.is_empty(): return null
	image.generate_mipmaps()
	var result = ImageTexture.create_from_image(image)
	textures[key] = result
	return result

func card_art(card, rect: Rect2, tint = Color.WHITE):
	var tex = texture(card)
	if tex: draw_texture_rect(tex, rect, false, tint)

func text(value, at: Vector2, size = 24, color = pale):
	draw_string(font, at, str(value), HORIZONTAL_ALIGNMENT_LEFT, -1, size, color)

func centered(value, y: float, size = 32, color = pale):
	var width = font.get_string_size(str(value), HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
	text(value, Vector2((1920-width)/2, y), size, color)

func panel(rect: Rect2, color = Color("102439ed")):
	var style = StyleBoxFlat.new()
	style.bg_color = color
	style.set_corner_radius_all(14)
	style.border_color = Color("4c718b70")
	style.set_border_width_all(1)
	draw_style_box(style, rect)

func receive(value: Dictionary):
	room = value.room
	info = value.get("info", {})
	game = room.get("game")
	if not str(value.get("qr", "")).is_empty(): load_qr(value.qr)
	queue_redraw()

func load_qr(encoded: String):
	var image = Image.new()
	if image.load_png_from_buffer(Marshalls.base64_to_raw(encoded)) == OK:
		qr = ImageTexture.create_from_image(image)
		queue_redraw()

func show_game(value):
	game = value
	queue_redraw()

func _process(_delta):
	if not cue.is_empty(): queue_redraw()

func _draw():
	draw_rect(Rect2(0,0,1920,145), Color("06101bd9"))
	draw_rect(Rect2(0,800,1920,280), Color("06101bd9"))
	text(venue_name.to_upper(), Vector2(65,65),30,gold)
	text(venue_caption,Vector2(65,99),13,muted)
	text("● LIVE" if connected else "RECONNECTING…",Vector2(1660,1040),18,Color("9be0b9") if connected else gold)
	if room.is_empty():
		centered("Opening your stadium…",500,42)
		return
	if not game:
		lobby()
	else:
		battle()
	if not cue.is_empty():
		var p = clampf((Time.get_ticks_msec()/1000.0-cue_time)/(float(cue.duration)/1000.0),0,1)
		if cue.kind == "trainer":
			panel(Rect2(800,230,320,470))
			card_art(cue.get("card"),Rect2(825,250,270,378))
			centered(cue.get("title","TRAINER"),675,25,gold)
		elif cue.kind == "draw":
			draw_cards(p)
		else:
			panel(Rect2(600,190,720,112),Color("071a2be8"))
			centered(cue.get("title",""),257,38,gold)
			if cue.get("damage",0): centered(str(cue.damage)+" DAMAGE",295,22)

func lobby():
	panel(Rect2(70,210,585,605),Color("071828db"))
	text("THE STADIUM IS YOURS",Vector2(110,265),19,gold)
	text("A rivalry.",Vector2(110,355),67)
	text("A room.",Vector2(110,432),67)
	text("Your rules.",Vector2(110,509),67,gold)
	text("Pick a deck on your iPhone.",Vector2(110,570),26,muted)
	for i in range(2):
		var p = room.players[i] if i < room.players.size() else {}
		var y = 660+i*80
		text("0"+str(i+1),Vector2(110,y),32,muted)
		text(p.get("name","Waiting for a trainer"),Vector2(180,y),29)
		text(p.get("deckName","Join with your iPhone"),Vector2(180,y+28),18,muted)
	panel(Rect2(1440,235,410,595))
	text("JOIN FROM YOUR IPHONE",Vector2(1480,290),20,muted)
	text(room.code,Vector2(1480,365),62,gold)
	if qr: draw_texture_rect(qr,Rect2(1495,405,300,300),false)
	text("Scan inside Pokémon Arena",Vector2(1480,755),21)
	var addresses = info.get("addresses",[])
	text(addresses[0] if addresses.size() else "Local network",Vector2(1480,795),19,muted)
	text("151 ORIGINAL POKÉMON · YOUR LIVING ROOM LEAGUE",Vector2(65,990),22,muted)

func battle():
	text("ROOM "+str(room.code),Vector2(1630,65),23,gold)
	var active_name = ""
	for i in range(game.players.size()):
		var p = game.players[i]
		if int(p.id) == int(game.activePlayer): active_name = p.name
		player_panel(p,i)
	centered("OPENING HAND" if game.phase == "SETUP" else "TURN "+str(int(game.turn)),57,25,gold)
	var status = active_name + "’s turn"
	if game.phase == "SETUP": status = "Choose your opening Pokémon on your phone"
	elif game.get("waitingFor",[]).size(): status = "Make your choice on your phone"
	elif game.phase == "FINISHED": status = "Replay or exit from your phone"
	centered(status,99,22,muted)
	if game.phase == "FINISHED" and cue.is_empty():
		var title = "An even match"
		for p in game.players:
			if p.id == game.winner: title = str(p.name)+" wins!"
		panel(Rect2(500,280,920,150),Color("081a2be8"))
		centered(title,370,67,gold)
	var logs = game.get("logs",[])
	if logs.size(): centered(logs[-1].text,1040,20,muted)

func player_panel(p: Dictionary, side: int):
	var x = 65.0 if side == 0 else 1335.0
	panel(Rect2(x-10,163,530,151),Color("102439db"))
	text("HOME TRAINER" if side == 0 else "AWAY TRAINER",Vector2(x,195),16,muted)
	text(p.name,Vector2(x,243),43,gold if int(p.id)==int(game.activePlayer) else pale)
	for n in range(6):
		if n<int(p.prizes) and back: draw_texture_rect(back,Rect2(x+n*27,267,18,27),false)
		else: draw_rect(Rect2(x+n*27,267,18,27),Color("263d50"))
	text(str(int(p.prizes))+" PRIZES",Vector2(x+180,290),18,muted)
	var deck_x = 70 if side==0 else 1770
	if back:
		for n in range(3): draw_texture_rect(back,Rect2(deck_x+n*3,390-n*3,75,105),false)
	text(str(int(p.deckCount)),Vector2(deck_x+20,525),24,gold)
	var active = p.active
	panel(Rect2(x-10,615,530,170),Color("102439d9"))
	if active.card:
		card_art(active.card,Rect2(x+6,625,104,146))
		text(active.card.name,Vector2(x+130,654),31)
		text(str(int(active.hp))+" / "+str(int(active.card.hp))+" HP",Vector2(x+130,696),30,gold)
		draw_rect(Rect2(x+130,711,340,7),Color("314858"))
		draw_rect(Rect2(x+130,711,340*clampf(float(active.hp)/maxf(1,float(active.card.hp)),0,1),7),Color("8cdeb4"))
		text(str(active.energy.size())+" ENERGY  ·  "+"  ".join(active.conditions),Vector2(x+130,753),18,muted)
	else: text("Choose on your phone",Vector2(x+25,695),29,muted)
	for n in range(5):
		var bx = x+n*105
		var slot = p.bench[n]
		panel(Rect2(bx,825,94,146),Color("173044b0"))
		if slot.card:
			card_art(slot.card,Rect2(bx+3,828,88,123))
			draw_rect(Rect2(bx,939,94,32),Color("071623ed"))
			text(str(int(slot.hp))+" HP · "+str(slot.energy.size())+" E",Vector2(bx+4,962),14)
	text(str(int(p.handCount))+" IN HAND     "+str(int(p.deckCount))+" IN DECK     "+str(p.discard.size())+" DISCARDED",Vector2(x,1000),18,muted)

func draw_cards(p: float):
	var side = 0
	if game:
		for i in range(game.players.size()):
			if int(game.players[i].id) == int(cue.player): side = i
	var start = Vector2(110,440) if side == 0 else Vector2(1810,440)
	var target = Vector2(450,900) if side == 0 else Vector2(1370,900)
	var count = int(cue.get("count",1))
	centered("DRAW "+str(count)+(" CARD" if count==1 else " CARDS"),260,37,gold)
	for n in range(count):
		var t = clampf((p-float(n)*0.1)/maxf(0.35,1.0-(count-1)*0.1),0,1)
		if t<=0 or t>=1: continue
		var at = start.lerp(target,t)
		at.y -= sin(t*PI)*220
		var rect = Rect2(at-Vector2(40,56),Vector2(80,112))
		if back: draw_texture_rect(back,rect,false)
		else: panel(rect,Color("2761aa"))
