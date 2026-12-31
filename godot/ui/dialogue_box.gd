class_name DialogueBox
extends Control
## A talk: subtitles that go with the voice (or at reading pace), the answers, the 2d6 roll, the
## thoughts of the traits and the history. It only shows and asks; the story decides.

## The line is over and there is nothing to choose
signal advanced
signal chosen(choice: Dictionary)
signal rolled(choice: Dictionary, result: Dictionary)
signal bypassed(choice: Dictionary)
signal sounded(sound: StringName)
signal shaken(weak: float, strong: float, time: float)
## The voice was switched on or off here
signal voice_wanted(on: bool)
## A subtitle has come up, for gestures and shots: its number, the stage note and all of them in Polish
signal line_started(node: Dictionary, note: String, lines: PackedStringArray, index: int)
signal choices_shown
signal choice_made

const AUTO_DELAY := 0.8
const ROLL_TIME := 0.52
const ROLL_STEP := 0.065
const MAX_HISTORY := 200
const WIDE := 832.0
const ANSWERS := 640.0

var story: Story
var lines := PackedStringArray()
var ends := PackedFloat64Array()
var elapsed := 0.0
var cue := 0
var node := {}
var choices: Array = []
var selected := 0
var expanded := -1
## {choice, result, dice, time, settled} while the dice are out
var roll := {}
var history: Array = []
var history_open := false

var _key := ""
var _shown_cue := -1
var _was_finished := false
var _thought_hidden := false
var _thought_noted := false
var _waited := 0.0
var _nav := 0
var _dirty := true
var _relation := {}
var _note := ""
var _polish := PackedStringArray()
var _progress: Array[ColorRect] = []

var _voice := AudioStreamPlayer.new()
var _shade := TextureRect.new()
var _frame := MarginContainer.new()
var _col := Kit.column(8)
var _tools := HBoxContainer.new()
var _text := Kit.column(4)
var _answers := Kit.column(0)
var _thoughts := PanelContainer.new()
var _past := PanelContainer.new()
var _past_list := Kit.column(10)
var _past_scroll := ScrollContainer.new()


func _ready() -> void:
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_IGNORE
	add_child(_voice)
	var g := Gradient.new()
	g.colors = PackedColorArray([Color(0, 0, 0, 0), Color(0, 0, 0, 0.4), Color(0, 0, 0, 0.82)])
	g.offsets = PackedFloat32Array([0, 0.5, 1])
	var tex := GradientTexture2D.new()
	tex.gradient = g
	tex.fill_to = Vector2(0, 1)
	_shade.texture = tex
	_shade.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(_shade)
	_frame.mouse_filter = MOUSE_FILTER_IGNORE
	_frame.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	add_child(_frame)
	_col.alignment = BoxContainer.ALIGNMENT_END
	_col.mouse_filter = MOUSE_FILTER_IGNORE
	_frame.add_child(_col)
	_tools.size_flags_horizontal = SIZE_SHRINK_END
	_tools.add_theme_constant_override(&"separation", 2)
	_col.add_child(_tools)
	_text.gui_input.connect(_text_pressed)
	_col.add_child(_text)
	_answers.size_flags_horizontal = SIZE_SHRINK_CENTER
	_col.add_child(_answers)
	add_child(_thoughts)
	_thoughts.gui_input.connect(func(e: InputEvent) -> void:
		if e is InputEventMouseButton and e.pressed:
			_thought_hidden = true
			_dirty = true)
	_thoughts.add_theme_stylebox_override(&"panel", Kit.box(Color("05080cd9"), Kit.LINE, 1, 10))
	_past.add_theme_stylebox_override(&"panel", Kit.box(Color("05080cf2"), Kit.LINE, 1, 14))
	add_child(_past)
	var col := Kit.column(8)
	_past.add_child(col)
	var top := Kit.row(8)
	top.name = "top"
	col.add_child(top)
	_past_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_past_scroll.size_flags_vertical = SIZE_EXPAND_FILL
	Kit.slim(_past_scroll)
	_past_list.size_flags_horizontal = SIZE_EXPAND_FILL
	_past_scroll.add_child(_past_list)
	col.add_child(_past_scroll)
	resized.connect(func() -> void: _dirty = true)
	visible = false


