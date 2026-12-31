class_name Cinematics
extends RefCounted
## Cutscenes played over ordinary lines of the story: which picture a scene shows at which moment.
## The scenes themselves are data (story.json → cinematics); see SceneDirector for who films them.
## An anchor is "player" (feet), "player_head", "player_neck", {interactable, y} or {point}.

## Effects that last as long as the scene; the others play once
const LASTING := ["alarm_sweep", "red_steady", "blackout", "purple_pulse"]
const TRANSITION_TIME := {"elevator": 2.8, "jack_in": 2.4, "jack_out": 2.4}
## A transition covers the screen for this long before the story moves on beneath it
const COVER_DELAY := 0.45
const FOV := 40.0
const BLEND_IN := 0.6

static var CUES: Dictionary = StoryData.raw.cinematics


class Frame:
	var anchor: Variant
	var offset: Vector3
	## Offsets are meant as she faces, not as the map lies
	var hers: bool
	var look: Variant
	var look_offset: Vector3
	var fov: float
	var roll: float


class Sample:
	var index: int
	var frame: Frame
	## The end of the picture before, and how much of it still shows
	var before: Frame
	var before_weight := 0.0


static func eased(kind: String, p: float) -> float:
	p = clampf(p, 0, 1)
	match kind:
		"linear":
			return p
		"out":
			return 1.0 - pow(1.0 - p, 3)
	return p * p * (3.0 - 2.0 * p)


static func v3(a: Variant) -> Vector3:
	return a if a is Vector3 else Vector3(a[0], a[1], a[2])


static func frame_at(shot: Dictionary, progress: float) -> Frame:
	var p := eased(shot.get("ease", ""), progress)
	var f := Frame.new()
	f.anchor = shot.anchor
	f.offset = v3(shot.from).lerp(v3(shot.get("to", shot.from)), p)
	f.hers = shot.get("frame", "player" if shot.anchor is String else "world") == "player"
	f.look = shot.look.anchor
	var from := v3(shot.look.get("offset", Vector3.ZERO))
	f.look_offset = from.lerp(v3(shot.look.get("offsetTo", from)), p)
	f.fov = shot.get("fov", FOV)
	f.roll = shot.get("roll", 0.0)
	return f


## The picture `t` seconds into a scene; after its end the last one stays.
static func sample(cue: Dictionary, t: float) -> Sample:
	var shots: Array = cue.shots
	t = maxf(0, t)
	var start := 0.0
	for i: int in shots.size():
		var shot: Dictionary = shots[i]
		var time: float = shot.duration
		if t >= start + time and i < shots.size() - 1:
			start += time
			continue
		var s := Sample.new()
		s.index = i
		s.frame = frame_at(shot, minf(1, (t - start) / time) if time > 0 else 1.0)
		var blend: float = shot.get("blend", 0.0)
		if i > 0 and t - start < blend:
			s.before = frame_at(shots[i - 1], 1)
			s.before_weight = 1.0 - eased("", (t - start) / blend)
		return s
	return null


## Effects that begin in (before, now].
static func fx_due(cue: Dictionary, before: float, now: float) -> Array:
	return cue.get("fx", []).filter(func(f: Dictionary) -> bool:
		var at: float = f.get("at", 0.0)
		return (at >= 0.0 if before < 0.0 else at > before) and at <= now)


## An offset as she faces (+Z ahead, +X to her left), in the world.
static func to_world(offset: Vector3, yaw: float) -> Vector3:
	return Vector3(offset.x * cos(yaw) + offset.z * sin(yaw), offset.y, offset.z * cos(yaw) - offset.x * sin(yaw))
