class_name Kit
extends RefCounted
## The look of the interface: fonts, colours and the few controls every screen is made of.

const INK := Color("051018")
const PANEL := Color("0a0f15")
const LINE := Color("334155")
const TEXT := Color("e2e8f0")
const DIM := Color("94a3b8")
const SKY := Color("38bdf8")
const PALE := Color("7dd3fc")
## The story's screens
const SHEET := Color("0b1016")
const CARD := Color("0e1520")
const EDGE := Color("1e293b")
const FAINT := Color("64748b")
const AMBER := Color("fbbf24")
const GREEN := Color("34d399")
const RED := Color("f87171")

## A phone in the hands: bigger things to hit, windows over the whole screen, short texts
static var touch := false

static var mono := _font("jetbrains-mono", 400)
static var mono_bold := _font("jetbrains-mono", 700)
static var display := _font("barlow-condensed", 700)
static var sans := _font("manrope", 400)
static var sans_medium := _font("manrope", 500)
static var sans_bold := _font("manrope", 700)


## Polish letters live in a file of their own.
static func _font(family: String, weight: int) -> Font:
	var font: FontFile = load("res://fonts/%s-latin-%d-normal.woff2" % [family, weight])
	font.fallbacks = [load("res://fonts/%s-latin-ext-%d-normal.woff2" % [family, weight])]
	return font


static func box(fill: Color, border: Color, width := 1, pad := 0.0) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = fill
	s.border_color = border
	s.set_border_width_all(width)
	s.set_content_margin_all(pad)
	s.anti_aliasing = false
	return s


static func label(text: String, size: int, color := TEXT, font: Font = null) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_override(&"font", font if font else mono)
	l.add_theme_font_size_override(&"font_size", size)
	l.add_theme_color_override(&"font_color", color)
	return l


static func button(text: String, size := 22, main := false) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size.y = 48
	b.add_theme_font_override(&"font", display)
	b.add_theme_font_size_override(&"font_size", size)
	var rest := box(SKY if main else Color("111c29"), SKY if main else LINE, 1, 10)
	var lit := box(PALE if main else Color("0b2336"), Color.WHITE if main else SKY, 2 if main else 1, 10)
	b.add_theme_stylebox_override(&"normal", rest)
	for state: StringName in [&"hover", &"pressed", &"focus", &"hover_pressed"]:
		b.add_theme_stylebox_override(state, lit)
	for state: StringName in [&"font_color", &"font_hover_color", &"font_pressed_color", &"font_focus_color", &"font_hover_pressed_color"]:
		b.add_theme_color_override(state, INK if main else TEXT)
	return b


static func column(gap := 10) -> VBoxContainer:
	var v := VBoxContainer.new()
	v.add_theme_constant_override(&"separation", gap)
	return v


static func row(gap := 8) -> HBoxContainer:
	var h := HBoxContainer.new()
	h.add_theme_constant_override(&"separation", gap)
	return h


# ── Parts of the story's screens: texts come in Polish and are translated here ───────────────────

static func t(text: String, args := []) -> String:
	return Translator.t(text, args)


## A text that breaks into lines.
static func para(text: String, size := 12, color := DIM, font: Font = null) -> Label:
	var l := label(t(text), size, color, font if font else sans)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	l.custom_minimum_size.x = 40
	return l


## A line that is cut with "…" where the room ends.
static func line(text: String, size := 12, color := TEXT, font: Font = null) -> Label:
	var l := label(t(text), size, color, font if font else mono)
	l.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	l.clip_text = true
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return l


## Pieces of one line in different colours: [[text, color, font?], …].
static func mixed(parts: Array, size := 12, gap := 6) -> HFlowContainer:
	var flow := HFlowContainer.new()
	flow.add_theme_constant_override(&"h_separation", gap)
	flow.add_theme_constant_override(&"v_separation", 1)
	for p: Array in parts:
		flow.add_child(label(t(p[0]), size, p[1], p[2] if p.size() > 2 else mono))
	return flow


