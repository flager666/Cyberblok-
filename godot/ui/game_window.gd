class_name GameWindow
extends Control
## A window over the game: dark behind, a sheet in the middle (the whole screen on a phone) whose
## middle part scrolls. `fill()` draws it from the story; `redraw()` does it again after a change.

signal closed
signal clicked

var story: Story
var wide := 768.0
## On a phone it takes the whole screen, else it stays a sheet
var whole := true

var head := Kit.column(4)
var body := Kit.column(12)
var foot := Kit.column(0)
var sheet := Kit.panel(Kit.SHEET, Kit.LINE, 22)

var _shade := ColorRect.new()
var _scroll := ScrollContainer.new()
var _frame := MarginContainer.new()


func _init(s: Story = null) -> void:
	story = s


func _ready() -> void:
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	_shade.color = Color(0, 0, 0, 0.82)
	_shade.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	add_child(_shade)
	_frame.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	_frame.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(_frame)
	_frame.add_child(sheet)
	var col := Kit.column(14)
	sheet.add_child(col)
	col.add_child(head)
	_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_scroll.size_flags_vertical = SIZE_EXPAND_FILL
	_scroll.follow_focus = true
	Kit.slim(_scroll)
	col.add_child(_scroll)
	col.add_child(foot)
	body.size_flags_horizontal = SIZE_EXPAND_FILL
	_scroll.add_child(body)
	resized.connect(_fit)
	body.minimum_size_changed.connect(_fit, CONNECT_DEFERRED)
	head.minimum_size_changed.connect(_fit, CONNECT_DEFERRED)
	if story:
		story.changed.connect(redraw)
	fill()
	_fit()
	_focus_first.call_deferred()


func fill() -> void:
	pass


func redraw() -> void:
	if not is_inside_tree():
		return
	var owner_now := get_viewport().gui_get_focus_owner()
	var was := owner_now.name if owner_now and is_ancestor_of(owner_now) else &""
	var at := _scroll.scroll_vertical
	for part: Node in [head, body, foot]:
		Kit.empty(part)
	fill()
	var again := find_child(was, true, false) as Control if was else null
	if again and not (again is Button and again.disabled):
		Kit.focus(again)
	else:
		_focus_first()
	_scroll.set_deferred(&"scroll_vertical", at)


func close() -> void:
	clicked.emit()
	closed.emit()


## Something in it was pressed.
func tap(act: Callable) -> Callable:
	return func() -> void:
		clicked.emit()
		act.call()


func _focus_first() -> void:
	for b: Node in find_children("*", "Button", true, false):
		if b.is_visible_in_tree() and not b.disabled and b.has_meta(&"first"):
			Kit.focus(b)
			return
	for b: Node in find_children("*", "Button", true, false):
		if b.is_visible_in_tree() and not b.disabled and b.focus_mode != FOCUS_NONE:
			Kit.focus(b)
			return


## The sheet is as high as what is in it, up to nine tenths of the screen.
func _fit() -> void:
	if not is_inside_tree():
		return
	var full := Kit.touch and whole
	var pad := 14.0 if Kit.touch else 22.0
	sheet.add_theme_stylebox_override(&"panel", Kit.box(Kit.SHEET, Kit.SHEET if full else sheet.get_meta(&"line", Kit.LINE), 1, pad))
	var side := 0.0 if full else maxf(8, (size.x - wide) / 2)
	var extra := head.get_combined_minimum_size().y + foot.get_combined_minimum_size().y + 28 + pad * 2
	var high := minf(size.y * (0.96 if Kit.touch else 0.9), body.get_combined_minimum_size().y + extra)
	var over := 0.0 if full else maxf(0, (size.y - high) / 2)
	for s: Array in [["left", side], ["right", side], ["top", over], ["bottom", over]]:
		_frame.add_theme_constant_override("margin_" + s[0], int(s[1]))


## Small line, title and a way out: what most windows start with.
func title(small: Array, text: String, way_out := "Zamknij", more: Array[Control] = []) -> void:
	var line := Kit.row(14)
	var names := Kit.column(0)
	names.size_flags_horizontal = SIZE_EXPAND_FILL
	names.add_child(Kit.mixed(small, 12))
	names.add_child(Kit.para(text, 24 if Kit.touch else 30, Color.WHITE, Kit.display))
	line.add_child(names)
	for m in more:
		line.add_child(m)
	if way_out:
		var b := Kit.press("✕" if Kit.touch else way_out, close, {"size": 12, "pad": Vector2(13, 6)})
		b.name = "close"
		b.size_flags_vertical = SIZE_SHRINK_BEGIN
		line.add_child(b)
	head.add_child(line)
	head.add_child(rule())


static func rule() -> ColorRect:
	var r := ColorRect.new()
	r.color = Kit.EDGE
	r.custom_minimum_size.y = 1
	return r


## Cards next to each other, as many as fit.
static func grid(columns: int, gap := 10) -> GridContainer:
	var g := GridContainer.new()
	g.columns = columns
	g.add_theme_constant_override(&"h_separation", gap)
	g.add_theme_constant_override(&"v_separation", gap)
	return g
