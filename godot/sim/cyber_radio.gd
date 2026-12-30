class_name CyberRadio
extends RefCounted
## Radio during the flight: short captions from Flager at the terminal and WITEK in the network.
## One line at a time, at least GAP apart and never the same one twice in a run. How they speak
## follows the relationship built up in the story ("cold" or "warm").

const GAP := 12.0
## A kill chain this long gets a comment.
const COMBO := 15
## These wait for the channel instead of being dropped after a moment.
const PATIENT: Array[String] = ["stage2", "stage3", "guardian1_in", "guardian2_in", "boss_in"]
## Remarks never push a waiting line off the air.
const REMARKS: Array[String] = ["combo", "ship_lost"]

var tones := {"flager": "cold", "witek": "cold"}
var time := 0.0
## when the last line started
var last_at := -GAP
var used := {}
## the line on air ({id, event, speaker, text}, empty for none) and how long it stays
var current := {}
var left := 0.0

var _waiting := ""
var _until := 0.0
# what the world looked like last step, to notice what changed
var _stage := 0
var _hazard := 0
var _guardian := ""
var _lives := 1 << 30
var _combo := 0
var _boss := ""


func _init(flager := "cold", witek := "cold") -> void:
	tones.flager = flager
	tones.witek = witek


## How long a caption stays: long enough to read it between two dodges.
static func duration(text: String) -> float:
	return minf(6.0, 2.0 + text.length() * 0.055)


func _noticed(w: CyberWorld) -> String:
	var event := ""
	if w.player.lives < _lives and _lives != 1 << 30:
		event = "ship_lost"
	_lives = w.player.lives
	if w.combo >= COMBO and _combo < COMBO:
		event = "combo"
	_combo = w.combo
	if not w.boss.active:
		if w.stage != _stage:
			_stage = w.stage
			event = "stage%d" % w.stage
		if not w.hazards.is_empty() and _hazard != w.stage:
			_hazard = w.stage
			event = "hazard%d" % w.stage
		var g := w.guardian
		var phase := "%d:%s" % [g.stage, g.phase] if g else ""
		if phase != _guardian:
			_guardian = phase
			if g and g.phase == &"fight":
				event = "guardian%d_in" % g.stage
			elif g and g.phase == &"down":
				event = "guardian%d_down" % g.stage
		return event
	var form := "gone" if w.boss.destroyed else String(w.boss.form)
	if form == "mech":
		form += str(w.boss.phase)
	if form != _boss:
		_boss = form
		match form:
			"ship": event = "boss_in"
			"transforming": event = "transform"
			"mech3": event = "fury"
	return event


## Flager's tip on what can be shot down waits for a quiet moment with orange balls on screen.
func _orange_tip(w: CyberWorld) -> String:
	if w.stage != 1 or w.boss.active or _waiting != "" or used.has("s1o") or time - last_at < GAP:
		return ""
	if not (used.has("s1c") or used.has("s1w")):
		return ""
	for b in w.bullets:
		if not b.from_player and CyberWorld.can_shoot_down(b.kind):
			return "stage1"
	return ""


## Advances the radio; true when a new line (`current`) has just come on air.
func step(w: CyberWorld, dt: float) -> bool:
	time += dt
	if not current.is_empty():
		left -= dt
		if left <= 0:
			current = {}
	var event := _noticed(w)
	if event == "":
		event = _orange_tip(w)
	if event != "" and not (_waiting != "" and event in REMARKS):
		_waiting = event
		_until = time + (GAP if event in PATIENT else 4.0)
	if _waiting == "":
		return false
	if time > _until or w.frozen_climax or w.defeated:
		_waiting = ""
		return false
	if time - last_at < GAP:
		return false
	var wanted := _waiting
	_waiting = ""
	for line: Dictionary in CyberData.RADIO:
		if line.event != wanted or used.has(line.id) or line.get("tone", tones[line.speaker]) != tones[line.speaker]:
			continue
		used[line.id] = true
		last_at = time
		current = line
		left = duration(line.text)
		return true
	return false
