class_name Hud
extends CanvasLayer
## The small readout of the fight, kept out of the way: ships and shield on the left, the big
## enemy's health in the middle, captions, and the aids of the low views. [H] hides all of it.

signal pause_wanted
signal view_wanted
signal hide_wanted
signal kartofel_wanted

const ARROWS := 6
const FAR := 430.0
const LEFT_X := 14.0
const FONT := 12

var hidden := false:
	set(v):
		hidden = v
		_sync()
var view := &"top"
const EDGE := Vector4(10, 8, 10, 10)
## distances kept from the edges: left, top, right, bottom
var margins := EDGE
var touch := TouchControls.new()
## The story's Kartofel-Bank is charged and can be used
var kartofel := false

var _f: ViewFrame
var _playing := false
var _canvas := Control.new()
var _buttons := HBoxContainer.new()
var _eye: Button
var _potato: Button
var _view_name := Kit.label("", 14)
var _view_left := 0.0
## how to change height, said once
var _lesson := Kit.label("", 18, Color("e0f2fe"), Kit.mono_bold)
var _teach_left := 0.0
var _stage_small := Kit.label("", 15, Color("67e8f9"))
var _stage_big := Kit.label("", 32, Color("f8fafc"), Kit.mono_bold)
var _radio := PanelContainer.new()
var _radio_text := RichTextLabel.new()
var _glitch := ColorRect.new()
var _flash := ColorRect.new()

var _hit_side := &""
var _hit_left := 0.0
var _hit_before := 0.0
var _threat := Vector2.UP


func _ready() -> void:
	layer = 5
	_glitch.material = ShaderMaterial.new()
	_glitch.material.shader = preload("res://shaders/glitch.gdshader")
	var add := CanvasItemMaterial.new()
	add.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
	_flash.material = add
	for full: Control in [_flash, _glitch, _canvas]:
		full.set_anchors_preset(Control.PRESET_FULL_RECT)
		full.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(full)
	_canvas.draw.connect(_paint)
	flash(0.0)

	_buttons.add_theme_constant_override(&"separation", 6)
	_buttons.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	_buttons.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	add_child(_buttons)
	_eye = _icon("H", func() -> void: hide_wanted.emit())
	_icon("V", func() -> void: view_wanted.emit())
	_icon("P", func() -> void: pause_wanted.emit())

	_potato = Kit.button("[Q] Kartofel-Bank", 13)
	_potato.focus_mode = Control.FOCUS_NONE
	_potato.add_theme_font_override(&"font", Kit.mono_bold)
	for state: StringName in [&"normal", &"hover", &"pressed", &"hover_pressed"]:
		_potato.add_theme_stylebox_override(state, Kit.box(Color("022c22cc") if state == &"normal" else Color("064e3b"), Kit.GREEN, 1, 8))
	for state: StringName in [&"font_color", &"font_hover_color", &"font_pressed_color"]:
		_potato.add_theme_color_override(state, Color("a7f3d0"))
	_potato.visible = false
	_potato.pressed.connect(func() -> void: kartofel_wanted.emit())
	add_child(_potato)

	for l: Label in [_view_name, _stage_small, _stage_big, _lesson]:
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		l.set_anchors_preset(Control.PRESET_TOP_WIDE)
		l.add_theme_constant_override(&"outline_size", 6)
		l.add_theme_color_override(&"font_outline_color", Color(0, 0, 0, 0.6))
		l.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(l)

	_radio.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	_radio.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_radio.grow_vertical = Control.GROW_DIRECTION_BEGIN
	_radio.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_radio_text.bbcode_enabled = true
	_radio_text.fit_content = true
	_radio_text.scroll_active = false
	_radio_text.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_radio_text.add_theme_font_override(&"normal_font", Kit.mono)
	_radio_text.add_theme_font_override(&"bold_font", Kit.mono_bold)
	_radio_text.add_theme_font_size_override(&"normal_font_size", 14)
	_radio_text.add_theme_font_size_override(&"bold_font_size", 14)
	_radio.add_child(_radio_text)
	_radio.visible = false
	add_child(_radio)
	add_child(touch)
	move_child(touch, _canvas.get_index() + 1)
	touch.margins = margins
	touch.buttons.assign(_buttons.get_children() + [_potato])
	touch.pressed.connect(func(b: Button) -> void: b.pressed.emit())
	touch.used_changed.connect(_size_buttons)
	_sync()


