extends SceneTree
# Instantiates presentation scripts without adding the game node to the scene tree:
# no bridge connection, household room or audio playback.
class StageStub extends RefCounted:
	var selected = ""
	func set_location(id): selected = id
func _initialize():
	var main = load("res://main.gd").new()
	var hud = load("res://hud.gd").new()
	main.stadium = StageStub.new()
	main.hud = hud
	main.venue_mode = "cinnabar"
	main.apply_venue()
	assert(main.stadium.selected == "cinnabar")
	main.room = {"challenge":{"id":"boulder","badge":"Boulder","leader":"Brock","venue":"moon"}}
	main.apply_venue()
	assert(main.stadium.selected == "moon")
	assert(hud.venue_name == "Mt. Moon")
	assert(hud.venue_caption.contains("BOULDER BADGE CHALLENGE"))
	main.venue_mode = "seafoam"
	main.apply_venue()
	assert(main.stadium.selected == "moon")
	main.room = {"challenge":null}
	main.apply_venue()
	assert(main.stadium.selected == "seafoam")
	main.room = {"challenge":{"id":"cascade","badge":"Cascade","leader":"Misty","venue":"cerulean"}}
	main.apply_venue()
	assert(main.stadium.selected == "cerulean")
	assert(hud.venue_caption.contains("CASCADE BADGE CHALLENGE · MISTY"))
	main.room = {"challenge":null,"testDeck":{"mode":"loan"}}
	main.apply_venue()
	assert(main.stadium.selected == "seafoam")
	assert(hud.venue_caption.contains("LOAN-DECK PRACTICE"))
	main.room = {"series":{"state":"active"}}
	main.apply_venue()
	assert(hud.venue_caption.contains("LIVING ROOM LEAGUE"))
	main.express = true
	assert(main.presentation_duration(2500) == 750)
	main.reduced = true
	assert(main.presentation_duration(2500) == 450)
	hud.free()
	main.free()
	print("Gym presentation: fixed Mt. Moon and restored Quick Battle scenery passed.")
	quit(0)
