extends Control
var recap_id = ""
var recap_start = 0

var asset_root = ""
var room = {}
var game = null
var info = {}
var cue = {}
var cue_time = 0.0
var stadium = null
var connected = false
var qr: Texture2D
var textures = {}
var font = preload("res://assets/fonts/BaiJamjuree-Regular.ttf")
var heading_font = preload("res://assets/fonts/BaiJamjuree-BoldItalic.ttf")
var subheading_font = preload("res://assets/fonts/BaiJamjuree-SemiBoldItalic.ttf")
var gold = Color("f5f81c")
var pale = Color("f4f4f6")
var muted = Color("b2afb9")
var back: Texture2D
var venue_name = "Pallet Town"
var venue_caption = "KANTO TOUR"
var reduced = false
const CardArt = preload("res://card_art.gd")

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
	var key = str(card.get("fullName",""))
	if textures.has(key): return textures[key]
	var file = CardArt.path_for(asset_root,card)
	if file.is_empty(): return null
	var image = Image.load_from_file(file)
	if image.is_empty(): return null
	image.generate_mipmaps()
	var result = ImageTexture.create_from_image(image)
	textures[key] = result
	return result

func card_art(card, rect: Rect2, tint = Color.WHITE):
	var tex = texture(card)
	if tex: draw_texture_rect(tex, rect, false, tint)
	else:
		panel(rect,Color("23465cf5"),true)
		var label = str(card.get("name","Card")) if card else "Card"
		draw_multiline_string(subheading_font,rect.position+Vector2(12,32),label,HORIZONTAL_ALIGNMENT_CENTER,rect.size.x-24,mini(24,int(rect.size.x/7)),3,pale)
		draw_circle(rect.get_center(),rect.size.x*0.16,Color("8bdce448"))
		draw_arc(rect.get_center(),rect.size.x*0.16,0,TAU,40,Color("8bdce4"),2,true)

func text(value, at: Vector2, size = 24, color = pale):
	var face = heading_font if size>=37 else subheading_font if size>=23 else font
	if size>=37:
		draw_string_outline(face,at,str(value),HORIZONTAL_ALIGNMENT_LEFT,-1,size,3,Color("3bdbff30"))
	draw_string(face, at, str(value), HORIZONTAL_ALIGNMENT_LEFT, -1, size, color)