## A phone's safe area adds to the usual distance from the edges.
func set_margins(safe: Vector4) -> void:
	margins = EDGE + safe
	touch.margins = margins


## Fingers need bigger buttons; while they fly, the touch layer presses them itself.
func _size_buttons(by_touch: bool) -> void:
	for b: Button in _buttons.get_children():
		b.custom_minimum_size = Vector2.ONE * (54 if by_touch else 36)
		b.mouse_filter = Control.MOUSE_FILTER_IGNORE if by_touch else Control.MOUSE_FILTER_STOP
	_buttons.reset_size()
	_potato.text = "KARTOFEL" if by_touch else "[Q] Kartofel-Bank"
	_potato.mouse_filter = Control.MOUSE_FILTER_IGNORE if by_touch else Control.MOUSE_FILTER_STOP
	_potato.custom_minimum_size.y = 54 if by_touch else 36
	_potato.reset_size()


func _icon(key: String, act: Callable) -> Button:
	var b := Kit.button(key, 16)
	b.focus_mode = Control.FOCUS_NONE
	b.custom_minimum_size = Vector2(36, 36)
	for state: StringName in [&"normal", &"hover", &"pressed", &"hover_pressed"]:
		b.add_theme_stylebox_override(state, Kit.box(Color("070c14d9") if state == &"normal" else Color("17212e"), Kit.LINE))
	b.add_theme_font_override(&"font", Kit.mono_bold)
	b.pressed.connect(act)
	_buttons.add_child(b)
	return b


func _sync() -> void:
	for b: Button in _buttons.get_children():
		b.visible = b == _eye or not hidden
	if _eye:
		_eye.modulate.a = 0.4 if hidden else 1.0
	_canvas.queue_redraw()


func name_view(v: StringName, seconds: float) -> void:
	_view_name.text = tr(CyberCamera.LABELS[v])
	_view_left = seconds


## The fight with the mech: how to climb and dive, for whatever the player holds.
func teach_heights() -> void:
	_teach_left = 6.0
	_lesson.text = tr("WYSOKOŚĆ: suwak nad EMP") if touch.used else \
			tr("WYSOKOŚĆ: prawy analog góra / dół") if not Input.get_connected_joypads().is_empty() else tr("WYSOKOŚĆ: [E] w górę, [C] w dół")


func say(line: Dictionary) -> void:
	_radio.visible = not line.is_empty()
	if line.is_empty():
		return
	var witek: bool = line.speaker == "witek"
	var style := Kit.box(Color("070c14a6"), Color("ff5522") if witek else Kit.SKY, 0, 6)
	style.border_width_left = 2
	style.content_margin_left = 10
	_radio.add_theme_stylebox_override(&"panel", style)
	var text: String = tr(line.text)
	_radio_text.text = "[b][color=%s]%s[/color][/b] %s" % ["#ff8a5c" if witek else "#7dd3fc", "WITEK" if witek else "FLAGER", text]
	_radio_text.custom_minimum_size.x = minf(minf(600, _canvas.size.x - 380), 90 + (text.length() + 7) * 8.5)


## Colours the whole screen for a moment: the laser's shot.
func flash(amount: float) -> void:
	_flash.visible = amount > 0.01
	_flash.color = Color(1.0, 0.84, 0.82, 1.0) * amount


