extends RefCounted
## Classify from public card text and applied damage, never private selections.
## A printed damaging move that misses/gets blocked is still an attack attempt.
static func is_support(cue: Dictionary) -> bool:
	if cue.get("kind")!="attack" or cue.get("knockedOut",false): return false
	if float(cue.get("damage",0) if cue.get("damage")!=null else 0)>0: return false
	var card = cue.get("card")
	if not card:
		for player in cue.get("before",{}).get("players",[]):
			if player.id==cue.get("player"): card=player.get("active",{}).get("card")
	if not card: return false
	var move = null
	for attack in card.get("attacks",[]):
		if attack.get("name")==cue.get("title"): move=attack; break
	if not move or not move.has("damage") or not str(move.damage).strip_edges().is_empty(): return false
	# Counter placement and bench-only damage can have no printed damage number.
	var last_hit = 0
	for hit in cue.get("before",{}).get("hits",[]): last_hit=maxi(last_hit,int(hit.id))
	for hit in cue.get("after",{}).get("hits",[]):
		if int(hit.id)>last_hit and hit.get("player")==cue.get("player") and float(hit.get("amount",0))>0: return false
	for old in cue.get("before",{}).get("players",[]):
		for next in cue.get("after",{}).get("players",[]):
			if old.id!=next.id: continue
			var a=[old.get("active",{})]+old.get("bench",[])
			var b=[next.get("active",{})]+next.get("bench",[])
			for i in range(mini(a.size(),b.size())):
				if a[i].get("card") and b[i].get("card") and a[i].card.fullName==b[i].card.fullName and float(b[i].get("damage",0))>float(a[i].get("damage",0)): return false
	return true
