extends RefCounted
## Public catalog metadata only. A play log identifies a revealed card, never a hand.
static var cards: Array = []

static func index() -> Array:
	if cards.is_empty(): cards = JSON.parse_string(FileAccess.get_file_as_string("res://card_art.json"))
	return cards

static func trainer(cue: Dictionary):
	if cue.get("card") is Dictionary: return cue.card
	var title = str(cue.get("title",""))
	var name = ""
	for player in cue.get("after",{}).get("players",[]):
		if player.id != cue.get("player"): continue
		var prefix = str(player.name)+" plays "
		if title.begins_with(prefix) and title.ends_with("."): name = title.trim_prefix(prefix).trim_suffix(".")
	if name.is_empty(): return null
	# Prefer an exact, already-public print on the board/discard over catalog art.
	var public_cards = [cue.get("after",{}).get("stadium")]
	for p in cue.get("after",{}).get("players",[]):
		public_cards.append_array(p.get("discard",[]))
		for slot in [p.active]+p.bench: public_cards.append_array(slot.get("tools",[]))
	for card in public_cards:
		if card is Dictionary and card.get("name")==name and card.get("kind")=="TRAINER": return card
	for card in index():
		if card.name==name and card.kind=="TRAINER": return card
	return {"name":name,"kind":"TRAINER"}

static func path_for(root: String, card: Dictionary) -> String:
	var key = str(card.get("fullName",""))
	if key.is_empty() or "/" in key or "\\" in key or key in [".",".."]: return ""
	for extension in [str(card.get("artworkFormat","jpg")),"png","jpg","webp"]:
		if not extension in ["jpg","png","webp"]: continue
		var file = root.path_join("art").path_join(key+"."+extension)
		if FileAccess.file_exists(file): return file
	return ""
