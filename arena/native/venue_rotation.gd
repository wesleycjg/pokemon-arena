extends RefCounted

const COUNT = 8
var state = {"room":"","phase":"LOBBY","turn":0,"index":0,"seen_game":false}

func restore(saved):
	if not saved is Dictionary: return
	for key in state:
		if saved.has(key): state[key] = saved[key]
	state.index = posmod(int(state.index),COUNT)

func observe(code: String, game):
	var before = state.duplicate()
	if code!=state.room:
		state = {"room":code,"phase":"LOBBY","turn":0,"index":0,"seen_game":false}
	if game==null:
		state.phase = "LOBBY"
		state.turn = 0
	else:
		var phase = str(game.phase)
		var turn = int(game.get("turn",0))
		var next_match = not state.seen_game or state.phase=="LOBBY" or (state.phase=="FINISHED" and phase!="FINISHED") or (phase=="SETUP" and turn<int(state.turn))
		if next_match:
			if state.seen_game: state.index = (int(state.index)+1)%COUNT
			state.seen_game = true
		state.phase = phase
		state.turn = turn
	return state!=before