func update(f: ViewFrame, playing: bool, calm: bool) -> void:
	_f = f
	_playing = playing
	var w := f.world
	visible = playing
	var glitch := 0.0 if calm else minf(1.0, w.glitch * 3)
	_glitch.visible = glitch > 0
	_glitch.material.set_shader_parameter(&"amount", glitch)
	touch.bombs = w.player.bombs
	touch.heights = w.tall() and not w.frozen_climax
	touch.flies_at = flies_at(w.player.h)
	touch.ready_to_fire = w.player.bombs > 0 and w.player.bomb_wave_timer <= 0
	_buttons.position = Vector2(_canvas.size.x - _buttons.size.x - margins.z, margins.y)
	_potato.visible = kartofel and (touch.used or not hidden)
	# Over the EMP button on a phone, else in the corner
	# (beside it while the height slider is there)
	_potato.position = _canvas.size - _potato.size - Vector2(margins.z + 4, margins.w + (TouchControls.EMP * 2 + 48 if touch.used else 4.0))
	if touch.used and touch.heights:
		_potato.position = touch._emp_at() - Vector2(TouchControls.EMP + 18 + _potato.size.x, _potato.size.y / 2)
	_teach_left = maxf(0.0, _teach_left - f.dt)
	_lesson.visible = _teach_left > 0 and not hidden
	_lesson.modulate.a = minf(1.0, _teach_left / 0.5)
	_lesson.offset_top = margins.y + 44
	_radio.offset_bottom = -margins.w

	_view_left -= f.dt
	_view_name.visible = _view_left > 0 and not hidden
	_view_name.offset_top = _canvas.size.y * 0.16
	var title := tr(CyberData.STAGE_NAMES[w.stage]).split(" · ")
	var intro := w.intro > 0 and not hidden
	_stage_small.visible = intro
	_stage_big.visible = intro
	_stage_small.text = title[0]
	_stage_big.text = title[1] if title.size() > 1 else ""
	_stage_small.offset_top = _canvas.size.y * 0.24
	_stage_big.offset_top = _canvas.size.y * 0.24 + 24
	_radio.modulate.a = 0.0 if hidden else 1.0

	_note_hit(w)
	_hit_left = maxf(0.0, _hit_left - f.dt)
	_canvas.queue_redraw()


## Whatever is nearest is what hits next: the cockpit lights up on that side.
func _note_hit(w: CyberWorld) -> void:
	var pl := w.player
	if pl.hit_flash > _hit_before + 0.01 and view == &"cockpit":
		_hit_side = CyberCamera.hit_side(_threat.x, _threat.y)
		_hit_left = 0.65
	_hit_before = pl.hit_flash
	_threat = Vector2.UP
	var nearest := 150.0
	for e in w.enemies:
		nearest = _note_near(e.x - pl.x, e.y - pl.y, nearest)
	for b in w.bullets:
		if not b.from_player:
			nearest = _note_near(b.x - pl.x, b.y - pl.y, nearest)


func _note_near(dx: float, dy: float, nearest: float) -> float:
	var d := CyberWorld.dist(dx, dy)
	if d >= nearest:
		return nearest
	_threat = Vector2(dx, dy)
	return d


# --- Drawing -------------------------------------------------------------------------------------

func _paint() -> void:
	if not _playing or not _f:
		return
	if view == &"cockpit" and _f.world.intro <= 0:
		_paint_cockpit()
	if _hit_left > 0:
		_paint_hit()
	if hidden:
		return
	if (_f.low > 0.6 or _field_hidden()) and _f.world.intro <= 0 and not _f.world.defeated and _f.cinematic < 0.3:
		_paint_arrows()
	_paint_player()
	_paint_big_enemy()
	_paint_height()


func _text(at: Vector2, text: String, color: Color, bold := false, size := FONT) -> void:
	_canvas.draw_string(Kit.mono_bold if bold else Kit.mono, at, text, HORIZONTAL_ALIGNMENT_LEFT, -1, size, color)