## Shows what the story is at. A talk that goes on keeps its history.
func show_story(s: Story) -> void:
	story = s
	var next := s.node()
	if not next:
		end()
		return
	var shown := Relationships.present(next, s.state.flags, s.state.stats)
	var key := "%s|%s|%s" % [next.id, shown.text, Lang.current()]
	node = next
	choices = s.choices()
	_relation = shown.get("relationship") if shown.get("relationship") else {}
	_note = shown.get("note") if shown.get("note") else ""
	_dirty = true
	if key == _key:
		return
	if not visible:
		visible = true
		history = []
	_key = key
	roll = {}
	elapsed = 0.0
	cue = 0
	_shown_cue = -1
	_was_finished = false
	_thought_hidden = false
	_thought_noted = false
	_waited = 0.0
	expanded = -1
	selected = 0
	for i in choices.size():
		if not StoryRules.choice_lock(choices[i], s.state):
			selected = i
			break
	var text := Kit.t(shown.text)
	lines = Subtitles.split(text)
	_polish = TalkGestures.spread(Subtitles.split(shown.text), lines.size())
	ends = Subtitles.timeline(lines)
	_start_voice(text)


func end() -> void:
	if visible:
		visible = false
		_voice.stop()
		_key = ""
		node = {}
		roll = {}
		history_open = false


## The settings of the voice changed.
func voice_changed() -> void:
	_dirty = true
	if not node:
		return
	if not GameSettings.voice or GameSettings.muted:
		_voice.stop()
	else:
		replay()


func replay() -> void:
	elapsed = 0.0
	_was_finished = false
	_start_voice(Kit.t(Relationships.present(node, story.state.flags, story.state.stats).text))


func _start_voice(text: String) -> void:
	_voice.stop()
	var found := VoiceLines.find(node.id, text)
	if not found or not GameSettings.voice or GameSettings.muted or not ResourceLoader.exists(found.file):
		ends = Subtitles.timeline(lines)
		return
	_voice.stream = load(found.file)
	ends = Subtitles.timeline(lines, _voice.stream.get_length(), found.cues)
	_voice.play()
	_voice.stream_paused = history_open


func finished() -> bool:
	return ends.is_empty() or elapsed >= ends[-1]


func shows_choices() -> bool:
	return finished() and choices.size() > 0 and not roll


func _process(delta: float) -> void:
	if visible:
		tick(delta)


func tick(delta: float) -> void:
	if roll:
		_tick_roll(delta)
	if not history_open:
		# The subtitles follow the recording while it plays
		if _voice.playing:
			var at := _voice.get_playback_position() + AudioServer.get_time_since_last_mix()
			elapsed = at if absf(at - elapsed) > 0.25 else maxf(elapsed, at)
		else:
			elapsed += delta
	cue = Subtitles.index_at(ends, elapsed) if ends else 0
	if cue != _shown_cue:
		for i in range(_shown_cue + 1, cue + 1):
			_note_down(StoryData.SPEAKERS[node.speaker].name, Color(StoryData.SPEAKERS[node.speaker].accentHex), lines[i] if i < lines.size() else "", "line")
		_shown_cue = cue
		_dirty = true
		line_started.emit(node, _note, _polish, cue)
	if finished() != _was_finished:
		_was_finished = finished()
		_dirty = true
		if shows_choices():
			choices_shown.emit()
	var thinks := thoughts_shown()
	if thinks and not _thought_noted:
		_thought_noted = true
		_dirty = true
		for p: Dictionary in StoryRules.passives(node, story.state.stats):
			var stat := StoryData.stat(p.stat)
			_note_down(stat.label, Color(stat.colorHex), p.text, "passive")
	if GameSettings.auto and finished() and not choices and not roll and not history_open:
		_waited += delta
		if _waited >= AUTO_DELAY:
			_waited = 0.0
			advanced.emit()
			return
	if _dirty:
		_draw_all()
	# Wrapped texts know their height a frame later
	if _thoughts.visible:
		_thoughts.size.y = 0
	for i in _progress.size():
		var start := 0.0 if i == 0 else ends[i - 1]
		_progress[i].anchor_right = 1.0 if finished() or i < cue else clampf((elapsed - start) / maxf(0.001, ends[i] - start), 0, 1) if i == cue else 0.0


