class_name FigureTalk
extends RefCounted
## Talking motions of a figure of plain shapes (Rysiek has no skeleton): the head follows whoever he
## talks to and the arms swing up from the shoulder. Goes on top of the breathing of Location.

const TIME := 1.9

var _gesture := ""
var _t := 0.0
var _head_yaw := 0.0
var _of: Node3D
var _head: Node3D
var _torso: Node3D
var _arms: Array[Node3D] = [null, null]
var _rest: Array[Transform3D] = [Transform3D(), Transform3D()]


func play(gesture: String) -> void:
	_gesture = gesture
	_t = 0


## The head of the figure in `thing`, or null.
func head_in(thing: Node3D) -> Node3D:
	if thing != _of or not is_instance_valid(_head):
		_of = thing
		_head = null
		_torso = null
		_arms = [null, null]
		for n: Node3D in thing.find_children("*", "Node3D", true, false):
			match n.get_meta("anim", ""):
				"head":
					_head = n
				"torso":
					_torso = n
				"arm_left":
					_arms[0] = n
				"arm_right":
					_arms[1] = n
		for i: int in 2:
			if _arms[i]:
				_rest[i] = _arms[i].transform
	return _head


## `target`: the eyes of whoever he talks to, or null. After Location has moved head and chest.
func update(thing: Node3D, target: Variant, dt: float) -> void:
	var head := head_in(thing)
	var want := 0.0
	if head and target != null:
		var to: Variant = HeadLook.turn_to(head.global_position, thing.rotation.y, target)
		if to != null:
			want = to.x
	_head_yaw += (want - _head_yaw) * (1.0 - exp(-5.0 * dt))
	if head and target != null:
		head.rotation.y = _head_yaw + head.rotation.y * 0.25
	if _torso and target != null:
		_torso.rotation.y = _head_yaw * 0.3
	var e := 0.0
	var beat := 0.0
	if _gesture:
		_t += dt
		if _t >= TIME:
			_gesture = ""
		else:
			e = minf(1, sin(PI * _t / TIME) * 1.6)
			beat = sin(_t * 7) * e
	if head:
		head.rotation.z = 0.16 * e if _gesture in ["question", "shrug"] else 0.0
		match _gesture:
			"deny":
				head.rotation.y += sin(_t * 9) * 0.28 * e
			"agree", "nod", "explain":
				head.rotation.x += maxf(0, beat) * 0.2
			"angry":
				head.rotation.x += 0.12 * e
	var both := _gesture in ["open_hands", "shrug", "angry", "clap"]
	_move_arm(0, e if both or _gesture == "explain_left" else 0.0, beat)
	_move_arm(1, e if _gesture and _gesture not in ["explain_left", "nod", "agree"] else 0.0, beat)


func _move_arm(i: int, e: float, beat: float) -> void:
	var arm := _arms[i]
	if not arm:
		return
	var rest := _rest[i].basis.get_euler()
	var raise := -1.0 if _gesture == "point" else -0.95 if _gesture == "angry" else -0.65
	var out := 0.45 if _gesture in ["shrug", "open_hands"] else 0.12
	arm.rotation = Vector3(rest.x + raise * e + beat * 0.12, rest.y, rest.z + (-1 if i == 0 else 1) * out * e)
	# The box turns about its middle: lifted and pushed so that the shoulder stays in place
	arm.position = _rest[i].origin + Vector3(0, 0.07, 0.09) * e
