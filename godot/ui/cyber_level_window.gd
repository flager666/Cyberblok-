class_name CyberLevelWindow
extends GameWindow
## Shown once the cable is in, before the flight: one press picks the level and launches.

signal picked(level: StringName)


func _init(s: Story) -> void:
	super(s)
	wide = 720 if Kit.touch else 460
	whole = false
	sheet.set_meta(&"line", Color(Kit.SKY, 0.7))


func fill() -> void:
	head.add_child(Kit.label(Kit.t("POŁĄCZENIE Z RDZENIEM"), 12, Kit.SKY))
	head.add_child(Kit.label(Kit.t("Poziom trudności"), 32, Color.WHITE, Kit.display))
	var last: StringName = CyberRecords.read("settings", "difficulty", &"normal")
	var many := grid(3 if Kit.touch else 1)
	for d in CyberWorld.DIFFICULTIES:
		var b := Kit.press("", tap(func() -> void: picked.emit(d)), {"fill": Color("111c29")})
		b.name = "level_" + d
		b.size_flags_horizontal = SIZE_EXPAND_FILL
		if d == last:
			b.set_meta(&"first", true)
		var col := Kit.column(0)
		col.add_child(Kit.para(CyberRecords.DIFFICULTY_LABELS[d][0], 21, Kit.TEXT, Kit.display))
		col.add_child(Kit.para(CyberRecords.DIFFICULTY_LABELS[d][1], 13, Color("cbd5e1")))
		LogsWindow.hug(b, col, 13)
		many.add_child(b)
	many.size_flags_horizontal = SIZE_EXPAND_FILL
	body.add_child(many)


func _unhandled_key_input(event: InputEvent) -> void:
	var n: int = event.keycode - KEY_1 if event is InputEventKey and event.pressed and not event.echo else -1
	if n >= 0 and n < CyberWorld.DIFFICULTIES.size():
		clicked.emit()
		picked.emit(CyberWorld.DIFFICULTIES[n])
		get_viewport().set_input_as_handled()
