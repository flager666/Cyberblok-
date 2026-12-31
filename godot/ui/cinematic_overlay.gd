class_name CinematicOverlay
extends Control
## Over the picture while a scene plays: cinema bars, the badge of the stream, its split screen and
## the rust round the edges after the plug is pulled. The camera itself is SceneDirector's.

const BAR := 0.09
const BAR_SMALL := 0.07
const BAR_TIME := 0.7
const VEIL := Color(0.0157, 0.0235, 0.0392, 0.86)
const LIVE := Color("ef4444")

## Line of the story that is a scene now, or ""
var line := "":
	set(id):
		if id == line:
			return
		line = id
		_cue = Cinematics.CUES.get(id, {})
		var kind: String = _cue.get("overlay", "") if _cue.get("overlay") else ""
		if kind != _kind:
			_kind = kind
			_shown = 0
var _cue := {}
var _kind := ""
## How far the bars are in, and the badge
var _bars := 0.0
var _shown := 0.0
var _time := 0.0
var _viewers := 14871206
var _next_viewers := 0.0
var _rust: GradientTexture2D
var _studio: GradientTexture2D


func _ready() -> void:
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_IGNORE
	_rust = _round([0, 0.42, 0.7, 1], [Color(0.27, 0.04, 0.04, 0), Color(0.5, 0.11, 0.11, 0), Color(0.5, 0.11, 0.11, 0.35), Color(0.27, 0.04, 0.04, 0.82)], Vector2(0.5, 0.45), Vector2(1.207, 0.45))
	_studio = _round([0, 0.38, 0.75, 1], [Color("c4b5fd8c"), Color("6d28d98c"), Color("1e0a3cf2"), Color("1e0a3cf2")], Vector2(0.5, 0.38), Vector2(1.2, 0.38))


func _round(at: Array, colors: Array, middle: Vector2, edge: Vector2) -> GradientTexture2D:
	var g := Gradient.new()
	g.offsets = PackedFloat32Array(at)
	g.colors = PackedColorArray(colors)
	var t := GradientTexture2D.new()
	t.gradient = g
	t.fill = GradientTexture2D.FILL_RADIAL
	t.fill_from = middle
	t.fill_to = edge
	t.width = 256
	t.height = 256
	return t


func _process(delta: float) -> void:
	var wants := 1.0 if _cue and _cue.get("letterbox") != false else 0.0
	_bars = move_toward(_bars, wants, delta / BAR_TIME)
	_shown = minf(1, _shown + delta / 0.4)
	_time += delta
	_next_viewers -= delta
	if _next_viewers <= 0.0:
		_next_viewers = 0.42
		_viewers += randi_range(800, 7200)
	visible = _bars > 0.0 or _kind != ""
	if visible:
		queue_redraw()


func _draw() -> void:
	var bar := size.y * (BAR_SMALL if Kit.touch else BAR)
	match _kind:
		"rust_vignette":
			var pulse := 1.0 if GameSettings.calm else 0.925 - 0.075 * cos(_time * TAU / 2.4)
			draw_texture_rect(_rust, Rect2(Vector2.ZERO, size), false, Color(1, 1, 1, pulse))
			for i: int in 3:
				draw_rect(Rect2(size.x * 0.62 + i - 1, size.y * 0.25, 1, size.y * 0.5), Color(0.73, 0.11, 0.11, 0.5 if i == 1 else 0.2))
		"stream_split":
			_split(bar)
		"rec":
			_badge(Vector2(size.x * 0.97, bar + size.y * 0.012 + 14), _shown)
	var high := bar * ease(_bars, 0.4)
	draw_rect(Rect2(0, 0, size.x, high), Color.BLACK)
	draw_rect(Rect2(0, size.y - high, size.x, high), Color.BLACK)


func _blinks() -> bool:
	return GameSettings.calm or fmod(_time, 1.1) < 0.6


func _word(at: Vector2, text: String, points: int, color: Color, to_left := false) -> float:
	var font := Kit.mono_bold
	var wide := font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, points).x
	draw_string(font, at - Vector2(wide if to_left else 0.0, 0), text, HORIZONTAL_ALIGNMENT_LEFT, -1, points, color)
	return wide


func _dot(at: Vector2) -> void:
	var on := 1.0 if _blinks() else 0.15
	draw_circle(at, 8, Color(LIVE, 0.18 * on), true, -1, true)
	draw_circle(at, 5, Color(LIVE, on), true, -1, true)


## `at`: right end of its baseline.
func _badge(at: Vector2, alpha: float) -> void:
	var points := 10 if Kit.touch else 12
	at.x -= _word(at, " · %s %s" % [_grouped(_viewers), Kit.t("widzów")], points, Color(0.8, 0.84, 0.88, 0.8 * alpha), true)
	at.x -= _word(at, " " + Kit.t("NA ŻYWO · 20:00"), points, Color(0.99, 0.65, 0.65, 0.9 * alpha), true)
	at.x -= _word(at, "REC", points, Color(1, 1, 1, 0.9 * alpha), true)
	_dot(at - Vector2(14, points * 0.35))