## `look`: fill, line, color, size, font, pad (Vector2), high.
static func press(text: String, act: Callable, look := {}) -> Button:
	var b := Button.new()
	b.text = t(text)
	var fill: Color = look.get("fill", Color("161e29"))
	var edge: Color = look.get("line", LINE)
	var color: Color = look.get("color", TEXT)
	var pad: Vector2 = look.get("pad", Vector2(12, 6))
	b.add_theme_font_override(&"font", look.get("font", mono))
	b.add_theme_font_size_override(&"font_size", look.get("size", 12))
	b.custom_minimum_size.y = maxf(44.0 if touch else 0.0, look.get("high", 30))
	b.alignment = look.get("align", HORIZONTAL_ALIGNMENT_CENTER)
	for state: StringName in [&"normal", &"hover", &"pressed", &"hover_pressed", &"focus", &"disabled"]:
		var s := box(fill, edge)
		if state == &"disabled":
			s.bg_color = Color("151b26")
			s.border_color = EDGE
		elif state != &"normal":
			s.bg_color = fill.lightened(0.09)
			s.border_color = SKY if edge == LINE or edge == EDGE else edge.lightened(0.25)
		if state == &"focus":
			s.bg_color.a = 0
			s.border_color = PALE
		s.content_margin_left = pad.x
		s.content_margin_right = pad.x
		s.content_margin_top = pad.y
		s.content_margin_bottom = pad.y
		b.add_theme_stylebox_override(state, s)
	for state: StringName in [&"font_color", &"font_hover_color", &"font_pressed_color", &"font_focus_color", &"font_hover_pressed_color",
			&"icon_normal_color", &"icon_hover_color", &"icon_pressed_color", &"icon_focus_color"]:
		b.add_theme_color_override(state, color)
	b.add_theme_color_override(&"font_disabled_color", FAINT)
	if act:
		b.pressed.connect(act)
	return b


## The one big button of a screen.
static func main_button(text: String, act: Callable, size := 20, fill := SKY) -> Button:
	return press(t(text).to_upper(), act, {"fill": fill, "line": fill, "color": INK, "font": display, "size": size, "pad": Vector2(22, 8), "high": 44})


static func icon_button(icon: String, hint: String, act: Callable, on := false, high := 40.0) -> Button:
	var b := press("", act, {"fill": Color("0b2336f2") if on else Color("0b0f15eb"), "line": SKY if on else LINE,
			"color": PALE if on else TEXT, "pad": Vector2(9, 9), "high": high})
	b.icon = load("res://ui/icons/%s.svg" % icon)
	b.expand_icon = true
	b.custom_minimum_size = Vector2(b.custom_minimum_size.y, b.custom_minimum_size.y)
	b.tooltip_text = t(hint)
	b.focus_mode = Control.FOCUS_NONE
	return b


static func panel(fill := CARD, edge := EDGE, pad := 14.0) -> PanelContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override(&"panel", box(fill, edge, 1, pad))
	return p


## A thin bar filled to `share` (0..1).
static func bar(share: float, color: Color, high := 6.0, edge := EDGE) -> Panel:
	var p := Panel.new()
	p.custom_minimum_size = Vector2(20, high)
	p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	p.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_theme_stylebox_override(&"panel", box(Color("070b10"), edge))
	var part := ColorRect.new()
	part.color = color
	part.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(part)
	part.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	part.anchor_right = clampf(share, 0, 1)
	return p


## Six slots of a trait.
static func slots(value: int, cap: int, color: Color, last_shines := false) -> HBoxContainer:
	var h := row(6)
	for i in range(1, 7):
		var part := ColorRect.new()
		part.custom_minimum_size.y = 6
		part.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		part.color = Color(color, 1.0 if last_shines and i == value else 0.85) if i <= value \
				else Color(Color("11161f") if i > cap else Color("1e293b"), 0.45)
		h.add_child(part)
	return h


static func language(act: Callable, short := false) -> PanelContainer:
	var p := panel(Color("0b131ce6"), Color("475569"), 0)
	p.size_flags_horizontal = Control.SIZE_SHRINK_END
	var h := row(0)
	p.add_child(h)
	for l: Array in [["pl", "PL", "Polski"], ["en", "EN", "English"]]:
		var on: bool = Lang.current() == l[0]
		var b := press(l[1] if short else l[2], func() -> void:
			Lang.use(l[0])
			act.call(), {"fill": SKY if on else Color("0b131c"), "line": SKY if on else Color("0b131c"), "color": INK if on else TEXT, "font": mono_bold})
		b.name = "lang_" + l[0]
		h.add_child(b)
	return p


## Keeps the pad's and the keys' mark off the screen while a mouse or a finger is used.
static func focus(c: Control) -> void:
	c.grab_focus(not by_keys)

## The last thing pressed was a key or a pad
static var by_keys := false
## …and it was a pad
static var by_pad := false


static func gap(high := 0.0, wide := 0.0) -> Control:
	var c := Control.new()
	c.custom_minimum_size = Vector2(wide, high)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return c


static func empty(node: Node) -> void:
	for c in node.get_children():
		node.remove_child(c)
		c.queue_free()


## A thin dark bar instead of the engine's grey one.
static func slim(scroll: ScrollContainer) -> void:
	var bar := scroll.get_v_scroll_bar()
	bar.add_theme_stylebox_override(&"scroll", box(Color("0a1018"), Color(0, 0, 0, 0), 0, 3))
	for state: StringName in [&"grabber", &"grabber_highlight", &"grabber_pressed"]:
		bar.add_theme_stylebox_override(state, box(LINE if state == &"grabber" else SKY, Color(0, 0, 0, 0), 0, 3))
