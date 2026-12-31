class_name StoryHud
extends Control
## What is on the screen while walking: act, place and task, the traits, buttons, the thing within
## reach and the terminal's list of things. On a phone only what is needed.

signal inventory_wanted
signal saves_wanted
signal pause_wanted
signal restart_wanted
signal camera_wanted
## One of the settings changed
signal settings_changed
signal used(thing: Dictionary)

const ACTS := ["", "AKT I · STAN UMYSŁU", "AKT II · NIEPROSZONY GOŚĆ", "AKT III · PIONIZACJA", "AKT IV · PROTOKÓŁ WITEK", "AKT V · NOWY RDZEŃ"]
const FLOORS := {"street": "Level 0", "alley": "Level 0 · Zaułek", "shed": "Level 0 · Szopa", "server_room": "Level -2", "basement": "Level -2", "danek_den": "Level -2"}
const AUTONOMY_FULL := 10.0
const TOAST_TIME := 4.4
const XP_TIME := 2.4
const TONES := {"credit": Color("fbbf24"), "warn": Color("fb923c"), "info": Color("7dd3fc")}

var near := {}
var objects: Array = []
var behind := true
## Nothing but talks and windows: no list of things, no bar
var busy := false

var _state := {}
var _menu := false
var _whole_task := false
var _toast := {}
var _toast_left := 0.0
var _xp_left := 0.0
var _xp_seen: Variant = null
var _room := MarginContainer.new()
var _over := Control.new()
var _bar: PanelContainer
var _toast_box := PanelContainer.new()
var _xp_box := PanelContainer.new()


func _ready() -> void:
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_IGNORE
	for c: Control in [_room, _over]:
		c.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
		c.mouse_filter = MOUSE_FILTER_IGNORE
		add_child(c)
	for c: Control in [_toast_box, _xp_box]:
		c.mouse_filter = MOUSE_FILTER_IGNORE
		c.visible = false
		add_child(c)


func show_state(state: Dictionary) -> void:
	var gain: Variant = state.get("lastXpEvent")
	if gain is Dictionary and gain.id != _xp_seen:
		_xp_seen = gain.id
		_flash_xp(gain)
	var t: Variant = state.get("toast")
	if t is Dictionary and t.id != _toast.get("id"):
		_toast = t
		_toast_left = TOAST_TIME
		_draw_toast()
	_state = state
	redraw()


## A loaded game: what was gained before is not news.
func forget() -> void:
	_xp_left = 0
	_xp_box.visible = false


func show_near(thing: Dictionary) -> void:
	near = thing
	_draw_over()


func _process(delta: float) -> void:
	if _toast_left > 0:
		_toast_left -= delta
		_toast_box.visible = _toast_left > 0
		_toast_box.modulate.a = clampf(_toast_left / 0.3, 0, 1)
		_toast_box.size = Vector2.ZERO
		_toast_box.position = Vector2((size.x - _toast_box.size.x) / 2, size.y - (150 if Kit.touch else 118) - _toast_box.size.y)
		if busy:
			_toast_box.position.y = 14 if Kit.touch else 96
	if _xp_left > 0:
		_xp_left -= delta
		_xp_box.visible = _xp_left > 0
		_xp_box.modulate.a = clampf(_xp_left / 0.4, 0, 1)
		_xp_box.position = Vector2(size.x - _xp_box.size.x - 16, 66 if Kit.touch else 112)