func centered(value, y: float, size = 32, color = pale):
	var face = heading_font if size>=37 else subheading_font if size>=23 else font
	var width = face.get_string_size(str(value), HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
	text(value, Vector2((1920-width)/2, y), size, color)

func panel(rect: Rect2, color = Color("183b52f2"), card_holder = false):
	if card_holder:
		var holder = StyleBoxFlat.new()
		holder.bg_color = color
		holder.border_color = Color("7ee6ff70")
		holder.set_border_width_all(1)
		draw_style_box(holder,rect)
		return
	var style = preload("res://cut_box.gd").new()
	style.fill = color
	style.dotted = game == null
	style.cut = 26.0 if rect.size.y>200 else 16.0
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
	if not cue.is_empty() or (game != null and game.phase == "FINISHED" and room.get("insights") and Time.get_ticks_msec()-recap_start < 8400): queue_redraw()

func _draw():
	draw_rect(Rect2(0,0,1920,145), Color("19253be6"))
	draw_rect(Rect2(0,800,1920,280), Color("19253be6"))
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
		var p = stadium.cue_progress() if stadium else clampf((Time.get_ticks_msec()/1000.0-cue_time)/(float(cue.duration)/1000.0),0,1)
		if cue.kind == "intro":
			panel(Rect2(280,330,1360,220),Color("18445cf2"))
			centered("MEET YOUR RIVAL",395,22,gold)
			centered(cue.title,480,38 if str(cue.title).length()>32 else 54,pale)
		elif cue.kind == "rule":
			panel(Rect2(360,190,1200,165),Color("153347f2"))
			centered(cue.get("title","CARD EFFECT"),247,34,gold)
			centered(cue.get("detail",""),310,25,pale)
		elif cue.kind == "trainer":
			trainer_reveal(p)
		elif cue.kind == "draw":
			draw_cards(p)
		else:
			panel(Rect2(600,190,720,112),Color("071a2be8"))
			centered(cue.get("title",""),257,38,gold)
			if cue.kind=="attack": damage_counter(p)

func damage_readout() -> Dictionary:
	if preload("res://move_presentation.gd").is_support(cue): return {"number":"","caption":""}
	# Never invent an attack's printed damage or remaining HP for a knockout.
	var damage = cue.get("damage")
	if damage==null: return {"number":"K.O." if cue.get("knockedOut",false) else "", "caption":"KNOCKOUT"}
	if int(damage)<=0: return {"number":"0", "caption":"NO DAMAGE"}
	return {"number":str(int(damage)), "caption":"DAMAGE · K.O." if cue.get("knockedOut",false) else "DAMAGE"}

func damage_counter(p: float):
	var hit = preload("res://attack_timing.gd").impact(cue)
	if stadium: p=stadium.cue_progress()
	if p<hit or (stadium and not stadium.impact_sent): return
	var readout = damage_readout()
	if readout.number.is_empty(): return
	var age = clampf((p-hit)/(1.0-hit),0,1)
	var at = stadium.damage_position() if stadium else Vector2(1360,440)
	var alpha = 1.0 if reduced else 1.0-smoothstep(0.82,1.0,age)
	var scale_factor = 1.0 if reduced else 1.0+sin(clampf(age/0.20,0,1)*PI)*0.18
	if not reduced: at.y -= smoothstep(0,1,age)*28
	draw_set_transform(at,0,Vector2.ONE*scale_factor)
	var plate = Rect2(-125,-66,250,126)
	panel(plate,Color(0.025,0.07,0.12,0.90*alpha))
	draw_line(Vector2(-82,50),Vector2(82,50),Color(0.96,0.97,0.11,alpha),3,true)
	var width = heading_font.get_string_size(readout.number,HORIZONTAL_ALIGNMENT_LEFT,-1,78).x
	draw_string_outline(heading_font,Vector2(-width/2,8),readout.number,HORIZONTAL_ALIGNMENT_LEFT,-1,78,5,Color(0.03,0.08,0.14,alpha))
	draw_string(heading_font,Vector2(-width/2,8),readout.number,HORIZONTAL_ALIGNMENT_LEFT,-1,78,Color(1,1,1,alpha))
	var caption_width = subheading_font.get_string_size(readout.caption,HORIZONTAL_ALIGNMENT_LEFT,-1,18).x
	draw_string(subheading_font,Vector2(-caption_width/2,37),readout.caption,HORIZONTAL_ALIGNMENT_LEFT,-1,18,Color(0.96,0.97,0.11,alpha))
	draw_set_transform(Vector2.ZERO)

func trainer_reveal(p: float):
	var card = CardArt.trainer(cue)
	var arrival = 1.0 if reduced else smoothstep(0.0,0.22,p)
	var exit = 0.0 if reduced else smoothstep(0.84,1.0,p)
	var scale_factor = lerpf(0.88,1.0,arrival)-exit*0.035
	var size = Vector2(302,423)*scale_factor
	var at = Vector2(960,482)+Vector2(0,(1.0-arrival)*55-exit*24)
	for n in range(4,0,-1):
		var halo = Rect2(at-size/2-Vector2.ONE*n*5,size+Vector2.ONE*n*10)
		draw_rect(halo,Color(0.28,0.72,0.84,0.035))
	card_art(card,Rect2(at-size/2,size))
	panel(Rect2(690,725,540,90),Color("102c40f2"))
	centered("TRAINER PLAYED",752,16,Color("8bdce4"))
	var label = str(card.get("name","Trainer card")) if card else str(cue.get("title","Trainer card"))
	centered(label,791,25 if label.length()>26 else 30,pale)

func lobby():
	var training = room.get("testDeck") != null
	var gym = room.get("challenge")
	panel(Rect2(70,210,585,605),Color("19253bef"))
	text("POKÉMON ARENA",Vector2(110,265),20,gold)
	text("Best" if room.get("series") else "Loan" if training else str(gym.badge) if gym else "A new way",Vector2(110,355),58)
	text("of" if room.get("series") else "deck" if training else "Badge" if gym else "to play",Vector2(110,432),67)
	text("three." if room.get("series") else "practice" if training else "Challenge" if gym else "together.",Vector2(110,509),58,gold)
	text("Temporary cards · no progress" if training else str(gym.leader)+" · "+str(gym.get("deckName","Gym team")) if gym else "Collect. Build. Battle.",Vector2(110,570),25,muted)
	for i in range(2):
		var p = room.players[i] if i < room.players.size() else {}
		var y = 660+i*80
		text("0"+str(i+1),Vector2(110,y),32,muted)
		text(p.get("name","Waiting for a trainer"),Vector2(180,y),29)
		text((str(room.get("opponentDifficulty","standard"))+" · " if p.get("isDemo",false) else "")+p.get("deckName","Join with your iPhone"),Vector2(180,y+28),18,muted)
	panel(Rect2(1440,235,410,595))
	text("JOIN FROM YOUR IPHONE",Vector2(1480,290),20,muted)
	text(room.code,Vector2(1480,365),62,gold)
	if qr: draw_texture_rect(qr,Rect2(1495,405,300,300),false)
	text("Scan inside Pokémon Arena",Vector2(1480,755),21)
	var addresses = info.get("addresses",[])
	text(addresses[0] if addresses.size() else "Local network",Vector2(1480,795),19,muted)
	text("151 ORIGINAL POKÉMON · YOUR LIVING ROOM LEAGUE",Vector2(65,990),22,muted)
	var pairing = room.get("profilePairing",[])
	if pairing.size():
		panel(Rect2(720,830,640,140),Color("19253bf5"))
		text("PAIR YOUR TRAINER PROFILE ONCE",Vector2(750,865),17,gold)
		for i in range(pairing.size()):
			var x = 750+i*305
			text(str(pairing[i].name).to_upper(),Vector2(x,901),15,muted)
			text(pairing[i].code,Vector2(x,940),28,pale)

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
		if room.get("series") and room.series.state == "finished":
			for p in room.series.players:
				if p.playerId == room.series.winner: title = str(p.name)+" takes the series!"
		panel(Rect2(350,280,1220,150),Color("081a2be8"))
		centered(title,370,42 if title.length()>24 else 67,gold)
		var ending = game.get("ending")
		var ending_text = str(ending.get("text", "")) if ending is Dictionary else "The ending reason was not recorded for this match."
		draw_multiline_string(font,Vector2(390,400),ending_text,HORIZONTAL_ALIGNMENT_CENTER,1140,20,2,pale)
		var gym = room.get("challenge")
		if gym:
			var result = gym.get("result")
			var caption = "Confirming challenge result…"
			if result:
				caption = str(gym.badge)+" Badge earned!" if result.badgeAwarded else "Challenge won · badge already earned" if result.outcome=="win" else "No badge awarded · rematch "+str(gym.leader)+" on your phone"
			panel(Rect2(500,435,920,90),Color("081a2be8"))
			centered(caption,491,28,gold)
	if room.get("series"):
		var scores = []
		for p in room.series.players: scores.append(str(p.name)+" "+str(int(p.wins)))
		centered("LEAGUE · "+"  –  ".join(scores),960,27,gold)
	var report = room.get("insights")
	if game.phase == "FINISHED" and cue.is_empty() and report:
		var highlights = report.get("highlights",[])
		if highlights.size():
			if recap_id != report.matchId:
				recap_id = report.matchId
				recap_start = Time.get_ticks_msec()
			var index = mini(highlights.size()-1,int((Time.get_ticks_msec()-recap_start)/2800))
			var e = highlights[index]
			var trainer = "Trainer"
			for p in report.players:
				if p.id == e.player: trainer = p.name
			var line = str(e.get("name","Battle moment"))
			if e.kind == "damage": line = trainer+": "+line+" · "+str(int(e.amount))+" damage"
			elif e.kind == "prize": line = trainer+" took "+str(int(e.amount))+" Prize cards"
			elif e.kind == "knockout": line += " was knocked out"
			elif e.kind == "evolve": line = trainer+" evolved "+line
			panel(Rect2(500,555,920,140),Color("081a2be8"))
			centered("MATCH HIGHLIGHTS",600,20,gold)
			centered(line,650,22 if line.length()>55 else 26,pale)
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
	panel(Rect2(x-10,595,530,190),Color("102439e8"),true)
	if active.card:
		card_art(active.card,Rect2(x+12,617,104,146))
		text(active.card.name,Vector2(x+145,644),31)
		text(str(int(active.hp))+" / "+str(int(active.card.hp))+" HP",Vector2(x+145,690),30,gold)
		draw_rect(Rect2(x+145,711,320,7),Color("314858"))
		draw_rect(Rect2(x+145,711,320*clampf(float(active.hp)/maxf(1,float(active.card.hp)),0,1),7),Color("8cdeb4"))
		text(str(active.energy.size())+" ENERGY  ·  "+"  ".join(active.conditions),Vector2(x+145,755),18,muted)
	else: text("Choose on your phone",Vector2(x+25,695),29,muted)
	for n in range(5):
		var bx = x+n*108
		var slot = p.bench[n]
		panel(Rect2(bx,825,100,151),Color("173044d9"),true)
		if slot.card:
			card_art(slot.card,Rect2(bx+12,837,76,106))
			draw_rect(Rect2(bx+10,950,80,18),Color("071623ed"))
			text(str(int(slot.hp))+" HP · "+str(slot.energy.size())+" E",Vector2(bx+12,965),13)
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
