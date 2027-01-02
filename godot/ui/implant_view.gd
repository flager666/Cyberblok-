class_name ImplantView
extends Control
## What the implant shows Fagatka in the prologue: a retina update that nobody asked her about.
## The plan and the texts: src/three/prologueShots.ts.

var _eye := ColorRect.new()
var _lids := ColorRect.new()
var _card := PanelContainer.new()
var _bar := ColorRect.new()
var _share: Label


func _ready() -> void:
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_IGNORE
	var texts: Dictionary = Prologue.PLAN.texts
	for sheet: Array in [[_eye, "implant"], [_lids, "lids"]]:
		sheet[0].material = ShaderMaterial.new()
		sheet[0].material.shader = load("res://shaders/%s.gdshader" % sheet[1])
		sheet[0].mouse_filter = MOUSE_FILTER_IGNORE
		sheet[0].set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	add_child(_eye)
	var middle := CenterContainer.new()
	middle.mouse_filter = MOUSE_FILTER_IGNORE
	middle.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	middle.add_child(_card)
	add_child(middle)
	# Her lids close over the message too
	add_child(_lids)
	var box := StyleBoxFlat.new()
	box.bg_color = Color(Color("150508"), 0.8)
	box.border_color = Color("ff3b4e")
	box.set_border_width_all(1)
	box.border_width_left = 4
	box.content_margin_left = 20
	box.content_margin_right = 20
	box.content_margin_top = 14
	box.content_margin_bottom = 14
	_card.add_theme_stylebox_override(&"panel", box)
	_card.mouse_filter = MOUSE_FILTER_IGNORE
	_card.custom_minimum_size.x = 430 if Kit.touch else 560
	var lines := Kit.column(4)
	_card.add_child(lines)
	var small := 11 if Kit.touch else 13
	lines.add_child(Kit.label(Kit.t(texts.head), small, Color("ff7c88")))
	lines.add_child(Kit.label(Kit.t(texts.title), 22 if Kit.touch else 29, Color.WHITE, Kit.display))
	lines.add_child(Kit.label(Kit.t(texts.overdue), small + 2, Color("ffd7db")))
	var track := ColorRect.new()
	track.color = Color(Color("ff3b4e"), 0.22)
	track.custom_minimum_size.y = 8
	_bar.color = Color("ff3b4e")
	_bar.set_anchors_and_offsets_preset(PRESET_LEFT_WIDE)
	track.add_child(_bar)
	lines.add_child(track)
	var foot := Kit.row(8)
	lines.add_child(foot)
	var busy := Kit.label(Kit.t(texts.busy), small, Color("ff9aa4"))
	busy.size_flags_horizontal = SIZE_EXPAND_FILL
	foot.add_child(busy)
	_share = Kit.label("0%", small, Color("ff9aa4"))
	foot.add_child(_share)


## `age`: seconds since the eye opened.
func show_at(age: float) -> void:
	var at := {}
	for name: String in Prologue.PLAN.implant:
		at[name] = Prologue.keyed(Prologue.PLAN.implant[name], age)
	for name: String in ["blur", "noise", "pulse"]:
		_eye.material.set_shader_parameter(name, at[name])
	_eye.material.set_shader_parameter(&"age", age)
	_lids.material.set_shader_parameter(&"open", at.lids)
	# It tears and jumps with the picture
	var jump := fposmod(sin(floorf(age * 24) * 12.9898) * 43758.5453, 1.0) - 0.5
	_card.get_parent().position.x = jump * 46 * at.noise * at.noise
	_card.modulate.a = at.text * (1.0 - 0.5 * at.noise * absf(jump))
	_bar.anchor_right = at.done
	_share.text = "%d%%" % roundi(at.done * 100)
