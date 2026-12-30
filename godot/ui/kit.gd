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

static var mono := _font("jetbrains-mono", 400)
static var mono_bold := _font("jetbrains-mono", 700)
static var display := _font("barlow-condensed", 700)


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
