class_name SaveSlots
extends RefCounted
## Saved games: an autosave, a quick save and four slots. The files are the old game's JSON, so a save
## exported there can be imported here and the other way round.

const MANUAL := ["manual_1", "manual_2", "manual_3", "manual_4"]
const ALL := ["autosave", "quicksave"] + MANUAL
const TITLES := {"autosave": "Auto-zapis", "quicksave": "Szybki zapis", "manual_1": "Slot 1", "manual_2": "Slot 2",
		"manual_3": "Slot 3", "manual_4": "Slot 4"}
const ACTS := ["", "Akt I", "Akt II", "Akt III", "Akt IV", "Akt V"]
const VERSION := 2

static var path := "user://saves.json"
## slot id → {slotId, kind, label, savedAt, meta, state}
static var slots: Dictionary = {}


static func load_all() -> void:
	slots = {}
	var data: Variant = _parse(FileAccess.get_file_as_string(path)) if FileAccess.file_exists(path) else null
	if data is Dictionary and data.get("slots") is Dictionary:
		for id: String in ALL:
			var record := _hydrate(id, data.slots.get(id))
			if record:
				slots[id] = record


## Writes next to the old file first, so a crash in the middle never costs the saves.
static func _write() -> bool:
	var file := FileAccess.open(path + ".tmp", FileAccess.WRITE)
	if not file:
		return false
	file.store_string(JSON.stringify({"version": VERSION, "slots": slots}))
	file.close()
	return DirAccess.rename_absolute(path + ".tmp", path) == OK


static func save(id: String, state: Dictionary, label := "") -> bool:
	var before := slots.duplicate()
	slots[id] = _record(id, state, label, _now())
	if _write():
		return true
	slots = before
	return false


## The saved state, or {} when the slot is empty.
static func load_state(id: String) -> Dictionary:
	return _clean(StoryRules.migrate(slots[id].state)) if id in slots else {}


static func rename(id: String, label: String) -> bool:
	if id not in slots:
		return false
	slots[id] = StoryRules.with(slots[id], {"label": _label(label, slots[id].state)})
	return _write()


static func erase(id: String) -> bool:
	slots.erase(id)
	return _write()


static func latest() -> String:
	var best := ""
	for id: String in slots:
		if not best or _time(slots[id].savedAt) > _time(slots[best].savedAt):
			best = id
	return best


static func free_slot() -> String:
	for id: String in MANUAL:
		if id not in slots:
			return id
	return MANUAL[0]


static func default_label(state: Dictionary) -> String:
	return "%s · %s" % [ACTS[state.act], _meta(state).locationTitle]


# ── Files to keep or to move to another device ───────────────────────────────────────────────────

static func export_slot(id: String) -> String:
	return _export({"exportType": "single", "slot": slots[id]})


static func export_all() -> String:
	return _export({"exportType": "bundle", "slots": ALL.filter(func(id: String) -> bool: return id in slots) \
			.map(func(id: String) -> Dictionary: return slots[id])})


static func _export(what: Dictionary) -> String:
	var head := {"app": "cyberblok4", "schemaVersion": VERSION, "exportedAt": _now()}
	return JSON.stringify(head.merged(what), "  ", false)


## Reads an exported file: {records} or {error}.
static func parse_import(text: String) -> Dictionary:
	if not text.strip_edges():
		return {"error": "Plik zapisu jest pusty."}
	var data: Variant = _parse(text)
	if data == null:
		return {"error": "Nieprawidłowy format JSON — plik jest uszkodzony."}
	if not data is Dictionary:
		return {"error": "Plik JSON nie zawiera poprawnego obiektu zapisu."}
	if data.get("app") == "cyberblok4" and data.get("exportType") == "single" and data.get("slot") is Dictionary:
		var id: Variant = data.slot.get("slotId")
		var record := _hydrate(id if id in ALL else "manual_1", data.slot)
		return {"records": [record]} if record else {"error": "Dane stanu gry wewnątrz pliku są uszkodzone lub niekompletne."}
	if data.get("app") == "cyberblok4" and data.get("exportType") == "bundle" and data.get("slots") is Array:
		var found := {}
		for item: Variant in data.slots:
			if item is Dictionary and item.get("slotId") in ALL and item.slotId not in found:
				var record := _hydrate(item.slotId, item)
				if record:
					found[item.slotId] = record
		return {"records": found.values()} if found else {"error": "Paczka JSON nie zawiera żadnych poprawnych slotów zapisu."}
	var state := _clean(StoryRules.migrate(data))
	if state:
		return {"records": [_record("manual_1", state, "", _now())]}
	return {"error": "Ten plik nie jest poprawnym zapisem gry CyberBlok 4."}


