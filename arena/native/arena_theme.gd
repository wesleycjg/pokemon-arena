extends RefCounted

static func create() -> Theme:
	var theme = Theme.new()
	theme.default_font = load("res://assets/fonts/BaiJamjuree-Regular.ttf")
	theme.default_font_size = 22
	theme.set_font("font","Label",load("res://assets/fonts/BaiJamjuree-SemiBoldItalic.ttf"))
	for kind in ["Button", "OptionButton", "CheckButton", "Label"]:
		theme.set_color("font_color",kind,Color("f4f4f6"))
	for kind in ["Button", "OptionButton", "CheckButton"]:
		for state in ["normal","hover","pressed","focus"]:
			var style = preload("res://cut_box.gd").new()
			style.fill = Color("35415a") if kind!="Button" else Color("f5f81c")
			style.cut = 13.0
			style.stroke = Color("7ee6ff") if kind!="Button" else Color("f5f81c")
			style.glow = false
			style.margins(14)
			if state=="focus":
				style.fill = Color.TRANSPARENT
				style.stroke = Color("9de8d0")
			theme.set_stylebox(state,kind,style)
		for state in ["font_color","font_hover_color","font_pressed_color","font_focus_color"]:
			theme.set_color(state,kind,Color("f4f4f6") if kind!="Button" else Color("19253b"))
	var popup = StyleBoxFlat.new()
	popup.bg_color = Color("19253b")
	popup.set_content_margin_all(16)
	theme.set_stylebox("panel","PopupMenu",popup)
	return theme