func _draw_toast() -> void:
	Kit.empty(_toast_box)
	var color: Color = TONES.get(_toast.get("tone", "info"), Kit.PALE)
	_toast_box.add_theme_stylebox_override(&"panel", Kit.box(Color("0b1016f2"), Color(color, 0.7), 1, 11))
	var l := Kit.label(Kit.t(_toast.text), 13, color.lightened(0.2), Kit.sans_medium)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var wide := l.get_theme_font(&"font").get_string_size(l.text, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x
	if wide > 520:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.custom_minimum_size.x = 520
	_toast_box.add_child(l)
	_toast_box.visible = true


func _flash_xp(gain: Dictionary) -> void:
	Kit.empty(_xp_box)
	_xp_box.add_theme_stylebox_override(&"panel", Kit.box(Color("0b1016eb"), Color(Kit.SKY, 0.6), 1, 8))
	_xp_box.add_child(Kit.mixed([["+%d XP" % gain.amount, Kit.PALE, Kit.mono_bold], [gain.get("label", ""), Kit.DIM]], 12))
	_xp_box.get_child(0).custom_minimum_size.x = 260
	_xp_left = XP_TIME


func redraw() -> void:
	Kit.empty(_room)
	if not _state:
		return
	var edge := 10 if Kit.touch else 16
	for m: String in ["left", "right", "top", "bottom"]:
		_room.add_theme_constant_override("margin_" + m, edge)
	var col := Kit.column(0)
	col.mouse_filter = MOUSE_FILTER_IGNORE
	_room.add_child(col)
	var top := Kit.row(10)
	top.mouse_filter = MOUSE_FILTER_IGNORE
	col.add_child(top)
	var room := Kit.gap()
	room.size_flags_horizontal = SIZE_EXPAND_FILL
	if not (Kit.touch and busy):
		top.add_child(_task_card())
	top.add_child(room)
	top.add_child(_right_phone() if Kit.touch else _right())
	var rest := Kit.gap()
	rest.size_flags_vertical = SIZE_EXPAND_FILL
	col.add_child(rest)
	if not Kit.touch and not busy:
		col.add_child(_status())
	if _menu:
		_draw_menu()
	_draw_over()


# ── Top left ─────────────────────────────────────────────────────────────────────────────────────

func _task_card() -> PanelContainer:
	var f: Dictionary = _state.flags
	var phone := Kit.touch
	var p := Kit.panel(Color("0b0f15e6"), Color(Kit.LINE, 0.8), 10 if phone else 13)
	p.size_flags_vertical = SIZE_SHRINK_BEGIN
	p.custom_minimum_size.x = minf(360, size.x * 0.44) if phone else 448.0
	p.mouse_filter = MOUSE_FILTER_STOP if phone else MOUSE_FILTER_IGNORE
	p.gui_input.connect(func(e: InputEvent) -> void:
		if phone and e is InputEventMouseButton and e.pressed:
			_whole_task = not _whole_task
			redraw.call_deferred())
	var col := Kit.column(3)
	p.add_child(col)
	var line := Kit.row(7)
	var small := 10 if phone else 11
	line.add_child(Kit.label(Kit.t(ACTS[_state.act]), small, Kit.SKY))
	line.add_child(Kit.label("·", small, Color("475569")))
	line.add_child(Kit.line(StoryData.MAPS[_state.mapId].title, small, Color("cbd5e1")))
	if not Input.get_connected_joypads().is_empty() and not phone:
		line.add_child(Kit.label("PAD", small, Kit.GREEN, Kit.mono_bold))
	col.add_child(line)
	var goal := StoryGoals.current(_state.act, _state.mapId, f)
	var text := Kit.t(goal)
	if phone and not _whole_task:
		# The line above names the place already
		if " — " in goal:
			for cut: String in [" — ", ": "]:
				if cut in text:
					text = text.substr(text.find(cut) + cut.length())
					break
		var short := Kit.line("", 11, Color("f1f5f9"), Kit.sans_medium)
		short.text = text
		col.add_child(short)
	else:
		var full := Kit.para("", 11 if phone else 14, Color("f1f5f9"), Kit.sans_medium)
		full.text = text
		col.add_child(full)
	var hep := StoryRules.hep_percent(_state.act, f)
	if phone:
		var xp := StoryRules.xp_progress(_state.xp)
		var parts := [["%s %d" % [Kit.t("POZ"), xp.level], Kit.SKY, Kit.mono_bold], ["·", Color("475569")], [Lang.number(_state.stats.kredyty) + " K", Kit.AMBER, Kit.mono_bold], ["·", Color("475569")],
				["HEP %d%%" % hep, _hep_color(hep, f), Kit.mono_bold]]
		if _whole_task:
			for s: Dictionary in StoryData.CORE_STATS:
				parts.append(["%s %d" % [Kit.t(s.short), _state.stats[s.key]], Color(s.colorHex)])
		col.add_child(Kit.mixed(parts, 10))
		var bar := Kit.bar(xp.progressPercent / 100.0, Kit.SKY, 4)
		bar.size_flags_horizontal = SIZE_FILL
		col.add_child(bar)
	var marks := _marks(f, phone)
	if marks:
		col.add_child(Kit.mixed(marks, small, 10))
	return p


static func _hep_color(hep: int, f: Dictionary) -> Color:
	return Color("f0abfc") if hep > 100 else Color("fb7185") if f.melciSlapped or f.hepDamage > 0 else Color("67e8f9")


func _marks(f: Dictionary, phone: bool) -> Array:
	var out := []
	var add := func(on: bool, short: String, long: String, color: String) -> void:
		if on:
			out.append([Kit.t(short) if phone else Kit.t(long), Color(color)])
	add.call(f.nuggetsyDebuff, "NUGGETSY (-20%)", "DEBUFF: Przydziałowe Nuggetsy (-20% ruchu)", "fbbf24")
	add.call(StoryRules.is_julkizacja(_state.stats, f), "JULKIZACJA", "DEBUFF: Julkizacja", "f87171")
	if f.hepDamage > 0:
		out.append(["-%d%% HEP" % f.hepDamage if phone else "%s%d%% HEP)" % [Kit.t("URAZ / PORAŻENIE (-"), f.hepDamage], Kit.PALE])
	add.call(f.biologicalReset, "RESET BIO (+15%)", "PERK: Reset Biologiczny (+15% HEP · +1 Tarcza)", "f0abfc")
	add.call(f.melciSlapped and not f.biologicalReset, "LIŚĆ (-15% HEP)", "TRAUMA: Liść pod latarnią (-15% HEP)", "fb7185")
	add.call(f.pionizedFlager, "PIONIZACJA", "PERK: Uczeń Przerósł Mistrza", "34d399")
	add.call(f.serverCooled, "KRIO-SERWER", "SERWER: Krio-Chłodzenie", "67e8f9")
	return out


# ── Top right ────────────────────────────────────────────────────────────────────────────────────

func _right() -> HBoxContainer:
	var h := Kit.row(8)
	h.mouse_filter = MOUSE_FILTER_IGNORE
	var s: Dictionary = _state.stats
	var xp := StoryRules.xp_progress(_state.xp)
	var p := Kit.panel(Color("0b0f15eb"), Color(Kit.LINE, 0.8), 10)
	var col := Kit.column(6)
	p.add_child(col)
	var line := Kit.row(14)
	col.add_child(line)
	var money := Kit.column(0)
	money.add_child(Kit.label("%s %d %s" % [Kit.t("POZ"), xp.level, Kit.t("· KREDYTY")], 10, Kit.DIM))
	money.add_child(Kit.label(Lang.number(s.kredyty) + " K", 24, Kit.AMBER, Kit.display))
	line.add_child(money)
	var rule := ColorRect.new()
	rule.color = Kit.EDGE
	rule.custom_minimum_size = Vector2(1, 28)
	rule.size_flags_vertical = SIZE_SHRINK_CENTER
	line.add_child(rule)
	var weak := StoryRules.is_julkizacja(s, _state.flags)
	var cells := []
	for m: Dictionary in StoryData.CORE_STATS:
		cells.append([m.short, Color(m.colorHex), str(s[m.key]), Kit.RED if weak and m.key == "antyJulek" else Color("f1f5f9"), "%s (%s)" % [Kit.t(m.label), Kit.t(m.domain)]])
	cells.append(["PING", Kit.DIM, "%dms" % s.ping, Kit.GREEN if s.ping <= 25 else Color("fcd34d"), "PING"])
	for c: Array in cells:
		var two := Kit.column(0)
		two.tooltip_text = c[4]
		for l: Label in [Kit.label(Kit.t(c[0]), 10, c[1]), Kit.label(c[2], 14, c[3], Kit.mono_bold)]:
			l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			two.add_child(l)
		two.size_flags_vertical = SIZE_SHRINK_CENTER
		line.add_child(two)
	var bar := Kit.row(9)
	bar.add_child(Kit.label("XP %d/%d" % [xp.xpInLevel, xp.xpForNextLevel], 10, Kit.SKY))
	bar.add_child(Kit.bar(xp.progressPercent / 100.0, Kit.SKY))
	bar.add_child(Kit.label("%s %d" % [Kit.t("POZ"), xp.level + 1], 10, Kit.DIM))
	col.add_child(bar)
	h.add_child(p)
	if _state.skillPoints > 0:
		var b := Kit.press("+%d %s" % [_state.skillPoints, Kit.t("PKT")], func() -> void: inventory_wanted.emit(), {"fill": Color("3a2c0c"), "line": Kit.AMBER, "color": Color("fcd34d"), "font": Kit.mono_bold, "high": 40})
		b.focus_mode = FOCUS_NONE
		b.size_flags_vertical = SIZE_SHRINK_BEGIN
		h.add_child(b)
	for b: Array in [["touch", "Sterowanie dotykowe: WYŁĄCZONE (kliknij, aby włączyć)", _flip.bind("touch"), false],
			["bag", "Ekwipunek, karta postaci i dziennik", func() -> void: inventory_wanted.emit(), false],
			["save", "Zapisz / Wczytaj", func() -> void: saves_wanted.emit(), false],
			["voice" if GameSettings.voice else "voice_off", "Głos postaci: WŁĄCZONY [N]" if GameSettings.voice else "Głos postaci: WYŁĄCZONY [N]", _flip.bind("voice"), GameSettings.voice],
			["sound_off" if GameSettings.muted else "sound", "Włącz dźwięk [M]" if GameSettings.muted else "Wycisz dźwięk [M]", _flip.bind("muted"), false],
			["pause", "Pauza", func() -> void: pause_wanted.emit(), false], ["restart", "Zacznij od nowa", func() -> void: restart_wanted.emit(), false]]:
		var i := Kit.icon_button(b[0], b[1], b[2], b[3])
		i.size_flags_vertical = SIZE_SHRINK_BEGIN
		h.add_child(i)
	return h


func _flip(key: String) -> void:
	GameSettings.put(key, not GameSettings.value(key))
	settings_changed.emit()


func _right_phone() -> HBoxContainer:
	var h := Kit.row(6)
	h.mouse_filter = MOUSE_FILTER_IGNORE
	if not busy:
		var bag := Kit.icon_button("bag", "Ekwipunek, karta postaci i dziennik", func() -> void:
			_menu = false
			inventory_wanted.emit(), false, 44)
		bag.size_flags_vertical = SIZE_SHRINK_BEGIN
		h.add_child(bag)
		if _state.skillPoints > 0:
			var mark := Kit.label("+%d" % _state.skillPoints, 10, Kit.INK, Kit.mono_bold)
			var back := StyleBoxFlat.new()
			back.bg_color = Kit.AMBER
			back.content_margin_left = 3
			back.content_margin_right = 3
			mark.add_theme_stylebox_override(&"normal", back)
			mark.position = Vector2(26, -5)
			bag.add_child(mark)
	var more := Kit.icon_button("more", "Więcej opcji HUD", func() -> void:
		_menu = not _menu
		redraw(), _menu, 44)
	more.name = "more"
	more.size_flags_vertical = SIZE_SHRINK_BEGIN
	h.add_child(more)
	return h


func _draw_menu() -> void:
	var back := ColorRect.new()
	back.color = Color(0, 0, 0, 0.25)
	back.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	back.gui_input.connect(func(e: InputEvent) -> void:
		if e is InputEventMouseButton and e.pressed:
			_menu = false
			redraw.call_deferred())
	_room.add_child(back)
	_room.move_child(back, 0)
	var p := Kit.panel(Color("0b0f15fa"), Kit.LINE, 8)
	p.size_flags_horizontal = SIZE_SHRINK_END
	p.size_flags_vertical = SIZE_SHRINK_BEGIN
	var hold := MarginContainer.new()
	hold.add_theme_constant_override(&"margin_top", 50)
	hold.size_flags_horizontal = SIZE_SHRINK_END
	hold.size_flags_vertical = SIZE_SHRINK_BEGIN
	hold.add_child(p)
	_room.add_child(hold)
	var col := Kit.column(5)
	col.custom_minimum_size.x = 400
	p.add_child(col)
	var grid := GameWindow.grid(2, 5)
	col.add_child(PauseWindow.slider("Jasność", GameSettings.brightness, 0.5, 1.6, func(v: float) -> void:
		GameSettings.put("brightness", v)
		settings_changed.emit()))
	col.add_child(grid)
	var item := func(text: String, act: Callable) -> void:
		var b := Kit.press(text, act, {"font": Kit.sans_medium, "size": 12, "align": HORIZONTAL_ALIGNMENT_LEFT})
		b.focus_mode = FOCUS_NONE
		b.size_flags_horizontal = SIZE_EXPAND_FILL
		grid.add_child(b)
	var go := func(sig: Signal) -> Callable:
		return func() -> void:
			_menu = false
			redraw()
			sig.emit()
	item.call("Pauza", go.call(pause_wanted))
	item.call("Zapisz / Wczytaj", go.call(saves_wanted))
	item.call(Kit.t("Ujęcia w rozmowach") + ": " + Kit.t("WŁ." if GameSettings.shots else "WYŁ."), _flip.bind("shots"))
	item.call(Kit.t("Głos postaci") + ": " + Kit.t("WŁ." if GameSettings.voice else "WYŁ."), _flip.bind("voice"))
	item.call(Kit.t("Dźwięk") + ": " + Kit.t("WYŁ." if GameSettings.muted else "WŁ."), _flip.bind("muted"))
	item.call("Wyłącz sterowanie dotykowe (smartfon)", func() -> void:
		_menu = false
		_flip("touch"))
	item.call("Zacznij od nowa", go.call(restart_wanted))
	grid.add_child(Kit.language(func() -> void: settings_changed.emit()))


# ── Bottom ───────────────────────────────────────────────────────────────────────────────────────

func _status() -> PanelContainer:
	var f: Dictionary = _state.flags
	var hep := StoryRules.hep_percent(_state.act, f)
	var p := Kit.panel(Color("070d14eb"), Color(Kit.SKY, 0.65), 11)
	p.custom_minimum_size.x = 224
	p.size_flags_horizontal = SIZE_SHRINK_BEGIN
	p.mouse_filter = MOUSE_FILTER_IGNORE
	var col := Kit.column(4)
	p.add_child(col)
	var top := Kit.row(6)
	top.add_child(Kit.line("STATUS", 11, Color("f1f5f9"), Kit.mono_bold))
	top.add_child(Kit.label(Kit.t(FLOORS.get(_state.mapId, "Level -1")), 10, Kit.SKY))
	col.add_child(top)
	col.add_child(GameWindow.rule())
	for b: Array in [["HEP", "%d%%" % hep, hep / 115.0, _hep_color(hep, f)], ["ADP", str(_state.stats.autonomia), maxf(0.2, _state.stats.autonomia / AUTONOMY_FULL), Kit.GREEN],
			["RCE", str(_state.stats.antyJulek), maxf(0.15, _state.stats.antyJulek / 15.0), Color("c4b5fd")]]:
		var line := Kit.row(8)
		var id := Kit.label(b[0], 10, Kit.DIM)
		id.custom_minimum_size.x = 26
		line.add_child(id)
		line.add_child(Kit.bar(b[2], b[3], 7))
		var n := Kit.label(b[1], 10, b[3], Kit.mono_bold)
		n.custom_minimum_size.x = 34
		n.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		line.add_child(n)
		col.add_child(line)
	return p


func _draw_over() -> void:
	Kit.empty(_over)
	_bar = null
	if busy or not _state:
		return
	if near:
		_draw_bar()
	if not Kit.touch:
		_draw_terminal()


func _draw_bar() -> void:
	var accent := Color(near.get("accent", "#38bdf8"))
	_bar = PanelContainer.new()
	var look := Kit.box(Color("070d14e6"), Color("475569"), 1, 0)
	look.content_margin_right = 9
	_bar.add_theme_stylebox_override(&"panel", look)
	_bar.custom_minimum_size.y = 40 if Kit.touch else 36
	_bar.mouse_default_cursor_shape = CURSOR_POINTING_HAND
	var thing := near
	_bar.gui_input.connect(func(e: InputEvent) -> void:
		if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
			used.emit(thing))
	var line := Kit.row(10)
	line.mouse_filter = MOUSE_FILTER_IGNORE
	_bar.add_child(line)
	var strip := ColorRect.new()
	strip.color = accent
	strip.custom_minimum_size.x = 4
	strip.mouse_filter = MOUSE_FILTER_IGNORE
	line.add_child(strip)
	line.add_child(Kit.label(Kit.t(near.label), 12 if Kit.touch else 13, Color.WHITE, Kit.sans_bold))
	if near.get("hint") and not Kit.touch:
		line.add_child(Kit.label("· " + Kit.t(near.hint), 12, Kit.DIM, Kit.sans))
	var key := Kit.label(Kit.t("AKCJA") if Kit.touch else "A" if Kit.by_pad else "E", 10, Kit.SKY, Kit.mono_bold)
	key.add_theme_stylebox_override(&"normal", Kit.box(Color(0, 0, 0, 0), Color(Kit.SKY, 0.6), 1, 5))
	key.size_flags_vertical = SIZE_SHRINK_CENTER
	key.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	line.add_child(key)
	_over.add_child(_bar)
	_bar.reset_size()
	_bar.position = Vector2((size.x - _bar.size.x) / 2, size.y - (12 if Kit.touch else 64) - _bar.size.y)


func _draw_terminal() -> void:
	var hold := MarginContainer.new()
	hold.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	hold.mouse_filter = MOUSE_FILTER_IGNORE
	hold.add_theme_constant_override(&"margin_right", 16)
	hold.add_theme_constant_override(&"margin_bottom", 16)
	_over.add_child(hold)
	var col := Kit.column(8)
	col.mouse_filter = MOUSE_FILTER_IGNORE
	col.size_flags_horizontal = SIZE_SHRINK_END
	col.size_flags_vertical = SIZE_SHRINK_END
	hold.add_child(col)
	var p := Kit.panel(Color("070d14eb"), Color(Kit.SKY, 0.65), 10)
	p.custom_minimum_size.x = 224
	p.size_flags_horizontal = SIZE_SHRINK_END
	col.add_child(p)
	var list := Kit.column(3)
	p.add_child(list)
	var top := Kit.row(6)
	top.add_child(Kit.line("TERMINAL", 11, Color("f1f5f9"), Kit.mono_bold))
	top.add_child(Kit.label(Kit.t(FLOORS.get(_state.mapId, "Level -1")), 10, Kit.SKY))
	list.add_child(top)
	list.add_child(GameWindow.rule())
	var me := Kit.row(6)
	me.add_child(Kit.line("« FAGATKA", 11, Color("a5f3fc")))
	me.add_child(Kit.label("ONLINE", 9, Kit.GREEN))
	list.add_child(me)
	var many := Kit.column(1)
	many.size_flags_horizontal = SIZE_EXPAND_FILL
	var scroll := ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.custom_minimum_size.y = minf(120, objects.size() * 22)
	Kit.slim(scroll)
	scroll.add_child(many)
	list.add_child(scroll)
	for o: Dictionary in objects:
		var on: bool = o.id == near.get("id")
		var b := Kit.press("« " + Kit.t(o.label).to_upper() + (" [E]" if on else ""), func() -> void: used.emit(o), {"size": 11, "align": HORIZONTAL_ALIGNMENT_LEFT, "pad": Vector2(4, 1), "high": 20,
				"fill": Color("1a3a52") if on else Color("070d14"), "line": Color("1a3a52") if on else Color("070d14"), "color": Color.WHITE if on else Color("cbd5e1")})
		b.focus_mode = FOCUS_NONE
		b.clip_text = true
		b.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
		many.add_child(b)
		if on:
			scroll.ensure_control_visible.call_deferred(b)
	var foot := Kit.row(8)
	col.add_child(foot)
	var cam := Kit.press("%s %s" % [Kit.t("[V / Pad X] Kamera:"), Kit.t("TPP (Za plecami)" if behind else "Izometryczna 3/4")], func() -> void: camera_wanted.emit(), {"fill": Color("0b0f15e6"), "color": Kit.SKY, "pad": Vector2(10, 5), "high": 28})
	cam.focus_mode = FOCUS_NONE
	foot.add_child(cam)
	var keys := ["Analog Ruch", "B Bieg", "A Interakcja"] if Kit.by_pad else ["WASD Ruch", "Shift Bieg", "E Interakcja"]
	var hint := Kit.panel(Color("0b0f15e6"), Kit.EDGE, 6)
	hint.add_child(Kit.label(" · ".join(keys.map(func(k: String) -> String: return Kit.t(k))), 12, Kit.DIM))
	foot.add_child(hint)


## The buttons a finger can press, for the touch controls.
func buttons() -> Array[Control]:
	var out: Array[Control] = []
	for b: Node in find_children("*", "Button", true, false):
		if b.is_visible_in_tree():
			out.append(b)
	if _bar:
		out.append(_bar)
	if _menu:
		out.append(self)
	return out
