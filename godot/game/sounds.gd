class_name Sounds
extends Node
## Plays the sounds of the game. The files hold the old game's synthesis at full scale
## (scripts/godot/render-sounds.mjs); data/loudness.json says how loud each one was there.

const VOICES := 6
const LIFT := 2.4
## how much the pitch wanders from one shot to the next, so that a burst doesn't sound like a machine
const WANDER := 0.03
## events that share a file with another one
const SAME := {&"mech_stomp": &"stomp", &"land": &"stomp", &"burst": &"explosion", &"blast": &"big_explosion",
		&"ui_click": &"click", &"radio_chirp": &"radio"}
## the least time between two of a kind, in seconds
const GAPS := {&"orb_break": 0.05, &"explosion": 0.03, &"vulcan": 0.04, &"arc": 0.06}

## Seconds until one sound behind a film gives way to the next
const CROSS := 0.7
const DUCKED := 0.4

## Somebody speaks over what plays behind
var ducks := false
var _behind := &""
var _players := {}
var _last := {}
var _loudness := {}


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	if AudioServer.get_bus_effect_count(0) == 0:
		AudioServer.add_bus_effect(0, AudioEffectHardLimiter.new())
	_loudness = JSON.parse_string(FileAccess.get_file_as_string("res://data/loudness.json"))
	for sound: String in _loudness:
		var p := AudioStreamPlayer.new()
		p.stream = load("res://sounds/%s.wav" % sound)
		p.volume_linear = _loudness[sound] * LIFT
		p.max_polyphony = VOICES
		add_child(p)
		_players[StringName(sound)] = p
		if sound.begins_with("loop_"):
			p.max_polyphony = 1
			p.volume_linear = 0
			p.stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
			p.stream.loop_end = roundi(p.stream.get_length() * p.stream.mix_rate)


## What goes on behind a film from now on, "" for nothing.
func set_behind(loop: StringName) -> void:
	if loop == _behind:
		return
	_behind = loop
	if loop:
		_players[loop].play()


func _process(delta: float) -> void:
	for sound: StringName in _players:
		var p: AudioStreamPlayer = _players[sound]
		if not p.playing or not sound.begins_with("loop_"):
			continue
		var full: float = _loudness[String(sound)] * LIFT
		var wanted := full * (DUCKED if ducks else 1.0) if sound == _behind else 0.0
		p.volume_linear = move_toward(p.volume_linear, wanted, full * delta / CROSS)
		if p.volume_linear <= 0 and sound != _behind:
			p.stop()


func set_volume(v: float) -> void:
	AudioServer.set_bus_mute(0, v <= 0.001)
	AudioServer.set_bus_volume_linear(0, v * v)


func knows(sound: StringName) -> bool:
	return _players.has(sound)


func play(sound: StringName, volume := 1.0) -> void:
	sound = SAME.get(sound, sound)
	var p: AudioStreamPlayer = _players.get(sound)
	if not p:
		return
	var now := Time.get_ticks_msec() / 1000.0
	if now - _last.get(sound, -1.0) < GAPS.get(sound, 0.0):
		return
	_last[sound] = now
	p.volume_linear = _loudness[String(sound)] * LIFT * volume
	p.pitch_scale = randf_range(1.0 - WANDER, 1.0 + WANDER)
	p.play()


## What the rules reported in this step.
func play_all(w: CyberWorld) -> void:
	for s in w.sounds:
		if s == &"cannon_charge":
			play(&"cannon_charge_3" if w.boss.phase == 3 else &"cannon_charge_2")
		else:
			play(s)
