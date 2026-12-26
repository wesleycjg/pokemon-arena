extends RefCounted
## Renderer selection remains a launch-time option. Never silently switch APIs.
const PRESETS = {
	"performance":{"shadows":false,"reflections":false,"ao":false,"glow":false,"detail":false,"particles":0.45,"msaa":1},
	"balanced":{"shadows":true,"reflections":true,"ao":false,"glow":true,"detail":true,"particles":0.75,"msaa":1},
	"cinematic":{"shadows":true,"reflections":true,"ao":true,"glow":true,"detail":true,"particles":1.0,"msaa":2}
}
static func normalized(value: String) -> String:
	return value if PRESETS.has(value) else "balanced"
static func resolve(value: String) -> Dictionary:
	return PRESETS[normalized(value)].duplicate()
static func migrate(settings: ConfigFile) -> String:
	return normalized(str(settings.get_value("display","quality","performance" if settings.get_value("display","low",false) else "balanced")))