func thoughts_shown() -> bool:
	return not _thought_hidden and node.has("passiveChecks") and (finished() or elapsed >= minf(1.2, ends[-1])) \
			and not StoryRules.passives(node, story.state.stats).is_empty()


func _note_down(who: String, color: Color, text: String, kind: String) -> void:
	if text:
		history.append({"who": who, "color": color, "text": text, "kind": kind})
		if history.size() > MAX_HISTORY:
			history.pop_front()


# ── What the player does ─────────────────────────────────────────────────────────────────────────

## The one key for everything: skip, go on, unfold the answer, take it.
func confirm() -> void:
	if history_open:
		show_history(false)
	elif roll:
		_take_roll()
	elif not finished():
		_skip()
	elif not choices:
		advanced.emit()
	elif expanded != selected:
		expanded = selected
		_dirty = true
	else:
		_take(selected)


func _skip() -> void:
	var to := ends[cue]
	if _voice.playing:
		if cue < ends.size() - 1:
			_voice.seek(to)
		else:
			_voice.stop()
	elapsed = to


func press(index: int) -> void:
	if index >= choices.size():
		return
	selected = index
	if expanded == index:
		_take(index)
	else:
		expanded = index
		_dirty = true


func navigate(by: int) -> void:
	var n := choices.size()
	for i in range(1, n + 1):
		var at := posmod(selected + by * i, n)
		if not StoryRules.choice_lock(choices[at], story.state):
			selected = at
			break
	expanded = selected
	_dirty = true


func _take(index: int) -> void:
	var c: Dictionary = choices[index]
	if roll or StoryRules.choice_lock(c, story.state):
		return
	choice_made.emit()
	_note_down("▸ Ty", Kit.DIM, Relationships.choice_label(c, _relation), "choice")
	if not c.has("skillCheck"):
		chosen.emit(c)
		return
	var s := story.state
	sounded.emit(&"dice")
	shaken.emit(0.35, 0.5, 0.16)
	roll = {"choice": c, "result": StoryRules.roll(c.skillCheck, s.stats, s.flags, s.act), "dice": _throw(), "time": 0.0, "settled": false}
	_dirty = true


static func _throw() -> Array:
	return [randi_range(1, 6), randi_range(1, 6)]


func _tick_roll(delta: float) -> void:
	if roll.settled:
		return
	var before: float = roll.time
	roll.time += delta
	if roll.time >= ROLL_TIME:
		roll.settled = true
		roll.dice = [roll.result.d1, roll.result.d2]
		var good: bool = roll.result.success
		sounded.emit(&"check_success" if good else &"check_fail")
		shaken.emit(0.45 if good else 0.8, 0.7 if good else 1.0, 0.14 if good else 0.24)
		_dirty = true
	elif int(before / ROLL_STEP) != int(roll.time / ROLL_STEP):
		roll.dice = _throw()
		_dirty = true


func _take_roll() -> void:
	if roll.settled:
		var r := roll
		roll = {}
		rolled.emit(r.choice, r.result)


func show_history(on: bool) -> void:
	history_open = on
	_voice.stream_paused = on
	_dirty = true


