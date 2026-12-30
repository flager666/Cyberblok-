class_name Sounds
extends Node
## Plays the sounds of the fight. The files hold the old game's synthesis at full scale
## (scripts/godot/render-sounds.mjs); data/loudness.json says how loud each one was there.

const VOICES := 6
const LIFT := 2.4
## how much the pitch wanders from one shot to the next, so that a burst doesn't sound like a machine
const WANDER := 0.03
## events that share a file with another one
const SAME := {&"mech_stomp": &"stomp", &"land": &"stomp", &"burst": &"explosion", &"blast": &"big_explosion"}
## the least time between two of a kind, in seconds
const GAPS := {&"orb_break": 0.05, &"explosion": 0.03, &"vulcan": 0.04, &"arc": 0.06}

var _players := {}
var _last := {}


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	AudioServer.add_bus_effect(0, AudioEffectHardLimiter.new())
	var loudness: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/loudness.json"))
	for sound: String in loudness:
		var p := AudioStreamPlayer.new()
		p.stream = load("res://sounds/%s.wav" % sound)
		p.volume_linear = loudness[sound] * LIFT
		p.max_polyphony = VOICES
		add_child(p)
		_players[StringName(sound)] = p


func set_volume(v: float) -> void:
	AudioServer.set_bus_mute(0, v <= 0.001)
	AudioServer.set_bus_volume_linear(0, v * v)


func play(sound: StringName) -> void:
	sound = SAME.get(sound, sound)
	var p: AudioStreamPlayer = _players.get(sound)
	if not p:
		return
	var now := Time.get_ticks_msec() / 1000.0
	if now - _last.get(sound, -1.0) < GAPS.get(sound, 0.0):
		return
	_last[sound] = now
	p.pitch_scale = randf_range(1.0 - WANDER, 1.0 + WANDER)
	p.play()


## What the rules reported in this step.
func play_all(w: CyberWorld) -> void:
	for s in w.sounds:
		if s == &"cannon_charge":
			play(&"cannon_charge_3" if w.boss.phase == 3 else &"cannon_charge_2")
		else:
			play(s)
