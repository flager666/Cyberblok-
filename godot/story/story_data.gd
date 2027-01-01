class_name StoryData
extends RefCounted
## The story's texts and numbers, exported from the old game (scripts/godot/export-story.ts).
## Whole numbers come back as int, so they print without ".0".

static var DIALOGUES: Dictionary = load_json("res://data/dialogues.json")
static var MAPS: Dictionary = load_json("res://data/maps.json")
static var raw: Dictionary = load_json("res://data/story.json")

static var SHOP: Array = raw.shop
static var ARCHETYPES: Array = raw.archetypes
static var CORE_STATS: Array = raw.core_stats
static var STREAM_CALLERS: Array = raw.stream_callers
static var SPEAKERS: Dictionary = raw.speakers
static var CINEMATICS: Dictionary = raw.cinematics
static var EPILOGUE: Array = raw.epilogue
static var TRANSITIONS: Dictionary = raw.transitions
static var _stat_meta: Dictionary = _by_key(raw.core_stats)


static func stat(key: String) -> Dictionary:
	return _stat_meta[key]


static func load_json(path: String) -> Dictionary:
	return whole(JSON.parse_string(FileAccess.get_file_as_string(path)))


## The same data with 3.0 turned into 3, all the way down.
static func whole(v: Variant) -> Variant:
	if v is float:
		return int(v) if v == floorf(v) and absf(v) < 1e15 else v
	if v is Array:
		for i: int in v.size():
			v[i] = whole(v[i])
	elif v is Dictionary:
		for k: Variant in v:
			v[k] = whole(v[k])
	return v


## An object on a map: {id, label, kind, tileX, ...}, or {} when the map has no such object.
static func interactable(map_id: String, id: String) -> Dictionary:
	for obj: Dictionary in MAPS[map_id].interactables:
		if obj.id == id:
			return obj
	return {}


static func is_visible(obj: Dictionary, act: int, flags: Dictionary) -> bool:
	if obj.has("minAct") and act < obj.minAct:
		return false
	if obj.has("maxAct") and act > obj.maxAct:
		return false
	if obj.has("hideIfFlag") and flags.get(obj.hideIfFlag):
		return false
	if obj.has("showIfFlag") and not flags.get(obj.showIfFlag):
		return false
	return true


static func is_walkable(map_id: String, tx: int, ty: int, act: int, flags: Dictionary) -> bool:
	var map: Dictionary = MAPS[map_id]
	if tx < 0 or ty < 0 or tx >= map.cols or ty >= map.rows or map.grid[ty][tx] == 1:
		return false
	for obj: Dictionary in map.interactables:
		if not obj.solid or not is_visible(obj, act, flags):
			continue
		if tx >= obj.tileX and tx < obj.tileX + obj.get("width", 1) \
				and ty >= obj.tileY and ty < obj.tileY + obj.get("height", 1):
			return false
	return true


static func _by_key(list: Array) -> Dictionary:
	var out := {}
	for m: Dictionary in list:
		out[m.key] = m
	return out