func _paint_player() -> void:
	var w := _f.world
	var pl := w.player
	var in_boss := w.boss.active
	var rows := 2 + int(pl.speed_boost) + int(not in_boss) + int(not in_boss and w.combo >= 2)
	var at := Vector2(margins.x, margins.y)
	var wide := maxf(150.0, 80.0 + pl.max_shield * 19.0)
	_canvas.draw_rect(Rect2(at, Vector2(wide, rows * 18 + 10)), Color("070c14cc"))
	_canvas.draw_rect(Rect2(at, Vector2(wide, rows * 18 + 10)), Color(0, 0.94, 1, 0.35), false, 1.0)
	var y := at.y + 18
	var x := at.x + 8
	var values := x + 58
	_text(Vector2(x, y), tr("STATKI"), Kit.DIM)
	for i in pl.max_lives:
		var c := Vector2(values + 6 + i * 17, y - 5)
		_canvas.draw_colored_polygon([c + Vector2(0, -6), c + Vector2(6, 6), c + Vector2(0, 3), c + Vector2(-6, 6)],
				Color("34d399") if i < pl.lives else LINE_OFF)
	y += 18
	_text(Vector2(x, y), tr("TARCZA"), Kit.DIM)
	for i in pl.max_shield:
		var r := Rect2(values + i * 19, y - 9, 15, 8)
		_canvas.draw_rect(r, Kit.SKY if i < pl.shield else Color("0f172a"))
		_canvas.draw_rect(r, Kit.PALE if i < pl.shield else LINE_OFF, false, 1.0)
	if pl.speed_boost:
		y += 18
		_text(Vector2(x, y), tr("NAPĘD"), Kit.DIM)
		_text(Vector2(values, y), "+15%", Kit.TEXT, true)
	if in_boss:
		return
	y += 18
	_text(Vector2(x, y), tr("WYNIK"), Kit.DIM)
	_text(Vector2(values, y), Lang.number(w.score), Kit.TEXT)
	if w.combo >= 2:
		y += 18
		var k := CyberWorld.combo_multiplier(w.combo)
		var hue := Color("fda4af") if k >= 4 else Color("fcd34d") if k >= 2 else Kit.TEXT
		_text(Vector2(x, y), "COMBO", Color("fcd34d"), true)
		_text(Vector2(values, y), str(w.combo), Color("fef3c7"))
		_text(Vector2(values + 32, y), "×" + Lang.decimal(k), hue, true)
		_canvas.draw_rect(Rect2(x, y + 4, (wide - 16) * clampf(w.combo_timer / CyberWorld.COMBO_WINDOW, 0, 1), 2), Color("fcd34d"))


const LINE_OFF := Color("334155")


func _paint_big_enemy() -> void:
	var w := _f.world
	var share := 0.0
	var title := ""
	var hue := Color("22d3ee")
	if w.guardian and w.guardian.phase == &"fight":
		share = CyberGuardians.health(w)
		title = tr(CyberData.GUARDIAN_NAMES[w.guardian.stage])
	elif w.boss.active and not w.frozen_climax:
		share = maxf(0.0, w.boss.hp / maxf(1.0, w.boss.max_hp))
		title = tr("WITEK-OMEGA")
		hue = [Color.WHITE, Color("ff5522"), Color("e879f9"), Color("f87171")][w.boss.phase]
	else:
		return
	var wide := minf(430.0, _canvas.size.x - 440.0)
	var at := Vector2((_canvas.size.x - wide) / 2, margins.y)
	_canvas.draw_rect(Rect2(at, Vector2(wide, 36)), Color("090c14cc"))
	_canvas.draw_rect(Rect2(at, Vector2(wide, 36)), Color(hue, 0.75), false, 1.0)
	_text(at + Vector2(10, 15), title, hue, true)
	if w.boss.active:
		var phase := "%s %d/3" % [tr("FAZA"), w.boss.phase]
		_text(at + Vector2(wide - 10 - Kit.mono.get_string_size(phase, HORIZONTAL_ALIGNMENT_LEFT, -1, FONT).x, 15), phase, Kit.DIM)
	var bar := Rect2(at + Vector2(10, 21), Vector2(wide - 20, 8))
	_canvas.draw_rect(bar, Color("020617"))
	_canvas.draw_rect(Rect2(bar.position, Vector2(bar.size.x * share, bar.size.y)), hue)
	for i in range(1, int(bar.size.x / 16)):
		_canvas.draw_rect(Rect2(bar.position + Vector2(i * 16 - 2, 0), Vector2(2, 8)), Color(0.035, 0.047, 0.08, 0.5))


