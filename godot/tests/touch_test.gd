extends SceneTree
## Two thumbs on the glass: the stick, the EMP button and the HUD's buttons with the stick held.
##   godot --headless --path godot -s tests/touch_test.gd

const STEP := 1.0 / 60.0

var _cyber: Cyber
var _failed := 0


func _initialize() -> void:
	CyberRecords.path = "user://touch_test_%d.cfg" % OS.get_process_id()
	DirAccess.remove_absolute(ProjectSettings.globalize_path(CyberRecords.path))
	_cyber = load("res://scenes/cyber.tscn").instantiate()
	root.add_child(_cyber)
	_run.call_deferred()


func _run() -> void:
	# (only now: becoming ready switches it on)
	_cyber.set_process(false)
	root.size = Vector2i(1280, 720)
	await process_frame
	var touch := _cyber.hud.touch
	_check(not touch.visible, "hidden before the first touch")
	_cyber.play(&"normal")
	_fly(1)
	_finger(0, Vector2(200, 500), true)
	_check(touch.visible, "shown from the first touch")
	_check(touch.move == Vector2.ZERO, "the stick starts where the thumb lands")
	_fly(300)
	_drag(0, Vector2(330, 500))
	var before := _cyber.world.player.x
	_fly(20)
	_check(touch.move.x > 0.99 and _cyber.world.player.x > before + 20, "the ship follows the stick")
	_drag(0, Vector2(250, 500))
	_check(touch.move.x < 0, "turning back answers at once")

	var bombs := _cyber.world.player.bombs
	_finger(1, touch._emp_at() + Vector2(10, -10), true)
	_fly(2)
	_check(_cyber.world.player.bombs == bombs - 1, "EMP with the other thumb")
	_finger(1, touch._emp_at(), false)
	_check(touch.move.x < 0, "the stick stays held")
	var view := _cyber.view
	_finger(1, touch.buttons[1].get_global_rect().get_center(), true)
	_check(_cyber.view != view, "the camera button with the stick held")
	_finger(1, Vector2.ZERO, false)
	_finger(1, touch.buttons[2].get_global_rect().get_center(), true)
	_check(_cyber.state == Cyber.State.PAUSED, "the pause button")
	_fly(1)
	_check(touch.move == Vector2.ZERO and not touch.visible, "pausing lets go of the stick")
	var key := InputEventKey.new()
	key.physical_keycode = KEY_W
	key.pressed = true
	root.push_input(key)
	_check(not touch.used, "a key puts the controls away")
	print("touch_test: %s" % ("OK" if _failed == 0 else "%d failed" % _failed))
	quit(mini(1, _failed))


func _fly(steps: int) -> void:
	for k in steps:
		_cyber.advance(STEP)


func _finger(index: int, at: Vector2, down: bool) -> void:
	var e := InputEventScreenTouch.new()
	e.index = index
	e.position = at
	e.pressed = down
	root.push_input(e, true)


func _drag(index: int, at: Vector2) -> void:
	var e := InputEventScreenDrag.new()
	e.index = index
	e.position = at
	root.push_input(e, true)


func _check(ok: bool, what: String) -> void:
	if not ok:
		_failed += 1
		push_error("touch_test: failed – " + what)