func _text_pressed(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT and not roll and not shows_choices():
		confirm()


func _unhandled_input(event: InputEvent) -> void:
	if not is_visible_in_tree() or not node:
		return
	var took := true
	if event.is_action_pressed(&"history"):
		show_history(not history_open)
	elif history_open:
		if event.is_action_pressed(&"pause") or event.is_action_pressed(&"use"):
			show_history(false)
		else:
			took = false
	elif event.is_action_pressed(&"use"):
		confirm()
		if event is InputEventJoypadButton:
			shaken.emit(0.18, 0.28, 0.045)
	elif shows_choices() and event.is_action_pressed(&"ui_up"):
		navigate(-1)
	elif shows_choices() and event.is_action_pressed(&"ui_down"):
		navigate(1)
	elif shows_choices() and event is InputEventKey and event.pressed and not event.echo and event.keycode >= KEY_1 and event.keycode <= KEY_9:
		press(event.keycode - KEY_1)
	else:
		took = false
	if took:
		get_viewport().set_input_as_handled()


# ── Drawing ──────────────────────────────────────────────────────────────────────────────────────

func _draw_all() -> void:
	_dirty = false
	var phone := Kit.touch
	var side := 12.0 if phone else maxf(12.0, (size.x - WIDE) / 2)
	for m: Array in [["left", side], ["right", side], ["bottom", 10 if phone else 14], ["top", 8]]:
		_frame.add_theme_constant_override("margin_" + m[0], int(m[1]))
	_shade.position = Vector2(0, size.y * (0.7 if phone else 0.58))
	_shade.size = Vector2(size.x, size.y - _shade.position.y)
	_col.add_theme_constant_override(&"separation", 4 if phone else 8)
	_draw_tools()
	_draw_text(phone)
	Kit.empty(_answers)
	_answers.custom_minimum_size.x = size.x - side * 2 if phone and not roll else minf(ANSWERS, size.x - 24)
	if roll:
		_draw_roll()
	elif shows_choices():
		if phone:
			_draw_phone_answers()
		else:
			_draw_answers()
	_draw_thoughts(phone)
	_past.visible = history_open
	if history_open:
		_draw_history(phone)


func _tool(id: String, text: String, hint: String, on: bool, act: Callable, dot := Color.TRANSPARENT) -> Button:
	var b := Kit.press(("■ " if dot.a > 0 else "") + Kit.t(text), act, {"fill": Color(0, 0, 0, 0.35), "line": Color(0, 0, 0, 0), "size": 10, "font": Kit.mono_bold,
			"color": Kit.PALE if on else Kit.FAINT, "pad": Vector2(7, 2), "high": 20})
	if Kit.touch:
		b.custom_minimum_size.y = 32
	b.name = id
	b.focus_mode = FOCUS_NONE
	b.tooltip_text = Kit.t(hint)
	return b


func _draw_tools() -> void:
	Kit.empty(_tools)
	_tools.add_child(_tool("auto", "AUTO", "Auto-dalej włączone (kwestie przechodzą same)" if GameSettings.auto else "Włącz auto-dalej", GameSettings.auto, func() -> void:
		GameSettings.put("auto", not GameSettings.auto)
		_waited = 0.0
		_dirty = true))
	var plays := _voice.playing
	var word := "GŁOS"
	var hint := "Odsłuchaj kwestię ponownie"
	if GameSettings.muted:
		word = "WYCISZ."
		hint = "Dźwięk wyciszony [M]"
	elif plays:
		word = "STOP"
		hint = "Zatrzymaj głos"
	elif not GameSettings.voice:
		word = "GŁOS WYŁ"
		hint = "Włącz głos [N]"
	var v := _tool("voice", word, hint, plays or word == "GŁOS", func() -> void:
		if _voice.playing:
			_voice.stop()
			_dirty = true
		elif not GameSettings.voice:
			voice_wanted.emit(true)
		else:
			replay()
			_dirty = true, Kit.SKY)
	v.disabled = GameSettings.muted
	_tools.add_child(v)
	_tools.add_child(_tool("history", "HISTORIA", "Historia rozmowy [H]", history_open, func() -> void: show_history(not history_open)))


func _centred(text: String, font_size: int, color: Color, font: Font) -> Label:
	var l := Kit.para("", font_size, color, font)
	l.text = text
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.mouse_filter = MOUSE_FILTER_IGNORE
	return l


func _draw_text(phone: bool) -> void:
	Kit.empty(_text)
	_progress = []
	var asks := shows_choices()
	_text.visible = not (phone and asks and expanded >= 0)
	if not _text.visible:
		return
	var who: Dictionary = StoryData.SPEAKERS[node.speaker]
	var parts := [[Kit.t(who.name).to_upper(), Color(who.accentHex), Kit.display]]
	var top := HBoxContainer.new()
	top.alignment = BoxContainer.ALIGNMENT_CENTER
	top.mouse_filter = MOUSE_FILTER_IGNORE
	top.add_theme_constant_override(&"separation", 8)
	top.add_child(Kit.label(parts[0][0], 13 if phone else 16, parts[0][1], Kit.display))
	if _relation:
		top.add_child(Kit.label("· " + Kit.t(_relation.label).to_upper(), 10, Color(_relation.color)))
	if StoryRules.is_julkizacja(story.state.stats, story.state.flags):
		top.add_child(Kit.label(Kit.t("· JULKIZACJA"), 10, Kit.RED))
	_text.add_child(top)
	if _note and cue == 0 and not finished() and not phone:
		var note := _centred(Kit.t(_note), 12, Kit.DIM, Kit.sans)
		_text.add_child(note)
	if cue < lines.size():
		var l := _centred(lines[cue], (14 if asks else 15) if phone else 19, Color("e2e8f0") if phone and asks else Color.WHITE, Kit.sans_medium)
		l.add_theme_color_override(&"font_shadow_color", Color(0, 0, 0, 0.9))
		l.add_theme_constant_override(&"shadow_offset_y", 1)
		l.add_theme_constant_override(&"shadow_outline_size", 5)
		if phone and asks:
			l.max_lines_visible = 2
		_text.add_child(l)
	if asks or roll:
		return
	var foot := HBoxContainer.new()
	foot.alignment = BoxContainer.ALIGNMENT_CENTER
	foot.add_theme_constant_override(&"separation", 12)
	foot.mouse_filter = MOUSE_FILTER_IGNORE
	if lines.size() > 1:
		var dashes := HBoxContainer.new()
		dashes.add_theme_constant_override(&"separation", 4)
		dashes.mouse_filter = MOUSE_FILTER_IGNORE
		for i in lines.size():
			var back := ColorRect.new()
			back.color = Color(1, 1, 1, 0.15)
			back.custom_minimum_size = Vector2(16, 3)
			back.size_flags_vertical = SIZE_SHRINK_CENTER
			back.mouse_filter = MOUSE_FILTER_IGNORE
			var part := ColorRect.new()
			part.color = Color(1, 1, 1, 0.7)
			part.mouse_filter = MOUSE_FILTER_IGNORE
			back.add_child(part)
			part.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
			part.anchor_right = 0
			_progress.append(part)
			dashes.add_child(back)
		foot.add_child(dashes)
	var word := Kit.t("pomiń") + ("" if phone else " " + Kit.t("[spacja]"))
	if finished():
		word = Kit.t("auto ▸" if GameSettings.auto else "▸ dalej" if node.get("nextNodeId") else "▸ zamknij") + ("" if phone else " [E]")
	var b := Kit.press(word.to_upper(), confirm, {"fill": Color(0, 0, 0, 0), "line": Color(0, 0, 0, 0), "size": 10, "color": Kit.PALE if finished() else Kit.FAINT, "pad": Vector2(6, 2), "high": 18})
	b.custom_minimum_size.y = 32 if phone else 18
	b.name = "go"
	b.focus_mode = FOCUS_NONE
	foot.add_child(b)
	_text.add_child(foot)


static func _chance_color(chance: int) -> Color:
	return Kit.GREEN if chance >= 70 else Kit.AMBER if chance >= 40 else Color("fb7185")


## What there is to know about an answer: {lock, stat, chance, facts, bonuses, bypass}.
func _about(c: Dictionary) -> Dictionary:
	var s := story.state
	var lock := StoryRules.choice_lock(c, s)
	var out := {"lock": lock, "stat": {}, "chance": 0, "red": false, "facts": [], "bonuses": [], "bypass": false}
	if lock:
		out.facts.append(Kit.t(lock))
	elif c.get("sublabel"):
		out.facts.append(Kit.t(c.sublabel))
	if c.has("skillCheck"):
		var check: Dictionary = c.skillCheck
		var mods := StoryRules.check_modifiers(check, s.stats, s.flags, s.act)
		out.stat = StoryData.stat(check.stat)
		out.red = check.kind == "red"
		out.chance = StoryRules.chance(s.stats[check.stat], mods[0], check.difficulty)
		if not lock:
			out.facts.append(Kit.t("ST %d · %s" % [check.difficulty, StoryRules.difficulty_label(check.difficulty)]))
			out.bonuses = mods[1].map(func(b: String) -> String: return Kit.t(b))
		out.bypass = StoryRules.can_bypass(check, s.flags) and (not lock or check.kind == "white" and s.failedWhiteChecks.has(check.id))
	return out


func _draw_answers() -> void:
	var back := PanelContainer.new()
	back.add_theme_stylebox_override(&"panel", Kit.box(Color(0, 0, 0, 0.5), Color(0, 0, 0, 0), 0, 4))
	_answers.add_child(back)
	var col := Kit.column(2)
	back.add_child(col)
	for i in choices.size():
		var c: Dictionary = choices[i]
		var about := _about(c)
		var open := expanded == i
		var accent := Color("fb7185") if about.red else Kit.SKY
		var row := PanelContainer.new()
		row.name = "choice_%d" % i
		var look := StyleBoxFlat.new()
		look.bg_color = Color(1, 1, 1, 0.03 if about.lock else 0.09) if open else Color(0, 0, 0, 0)
		look.border_color = Color("475569") if open and about.lock else accent if open else Color(accent, 0.5) if i == selected and expanded < 0 and not about.lock else Color(0, 0, 0, 0)
		look.border_width_left = 2
		look.content_margin_left = 12
		look.content_margin_right = 12
		look.content_margin_top = 7 if open else 5
		look.content_margin_bottom = 7 if open else 5
		row.add_theme_stylebox_override(&"panel", look)
		row.mouse_default_cursor_shape = CURSOR_ARROW if about.lock else CURSOR_POINTING_HAND
		row.gui_input.connect(_answer_pressed.bind(i))
		col.add_child(row)
		var line := Kit.row(10)
		line.mouse_filter = MOUSE_FILTER_IGNORE
		row.add_child(line)
		var color := Color("475569") if about.lock else Color.WHITE if open else Color("cbd5e1")
		var number := Kit.label(str(i + 1), 11, Kit.SKY if open else Kit.FAINT)
		number.size_flags_vertical = SIZE_SHRINK_BEGIN
		number.custom_minimum_size = Vector2(12, 22)
		number.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		line.add_child(number)
		var texts := Kit.column(2)
		texts.size_flags_horizontal = SIZE_EXPAND_FILL
		texts.mouse_filter = MOUSE_FILTER_IGNORE
		line.add_child(texts)
		var label := Relationships.choice_label(c, _relation)
		texts.add_child(Kit.para(label, 15, color, Kit.sans) if open else Kit.line(label, 15, color, Kit.sans))
		if open and (about.facts or about.bonuses):
			var parts := []
			if about.facts:
				parts.append([" · ".join(about.facts), Kit.DIM])
			if about.bonuses:
				parts.append([" · ".join(about.bonuses), Kit.GREEN])
			for p: Array in parts:
				texts.add_child(Kit.para(p[0], 10, p[1], Kit.mono))
		if open and not about.lock:
			texts.add_child(Kit.label(Kit.t("kliknij ponownie lub [Enter], aby wybrać").to_upper(), 10, Kit.PALE))
		if about.stat:
			line.add_child(_odds(about, true))
		elif about.lock and not open:
			line.add_child(Kit.label(Kit.t("zablokowane"), 10, Color("475569")))
		for l: Node in row.find_children("*", "Control", true, false):
			l.mouse_filter = MOUSE_FILTER_IGNORE
		if open and about.bypass:
			col.add_child(_bypass(c, "↳ KARTOFEL-BANK: ciche hakowanie (100% sukces, rozładowuje pendrive)"))


func _answer_pressed(e: InputEvent, i: int) -> void:
	if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
		press(i)


func _bypass(c: Dictionary, text: String) -> Button:
	var b := Kit.press(text, func() -> void: bypassed.emit(c), {"fill": Color(0, 0, 0, 0), "line": Color(0, 0, 0, 0), "size": 10, "color": Color("6ee7b7"), "align": HORIZONTAL_ALIGNMENT_LEFT, "pad": Vector2(34, 2), "high": 20})
	b.name = "bypass"
	b.focus_mode = FOCUS_NONE
	return b


func _odds(about: Dictionary, with_stat: bool) -> HBoxContainer:
	var h := Kit.row(5)
	h.size_flags_vertical = SIZE_SHRINK_CENTER if not with_stat else SIZE_SHRINK_BEGIN
	if about.red:
		h.add_child(Kit.label("●", 9, Color("fb7185")))
	if with_stat:
		h.add_child(Kit.label(Kit.t(about.stat.short), 11, Color("475569") if about.lock else Color(about.stat.colorHex)))
	h.add_child(Kit.label("%d%%" % about.chance, 11, Color("475569") if about.lock else _chance_color(about.chance)))
	return h


## One row of short answers, the unfolded one above it.
func _draw_phone_answers() -> void:
	_answers.add_theme_constant_override(&"separation", 4)
	if expanded >= 0:
		var c: Dictionary = choices[expanded]
		var about := _about(c)
		var p := PanelContainer.new()
		p.add_theme_stylebox_override(&"panel", Kit.box(Color(0, 0, 0, 0.68), Color(0, 0, 0, 0), 0, 9))
		p.custom_minimum_size.x = minf(ANSWERS, size.x - 24)
		p.size_flags_horizontal = SIZE_SHRINK_CENTER
		p.gui_input.connect(_answer_pressed.bind(expanded))
		var col := Kit.column(2)
		p.add_child(col)
		col.add_child(Kit.para(Relationships.choice_label(c, _relation), 14, Kit.FAINT if about.lock else Color.WHITE, Kit.sans))
		var facts: Array = about.facts + about.bonuses
		if facts:
			col.add_child(Kit.para(" · ".join(facts), 10, Kit.DIM, Kit.mono))
		if not about.lock:
			col.add_child(Kit.label(Kit.t("dotknij ponownie, aby wybrać").to_upper(), 10, Kit.PALE))
		for l: Node in p.find_children("*", "Control", true, false):
			l.mouse_filter = MOUSE_FILTER_IGNORE
		if about.bypass:
			col.add_child(_bypass(c, "↳ KARTOFEL-BANK: ciche hakowanie (100% sukces)"))
		_answers.add_child(p)
	var row := Kit.row(6)
	_answers.add_child(row)
	for i in choices.size():
		var about := _about(choices[i])
		var open := expanded == i
		var box := PanelContainer.new()
		box.name = "choice_%d" % i
		box.size_flags_horizontal = SIZE_EXPAND_FILL
		box.custom_minimum_size = Vector2(90, 44)
		var look := Kit.box(Color("2a2f36d9") if open else Color(0, 0, 0, 0.62), Color(0, 0, 0, 0), 0, 9)
		look.border_width_bottom = 2
		look.border_color = (Color("fb7185") if about.red else Kit.SKY) if open and not about.lock else Color(0, 0, 0, 0)
		box.add_theme_stylebox_override(&"panel", look)
		box.gui_input.connect(_answer_pressed.bind(i))
		var line := Kit.row(5)
		box.add_child(line)
		line.add_child(Kit.line(Relationships.choice_label(choices[i], _relation), 12, Color("64748b") if about.lock else Color.WHITE if open else Kit.TEXT, Kit.sans))
		if about.stat:
			line.add_child(_odds(about, false))
		for l: Node in box.find_children("*", "Control", true, false):
			l.mouse_filter = MOUSE_FILTER_IGNORE
		row.add_child(box)


func _draw_roll() -> void:
	var r: Dictionary = roll.result
	var stat := StoryData.stat(r.stat)
	var back := PanelContainer.new()
	back.add_theme_stylebox_override(&"panel", Kit.box(Color(0, 0, 0, 0.6), Color(0, 0, 0, 0), 0, 10))
	_answers.add_child(back)
	var line := HBoxContainer.new()
	line.alignment = BoxContainer.ALIGNMENT_CENTER
	line.add_theme_constant_override(&"separation", 14)
	back.add_child(line)
	var accent := (Color("10b981") if r.success else Color("ef4444")) if roll.settled else Kit.SKY
	for i in 2:
		if i:
			line.add_child(Kit.label("+", 14, Kit.FAINT))
		var die := PanelContainer.new()
		die.add_theme_stylebox_override(&"panel", Kit.box(Color("070a0f"), accent, 2, 0))
		die.custom_minimum_size = Vector2(36, 36)
		die.size_flags_vertical = SIZE_SHRINK_CENTER
		var n := Kit.label(str(roll.dice[i]), 18, accent, Kit.mono_bold)
		n.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		n.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		die.add_child(n)
		line.add_child(die)
	var col := Kit.column(0)
	line.add_child(col)
	col.add_child(Kit.label("%s %s %s" % [Kit.t("CZERWONY" if r.kind == "red" else "BIAŁY"), Kit.t("TEST ·"), Kit.t(stat.label)], 11, Color(stat.colorHex), Kit.mono_bold))
	if not roll.settled:
		col.add_child(Kit.label(Kit.t("Rzut 2k6…"), 11, Kit.SKY))
		return
	var verdict := "TEST ZDANY" if r.success else "TEST NIEZDANY"
	if r.isCritSuccess:
		verdict = "KRYTYCZNY SUKCES (6+6)!"
	elif r.isCritFail:
		verdict = "KRYTYCZNY PECH (1+1)!"
	col.add_child(Kit.label(Kit.t(verdict), 16, Kit.GREEN if r.success else Kit.RED, Kit.display))
	col.add_child(Kit.label("%d + %s %d%s = %d %s %d" % [r.d1 + r.d2, Kit.t(stat.short), r.statValue, " %+d" % r.modifierTotal if r.modifierTotal else "",
			r.total, Kit.t("vs ST"), r.difficulty], 11, Kit.DIM))
	var b := Kit.press(Kit.t("Dalej").to_upper(), _take_roll, {"fill": Kit.SKY, "line": Kit.SKY, "color": Kit.INK, "font": Kit.mono_bold, "size": 11})
	b.name = "roll_done"
	b.focus_mode = FOCUS_NONE
	b.size_flags_vertical = SIZE_SHRINK_CENTER
	line.add_child(b)


func _draw_thoughts(phone: bool) -> void:
	Kit.empty(_thoughts)
	_thoughts.visible = thoughts_shown() and not history_open
	if not _thoughts.visible:
		return
	var col := Kit.column(6)
	_thoughts.add_child(col)
	for p: Dictionary in StoryRules.passives(node, story.state.stats):
		var stat := StoryData.stat(p.stat)
		var one := PanelContainer.new()
		var look := Kit.box(Color(0, 0, 0, 0), Color(stat.colorHex), 0, 0)
		look.border_width_left = 2
		look.content_margin_left = 8
		one.add_theme_stylebox_override(&"panel", look)
		var two := Kit.column(1)
		one.add_child(two)
		var top := Kit.row(8)
		top.add_child(Kit.label(Kit.t(stat.label), 10, Color(stat.colorHex), Kit.mono_bold))
		top.add_child(Kit.line("%s %s" % [Kit.t("myśl ·"), Kit.t(StoryRules.difficulty_label(p.difficulty))], 10, Kit.FAINT))
		if p.get("xpReward"):
			top.add_child(Kit.label("+%d XP" % p.xpReward, 10, Kit.AMBER))
		two.add_child(top)
		two.add_child(Kit.para(p.text, 12, Kit.TEXT, Kit.sans))
		col.add_child(one)
	for l: Node in _thoughts.find_children("*", "Control", true, false):
		l.mouse_filter = MOUSE_FILTER_IGNORE
	var wide := minf(384.0 if phone else 480.0, size.x * 0.42 if phone else size.x - 24)
	_thoughts.size = Vector2(wide, 0)
	_thoughts.position = Vector2((size.x - wide) / 2, 8 if phone else 100)


func _draw_history(phone: bool) -> void:
	var wide := minf(384, size.x)
	_past.position = Vector2(size.x - wide, 0)
	_past.size = Vector2(wide, size.y)
	var top: Node = _past.get_child(0).get_node("top")
	Kit.empty(top)
	var name_of := Kit.label(Kit.t("Historia rozmowy").to_upper(), 15, Kit.TEXT, Kit.display)
	name_of.size_flags_horizontal = SIZE_EXPAND_FILL
	top.add_child(name_of)
	var b := Kit.press(Kit.t("zamknij") + ("" if phone else " [H]"), show_history.bind(false), {"size": 11, "fill": Color(0, 0, 0, 0), "line": Color(0, 0, 0, 0), "color": Kit.DIM})
	b.focus_mode = FOCUS_NONE
	top.add_child(b)
	Kit.empty(_past_list)
	if not history:
		_past_list.add_child(Kit.para("Jeszcze nic nie padło.", 14))
	for h: Dictionary in history:
		var one := Kit.column(0)
		one.add_child(Kit.label(Kit.t(h.who).to_upper(), 10, h.color, Kit.mono_bold))
		one.add_child(Kit.para(h.text, 13, Kit.DIM if h.kind == "choice" else Color("cbd5e1") if h.kind == "passive" else Color("f1f5f9")))
		_past_list.add_child(one)
	await get_tree().process_frame
	_past_scroll.scroll_vertical = int(_past_scroll.get_v_scroll_bar().max_value)
