class_name Walk
extends Node3D
## The part of the game on foot: the place, Fagatka in it, the camera and the thing she could use
## now. The story says where she is and what is there; what she uses is reported with `used`.

## She has touched the thing (id)
signal used(id: String)
## The thing within reach changed; {} for nothing
signal near_changed(thing: Dictionary)
## A foot came down
signal stepped(volume: float)

const REACH := 1.65
## Things the camera is inside of (and this close to) are not drawn
const MARGIN := 0.28
const MOUSE := Vector2(0.0068, 0.0052)
const PAD := Vector2(2.5, 1.65)
const PAD_DEAD := 0.12
## A click is a click up to this much of a move (pixels)
const CLICK := 8.0

## A menu, a talk or a scene has the controls
var locked := false:
	set(v):
		locked = v
		_dragging = false
## A scene moves the camera itself
var scene := false
## The thumbs on a phone: way (−1..1) and run
var thumb := Vector2.ZERO
var thumb_runs := false
## Tests: called every frame, returns [stick, run]
var pilot := Callable()
var near := {}

var _story: Story
var _map := ""
var _time := 0.0
var _stale := false
var _noted := 0.0
var _boxes: Array = []
var _solid: Array[MeshInstance3D] = []
var _solid_known := false
var _dragging := false
var _dragged := 0.0
var _drive := Fagatka.Drive.new()

@onready var place: Location = $Location
@onready var player: Fagatka = $Player
@onready var camera: WalkCamera = $Camera
@onready var _ring: MeshInstance3D = $Ring


func _ready() -> void:
	player.stepped.connect(func(volume: float) -> void: stepped.emit(volume))
	player.probe = _touch_wall


func play(story: Story) -> void:
	if _story:
		_story.changed.disconnect(_story_moved)
	_story = story
	story.changed.connect(_story_moved)
	_map = ""
	refresh()


## Seen to at the next frame: she may be in the middle of a movement that did it.
func _story_moved() -> void:
	_stale = true


## The story moved on: the place, her clothes and her position follow.
func refresh() -> void:
	_stale = false
	var s := _story.state
	place.show_place(s.mapId, s.act, s.flags)
	player.set_story(s)
	player.rain = place.rains()
	_solid_known = false
	_boxes.clear()
	for id: String in place.things:
		var box := Solid.bounds(_drawn(place.things[id]))
		if box.has_volume():
			_boxes.append([place.things[id], box.grow(MARGIN)])
	if s.mapId != _map:
		_map = s.mapId
		player.arrive(s.playerX, s.playerY)
		camera.arrive()
		_follow(-1.0, Vector2.ZERO)


static func _drawn(thing: Node3D) -> Array[MeshInstance3D]:
	var out: Array[MeshInstance3D] = []
	out.assign(thing.find_children("*", "MeshInstance3D", true, false))
	return out


func size() -> Vector2:
	var m: Dictionary = StoryData.MAPS[_map]
	return Vector2(m.cols, m.rows)


func _is_free(x: int, z: int) -> bool:
	return StoryData.is_walkable(_map, x, z, _story.state.act, _story.state.flags)


func _touch_wall(from: Vector3, way: Vector3, far: float) -> Variant:
	if not _solid_known:
		_solid_known = true
		_solid = Solid.meshes(place)
	return Solid.ray(_solid, from, way, far).get("position")


func _process(delta: float) -> void:
	if _story:
		step(clampf(delta, 0.001, 0.05))


func step(dt: float) -> void:
	_time += dt
	if _stale:
		refresh()
	var stick := Vector2.ZERO
	var runs := false
	if not locked:
		stick = Input.get_vector(&"move_left", &"move_right", &"move_up", &"move_down")
		if thumb.length() > stick.length():
			stick = thumb
		runs = Input.is_action_pressed(&"run") or thumb_runs
		if pilot:
			var wants: Array = pilot.call()
			stick = wants[0]
			runs = wants[1]
		_look(dt)
	# The stick is meant as seen by the camera
	var turn := camera.yaw if camera.behind else 0.0
	var way := stick.limit_length(1)
	_drive.way = Vector2(way.x * cos(turn) + way.y * sin(turn), way.y * cos(turn) - way.x * sin(turn))
	_drive.sprints = runs
	_drive.locked = locked
	_drive.scene = scene
	_drive.look = Vector2(camera.yaw + PI, (camera.pitch - WalkCamera.PITCH) * 0.6) if camera.behind else Vector2(NAN, 0)
	player.drive(dt, _drive)
	# The story knows where she is, for the save
	if _time - _noted > 0.25 and not _stale:
		_noted = _time
		_story.state.playerX = player.position.x
		_story.state.playerY = player.position.z
	_find_near()
	_follow(dt, stick)