static func flies_at(h: float) -> float:
	return inverse_lerp(CyberWorld.LOWEST, CyberWorld.HIGHEST, h)


## A scale of heights: the mech's legs, body and head.
static func draw_heights(on: CanvasItem, r: Rect2, clear: float) -> void:
	on.draw_rect(r, Color("070c14", 0.6 * clear))
	var from := 0.0
	for part: Array in [[CyberBoss.LEGS[0], Kit.DIM], [CyberBoss.TORSO[0], Color("e879f9")], [CyberBoss.HEAD[0], Color("fde047")]]:
		var to := flies_at(part[0])
		on.draw_rect(Rect2(r.position.x + 3, r.end.y - to * r.size.y + 1, r.size.x - 6, (to - from) * r.size.y - 2), Color(part[1], 0.4 * clear))
		from = to
	on.draw_rect(r, Color(Kit.PALE, 0.5 * clear), false, 1.0)


## From above height does not show in the picture: a scale tells it. (A phone has it on the slider.)
func _paint_height() -> void:
	var w := _f.world
	if _f.rise < 0.5 or _f.low > 0.5 or touch.used or w.frozen_climax or w.defeated or _f.cinematic > 0.3:
		return
	var r := Rect2(_canvas.size.x - margins.z - 16, _canvas.size.y * 0.5 - 90, 12, 180)
	draw_heights(_canvas, r, 1.0)
	var names := [["NOGI", 0.0, CyberBoss.LEGS[0]], ["RDZEŃ", CyberBoss.LEGS[0], CyberBoss.TORSO[0]], ["GŁOWA", CyberBoss.TORSO[0], CyberBoss.HEAD[0]]]
	for n: Array in names:
		var mid := (maxf(0, flies_at(n[1])) + flies_at(n[2])) / 2
		var text := tr(n[0])
		var wide := Kit.mono.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, FONT).x
		var here: bool = w.player.h > n[1] and w.player.h <= n[2]
		_text(Vector2(r.position.x - 20 - wide, r.end.y - mid * r.size.y + 4), text, Kit.TEXT if here else Kit.DIM, here)
	var y := r.end.y - flies_at(w.player.h) * r.size.y
	_canvas.draw_colored_polygon([Vector2(r.position.x + 3, y), Vector2(r.position.x - 9, y - 6), Vector2(r.position.x - 9, y + 6)], Kit.SKY)


## A thin dark canopy frame at the edges.
func _paint_cockpit() -> void:
	var s := _canvas.size / 100.0
	var inner: Array[Vector2] = [Vector2(4, 0), Vector2(1.2, 62), Vector2(9, 97), Vector2(91, 97), Vector2(98.8, 62), Vector2(96, 0)]
	for i in inner.size():
		inner[i] *= s
	var dark := Color("05080de0")
	var h := _canvas.size.y
	var w := _canvas.size.x
	for shape: PackedVector2Array in [
		PackedVector2Array([Vector2.ZERO, inner[0], inner[1], inner[2], Vector2(inner[2].x, h), Vector2(0, h)]),
		PackedVector2Array([Vector2(w, 0), inner[5], inner[4], inner[3], Vector2(inner[3].x, h), Vector2(w, h)]),
		PackedVector2Array([inner[2], inner[3], Vector2(inner[3].x, h), Vector2(inner[2].x, h)]),
	]:
		_canvas.draw_colored_polygon(shape, dark)
	_canvas.draw_polyline(PackedVector2Array(inner), Color("38505f"), 1.5, true)


func _paint_hit() -> void:
	var s := _canvas.size
	var hot := Color(1, 0.235, 0.196, 0.75 * _hit_left / 0.65)
	var cold := Color(hot, 0)
	var deep := s * 0.26
	var quad: PackedVector2Array
	match _hit_side:
		&"left": quad = [Vector2.ZERO, Vector2(0, s.y), Vector2(deep.x, s.y), Vector2(deep.x, 0)]
		&"right": quad = [Vector2(s.x, 0), s, Vector2(s.x - deep.x, s.y), Vector2(s.x - deep.x, 0)]
		&"front": quad = [Vector2.ZERO, Vector2(s.x, 0), Vector2(s.x, deep.y), Vector2(0, deep.y)]
		_: quad = [Vector2(0, s.y), s, Vector2(s.x, s.y - deep.y), Vector2(0, s.y - deep.y)]
	_canvas.draw_polygon(quad, [hot, hot, cold, cold])


