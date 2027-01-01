class_name ClipSequencer
extends RefCounted
## Plays movements by the time of a film: each starts at `start`, fades in over `fade_in` and takes
## weight from those before it; one that doesn't go round holds its last picture or, with
## `fade_out`, hands the weight back to what plays under it.

class Part:
	var action: ClipMixer.Action
	var start := 0.0
	var fade_in := 0.0
	var fade_out := 0.0

var parts: Array[Part] = []
var _mixer: ClipMixer


func _init(mixer: ClipMixer) -> void:
	_mixer = mixer


func add(clip: StringName, start: float, fade_in := 0.0, fade_out := 0.0, loops := false) -> ClipSequencer:
	var p := Part.new()
	p.action = _mixer.add(clip)
	p.action.runs = false
	p.action.loops = loops
	p.start = start
	p.fade_in = fade_in
	p.fade_out = fade_out
	parts.append(p)
	parts.sort_custom(func(a: Part, b: Part) -> bool: return a.start < b.start)
	return self


func update(t: float) -> void:
	var left := 1.0
	for i: int in range(parts.size() - 1, -1, -1):
		var p := parts[i]
		var long := p.action.clip.length
		var at := t - p.start
		var w := 0.0
		if at >= 0.0:
			w = smoothstep(0.0, 1.0, at / p.fade_in) if p.fade_in > 0.0 else 1.0
			if not p.action.loops and p.fade_out > 0.0:
				w *= 1.0 - smoothstep(0.0, 1.0, (at - (long - p.fade_out)) / p.fade_out)
		w = minf(w, left)
		left -= w
		p.action.weight = w
		p.action.time = fposmod(maxf(0.0, at), long) if p.action.loops else clampf(at, 0.0, long - 0.001)
	_mixer.update(0.0)