static func _grouped(n: int) -> String:
	var s := str(n)
	for i in range(s.length() - 3, 0, -3):
		s = s.insert(i, "," if Lang.current() == "en" else " ")
	return s


func _split(bar: float) -> void:
	var under := 0.38 if Kit.touch else 0.34
	var points := 10 if Kit.touch else 11
	var top := bar + size.y * 0.025
	if Kit.touch:
		top += 8
	var bottom := size.y * (1.0 - under)
	var speaker: String = StoryData.DIALOGUES[line].speaker if line else ""
	# The third window is the scene itself: all round it is the layout of the stream
	var her := Rect2(size.x * 0.31, top, size.x * 0.665, bottom - top)
	draw_rect(Rect2(0, 0, size.x, her.position.y), VEIL)
	draw_rect(Rect2(0, her.end.y, size.x, size.y - her.end.y), VEIL)
	draw_rect(Rect2(0, her.position.y, her.position.x, her.size.y), VEIL)
	draw_rect(Rect2(her.end.x, her.position.y, size.x - her.end.x, her.size.y), VEIL)
	_ring(her, speaker == "fagatka")
	var name := Kit.t("KAM 1 · FAGATKA · POZIOM -2")
	var wide := Kit.mono_bold.get_string_size(name, HORIZONTAL_ALIGNMENT_LEFT, -1, points).x
	draw_rect(Rect2(her.position + Vector2(8, 8), Vector2(wide + 34, points + 12)), Color(0, 0, 0, 0.55))
	_dot(her.position + Vector2(20, 14 + points * 0.5))
	_word(her.position + Vector2(32, 13 + points), name, points, Color(1, 1, 1, 0.9))

	var gap := size.y * 0.016
	var high := (bottom - top - gap) / 2
	var him := Rect2(size.x * 0.025, top, size.x * 0.265, high)
	draw_rect(him, Color("0b0612"))
	draw_texture_rect(_studio, him, false)
	_silhouette(him)
	_ring(him, speaker == "kondzio")
	_word(him.position + Vector2(8, 6 + points), Kit.t("KONDZIO · SEKTOR ALFA"), points, Color("ede9fee6"))
	_word(him.end - Vector2(8, 8), Kit.t("♪ cyfrowa harmonia"), points - 1, Color("ddd6fecc"), true)
	var third := Rect2(him.position + Vector2(0, high + gap), him.size)
	draw_rect(third, Color("0b0803"))
	_wave(third)
	_ring(third, speaker == "flager")
	_word(third.position + Vector2(8, 6 + points), Kit.t("FLAGER · WIZJER · AUDIO"), points, Color("fcd34de6"))

	var line_at := top - 7
	_word(Vector2(size.x * 0.025, line_at), Kit.t("PROGRAM PIONIZACJA · LIVE"), points + 1, Color("ddd6fee6"))
	_badge(Vector2(size.x * 0.975, line_at), 1)


func _ring(r: Rect2, speaks: bool) -> void:
	if speaks:
		for i: int in 5:
			draw_rect(r.grow(2 + i * 2), Color(0.97, 0.44, 0.44, 0.16 - i * 0.03), false, 2)
	draw_rect(r, Color("f87171") if speaks else Color(0.28, 0.33, 0.41, 0.7), false, 2)


func _silhouette(r: Rect2) -> void:
	var dark := Color("1e1036e6")
	var middle := r.position.x + r.size.x / 2
	var head := r.size.y * 0.15
	draw_circle(Vector2(middle, r.end.y - r.size.y * 0.4 - head), head, dark, true, -1, true)
	var body := PackedVector2Array()
	var half := r.size.x * 0.23
	for i: int in 25:
		var a := PI + PI * i / 24
		body.append(Vector2(middle + cos(a) * half, r.end.y - r.size.y * 0.16 + sin(a) * r.size.y * 0.3))
	body.append(Vector2(middle + half, r.end.y))
	body.append(Vector2(middle - half, r.end.y))
	draw_colored_polygon(body, dark)


## The voice of the one who only listens in.
func _wave(r: Rect2) -> void:
	var t := 0.0 if GameSettings.calm else _time
	var points := PackedVector2Array()
	for i: int in 81:
		var p := i / 80.0
		var y := 0.5 + sin(p * 18 + t * 7) * 0.18 * sin(t * 1.7 + p * 3) + sin(p * 61 - t * 13) * 0.06 + (0.0 if GameSettings.calm else randf_range(-0.02, 0.02))
		points.append(r.position + r.size * Vector2(p, y))
	draw_polyline(points, Color(0.96, 0.62, 0.04, 0.25), 6, true)
	draw_polyline(points, Color("f59e0b"), 2, true)