## True when a narrow screen cuts the field off at a side.
func _field_hidden() -> bool:
	var y := _f.world.player.y
	return _edge(Arena.at(40.0, y)) != Vector2.ZERO or _edge(Arena.at(Arena.WIDTH - 40.0, y)) != Vector2.ZERO


## Arrows at the rim for what is out of the picture: threats, and in green the way through a barrier.
func _paint_arrows() -> void:
	var w := _f.world
	var pl := w.player
	var unseen: Array[Array] = []
	for e in w.enemies:
		var chief := CyberWorld.is_guardian(e.kind)
		var d := CyberWorld.dist(e.x - pl.x, e.y - pl.y)
		if chief or d < FAR:
			unseen.push_back([0.0 if chief else d, e.x, e.y, Color("ff5a4a") if chief else Color("fb923c")])
	if w.boss.active and not w.boss.destroyed:
		unseen.push_back([0.0, w.boss.x, w.boss.y, Color("ff5a4a"), w.boss.core_height()])
	for b in w.bullets:
		if b.from_player or (b.x - pl.x) * b.vx + (b.y - pl.y) * b.vy >= 0:
			continue
		var d := CyberWorld.dist(b.x - pl.x, b.y - pl.y)
		if d < FAR:
			unseen.push_back([d, b.x, b.y, Color("fde047"), b.h])
	for h in w.hazards:
		if h.kind == &"barrier" and h.y < pl.y:
			unseen.push_back([0.0, h.gap_x, maxf(34.0, h.y), Color("86efac")])
	unseen.sort_custom(func(a: Array, b: Array) -> bool: return a[0] < b[0])
	# an upright phone draws the same picture much smaller
	var k := clampf(1.2 * _canvas.size.y / _canvas.size.x, 1.0, 2.4)
	var shown := 0
	for u in unseen:
		if shown >= ARROWS:
			break
		var way := _edge(Arena.at(u[1], u[2], _f.up(u[4]) if u.size() > 4 else Arena.PLAY_Y))
		if way == Vector2.ZERO:
			continue
		shown += 1
		var half := _canvas.size / 2
		var at := half + way * half
		at -= Vector2(way.x * 26 * k, way.y * (74 if way.y < 0 else 26 * k))
		var turn := Transform2D(Vector2(way.x * half.x, way.y * half.y).angle() + PI / 2, Vector2(k, k), 0.0, at)
		var shape: PackedVector2Array = [turn * Vector2(0, -11), turn * Vector2(11, 9), turn * Vector2(0, 3.5), turn * Vector2(-11, 9)]
		var c: Color = u[3]
		c.a = 1.0 - 0.65 * u[0] / FAR
		_canvas.draw_colored_polygon(shape, c)
		shape.push_back(shape[0])
		_canvas.draw_polyline(shape, Color("05080d"), 1.5, true)


## Where on the rim (−1..1, y down) something out of view is; zero when it is in view.
func _edge(at: Vector3) -> Vector2:
	var cam := _f.camera
	var local := cam.global_transform.affine_inverse() * at
	var tall := tan(deg_to_rad(cam.fov) / 2)
	var wide := tall * _canvas.size.x / _canvas.size.y
	var depth := -local.z
	var p := Vector2(local.x / wide, -local.y / tall) / maxf(0.01, absf(depth))
	if depth <= 0: # behind the camera: on the bottom rim, on its own side
		return Vector2(clampf(p.x, -1, 1), 1)
	if absf(p.x) < 1 and absf(p.y) < 1:
		return Vector2.ZERO
	return p / maxf(absf(p.x), absf(p.y))