static func import_record(record: Dictionary, id: String = record.slotId) -> bool:
	slots[id] = _record(id, record.state, record.label, record.savedAt)
	return _write()


# ── Records ──────────────────────────────────────────────────────────────────────────────────────

static func _hydrate(id: String, raw: Variant) -> Dictionary:
	if not raw is Dictionary:
		return {}
	var state := _clean(StoryRules.migrate(raw.get("state")))
	if not state:
		return {}
	var at: Variant = raw.get("savedAt")
	var label: Variant = raw.get("label")
	return _record(id, state, label if label is String else "", at if at is String and _time(at) > 0 else _now())


static func _record(id: String, state: Dictionary, label: String, at: String) -> Dictionary:
	var clean := _clean(state)
	return {"slotId": id, "kind": "manual" if id in MANUAL else id, "label": _label(label, clean), "savedAt": at,
			"meta": _meta(clean), "state": clean}


## Only what the story needs: no open window, no toast.
static func _clean(state: Dictionary) -> Dictionary:
	if not state:
		return {}
	var next := StoryRules.with(state.duplicate(true), {"shell": "playing", "activeModal": null, "toast": null, "lastXpEvent": null, "snapshot": null})
	if next.activeDialogueId != null and next.activeDialogueId not in StoryData.DIALOGUES:
		next.activeDialogueId = null
	return next


static func _label(label: String, state: Dictionary) -> String:
	var one := " ".join(label.replace("\n", " ").replace("\t", " ").split(" ", false))
	return one.left(64) if one else default_label(state)


static func _meta(state: Dictionary) -> Dictionary:
	var cyber: bool = state.mode == "cyberspace"
	return {
		"act": state.act, "mapId": state.mapId, "mode": state.mode,
		"locationTitle": "Cyberprzestrzeń · Rdzeń Sieci" if cyber else StoryData.MAPS.get(state.mapId, StoryData.MAPS.capsule).title,
		"level": state.level, "xp": state.xp, "xpRankTitle": StoryRules.xp_rank(state.xp, state.level).title,
		"kredyty": state.stats.kredyty, "playTimeSeconds": maxi(0, int(state.playTimeSeconds)),
		"objectivePreview": "Walka w Cyberprzestrzeni z WITEK-OMEGA" if cyber else StoryGoals.current(state.act, state.mapId, state.flags),
	}


static func _parse(text: String) -> Variant:
	var json := JSON.new()
	return StoryData.whole(json.data) if json.parse(text) == OK else null


static func _now() -> String:
	return Time.get_datetime_string_from_system(true) + "Z"


static func _time(iso: String) -> int:
	return Time.get_unix_time_from_datetime_string(iso.trim_suffix("Z").get_slice(".", 0)) if iso.length() >= 19 else 0


static func play_time(seconds: int) -> String:
	if seconds >= 3600:
		return "%dh %02dm" % [seconds / 3600, seconds % 3600 / 60]
	return "%d:%02d" % [seconds / 60, seconds % 60]


## The time of a save on this device's clock: 03.05.2031, 14:20
static func when(iso: String) -> String:
	var d := Time.get_datetime_dict_from_unix_time(_time(iso) + int(Time.get_time_zone_from_system().bias) * 60)
	return "%02d.%02d.%d, %02d:%02d" % [d.day, d.month, d.year, d.hour, d.minute]