func _follow(dt: float, stick: Vector2) -> void:
	if not scene:
		camera.follow(dt, player, stick, locked, size(), _is_free)
	place.closed = camera.behind
	for b: Array in _boxes:
		b[0].visible = not (camera.behind and (b[1] as AABB).has_point(camera.position))


## The right stick and the shoulder buttons.
func _look(dt: float) -> void:
	var look := Vector2(Input.get_joy_axis(0, JOY_AXIS_RIGHT_X), Input.get_joy_axis(0, JOY_AXIS_RIGHT_Y))
	if look.length() > PAD_DEAD:
		if camera.behind:
			camera.turn(-look.x * dt * PAD.x, look.y * dt * PAD.y)
		else:
			camera.zoom_by(look.y * dt * 0.75)
	camera.zoom_by(Input.get_axis(&"zoom_in", &"zoom_out") * dt * 0.65)


func _find_near() -> void:
	var closest := {}
	var best := REACH
	for o: Dictionary in place.objects:
		var at := middle(o)
		var d := Vector2(player.position.x - at.x, player.position.z - at.z).length()
		if d < best:
			best = d
			closest = o
	if closest.get("id") != near.get("id"):
		near = closest
		near_changed.emit(near)
	_ring.visible = not near.is_empty() and not locked and not scene
	if _ring.visible:
		_ring.position = middle(near) + Vector3.UP * 0.045
		var pulse := 1.0 + sin(_time * 5.2) * 0.08
		_ring.scale = Vector3(pulse, 1, pulse)
		var colour := Color(near.get("accent", "#38bdf8")).srgb_to_linear() * 1.45
		_ring.set_instance_shader_parameter(&"colour", Color(colour, 0.92))


static func middle(o: Dictionary) -> Vector3:
	return Vector3(o.tileX + o.get("width", 1) / 2.0, 0, o.tileY + o.get("height", 1) / 2.0)


## Uses a thing of this place, wherever she stands.
func use(o: Dictionary) -> void:
	if not locked and o:
		player.use_thing(o.kind, place.things.get(o.id), func() -> void: used.emit(o.id))


## Uses what is under a point of the screen.
func use_at(point: Vector2) -> void:
	use(_thing_at(point))


func _unhandled_input(event: InputEvent) -> void:
	# With the thumbs on the screen StoryTouch says what a finger means
	if locked or not _story or Kit.touch and event is InputEventMouse:
		return
	if event.is_action_pressed(&"use"):
		if near:
			Input.start_joy_vibration(0, 0.25, 0.4, 0.065)
			use(near)
			get_viewport().set_input_as_handled()
	elif event.is_action_pressed(&"camera"):
		camera.behind = not camera.behind
	elif event.is_action_pressed(&"recentre"):
		if camera.behind:
			camera.recentre(player.loco.yaw)
	elif event is InputEventMouseButton:
		_click(event)
	elif event is InputEventMouseMotion and _dragging:
		_dragged += event.relative.length()
		if camera.behind:
			drag(event.relative)


## Turns the camera by a move of the mouse or a finger (pixels).
func drag(by: Vector2) -> void:
	camera.turn(-by.x * MOUSE.x, by.y * MOUSE.y)


func _click(event: InputEventMouseButton) -> void:
	match event.button_index:
		MOUSE_BUTTON_WHEEL_UP:
			camera.zoom_by(-0.08)
		MOUSE_BUTTON_WHEEL_DOWN:
			camera.zoom_by(0.08)
		MOUSE_BUTTON_LEFT, MOUSE_BUTTON_RIGHT:
			if event.pressed:
				_dragging = true
				_dragged = 0
			elif _dragging:
				_dragging = false
				if _dragged <= CLICK and event.button_index == MOUSE_BUTTON_LEFT:
					use(_thing_at(event.position))


## The thing under the mouse, by the box around it.
func _thing_at(point: Vector2) -> Dictionary:
	var from := camera.project_ray_origin(point)
	var way := camera.project_ray_normal(point)
	var best := INF
	var found := {}
	for o: Dictionary in place.objects:
		var box := AABB(middle(o) - Vector3(o.get("width", 1) / 2.0, 0, o.get("height", 1) / 2.0), Vector3(o.get("width", 1), 1.6, o.get("height", 1)))
		var hit: Variant = box.intersects_ray(from, way)
		if hit != null and from.distance_to(hit) < best:
			best = from.distance_to(hit)
			found = o
	return found
