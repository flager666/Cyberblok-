class_name CyberData
extends RefCounted
## Numbers and texts of the shooter, exported from the old game (scripts/godot/export-data.ts).
## Read them from here; to change the balance edit data/cyber.json.

static var raw: Dictionary = load_json("res://data/cyber.json")

static var STAGE_NAMES: Array = _by_number(raw.stage_names)
static var STAGE_DURATIONS: Array = _by_number(raw.stage_durations)
## hp, fire (lower = shoots more often) and bullet speed per stage
static var STAGE_DIFFICULTY: Array = _by_number(raw.stage_difficulty)
## the same per difficulty, plus shield segments and score
static var DIFFICULTY: Dictionary = raw.difficulty
static var WAVES: Array = _by_number(raw.waves)
static var MECH_MOVES: Array = _by_number(raw.mech_moves)
static var GUARDIAN_NAMES: Array = _by_number(raw.guardian_names)
static var GUARDIAN_STATS: Dictionary = raw.guardian_stats
static var GUARDIAN_HP_BY_LEVEL: Array = raw.guardian_hp_by_level
static var HAZARDS: Array = _by_number(raw.hazards)
static var RADIO: Array = raw.radio
## what only a wider field adds, by hand (data/cyber.json is exported from the old game)
static var _wide: Dictionary = load_json("res://data/cyber_wide.json")
static var EXTRA_SHIPS: Dictionary = _wide.extra_ships
static var _mech: Array = _by_number(raw.mech_tuning)


## The mech's tuning in phase 2 or 3.
static func mech(phase: int) -> Dictionary:
	return _mech[3 if phase == 3 else 2]


## Scrap that joins the stage's hazards at `time` on a wider field; its x is already in that field.
static func wide_debris(stage: int, time: float) -> Array:
	return _wide.debris.get(str(stage), {}).get(str(time).trim_suffix(".0"), [])


static func load_json(path: String) -> Dictionary:
	return JSON.parse_string(FileAccess.get_file_as_string(path))


## {"1": a, "2": b} → [null, a, b], so stages and phases index it directly.
static func _by_number(d: Dictionary) -> Array:
	var out := [null, null, null, null]
	for k: String in d:
		out[k.to_int()] = d[k]
	return out
