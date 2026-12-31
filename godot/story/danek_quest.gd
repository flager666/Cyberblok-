class_name DanekQuest
extends RefCounted
## Side quest „Minority Control”: three cycles (Acts I, II, III) of gathering, a vision and its target.

static var CYCLES: Array = StoryData.raw.danek_cycles


static func cycle_of(stage: String) -> Dictionary:
	for c: Dictionary in CYCLES:
		if stage in [c.gather, c.vision, c.target]:
			return c
	return {}


static func has_all(flags: Dictionary) -> bool:
	return flags.danekIng1 and flags.danekIng2 and flags.danekIng3


static func is_active(flags: Dictionary) -> bool:
	return flags.danekStage.get_slice("_", 1) in ["gather", "vision", "target"]


## The dialogue that opens when the player talks to Danek in his den.
static func dialogue(flags: Dictionary, act: int) -> String:
	var stage: String = flags.danekStage
	match stage:
		"unmet":
			return "danek_intro_1"
		"c1_rest":
			return "danek_c2_intro_1" if act >= 2 else "danek_rest_sleep"
		"c2_rest":
			return "danek_c3_intro_1" if act >= 3 else "danek_rest_sleep"
		"complete":
			return "danek_complete_idle"
	var cycle := stage.get_slice("_", 0)
	match stage.get_slice("_", 1):
		"gather":
			return "danek_%s_%s" % [cycle, "brew_1" if has_all(flags) else "waiting"]
		"vision":
			return "danek_%s_vision_reminder" % cycle
		"target":
			return "danek_%s_reward_1" % cycle
	return "danek_complete_idle"


## Ingredients still to find; some move elsewhere from a later act on.
static func _missing(cycle: Dictionary, flags: Dictionary, act: int) -> Array:
	return cycle.ingredients.filter(func(i: Dictionary) -> bool: return not flags[i.flag]).map(
			func(i: Dictionary) -> Dictionary:
				return i.merged(i.fallback, true) if i.has("fallback") and act >= i.fallback.fromAct else i)


## What the quest asks for on this map, or "".
static func objective(map_id: String, flags: Dictionary, act: int) -> String:
	var stage: String = flags.danekStage
	if stage == "c1_gather" and not flags.danekIng1 and not flags.minerDiscovered and map_id == "basement":
		return "Minority Control — Idź od Skrzynki Rozdzielczej za grubym kablem Danka (ukryta koparka)"
	var cycle := cycle_of(stage)
	if map_id == "danek_den":
		if stage == "unmet":
			return "Dziupla Danka — Pogadaj z Jasnowidzem na materacu"
		if cycle and stage == cycle.gather:
			if has_all(flags):
				return "Minority Control — Oddaj Dankowi wszystkie trzy składniki"
			return "Minority Control — Brakuje: " + " · ".join(_missing(cycle, flags, act).map(
					func(i: Dictionary) -> String: return "%s (%s)" % [i.label, i.where]))
		if cycle and stage == cycle.vision:
			return "Minority Control — Zlikwiduj cel z wizji: %s (%s)" % [cycle.targetLabel, cycle.targetWhere]
		if cycle:
			return "Minority Control — Powiedz Dankowi, że cel zlikwidowany"
		if (stage == "c1_rest" and act >= 2) or (stage == "c2_rest" and act >= 3):
			return "Minority Control — Danek znowu coś widzi. Pogadaj z nim"
		return "Dziupla Danka — Wróć drzwiami do Piwnicy"
	if not cycle:
		return ""
	if stage == cycle.gather:
		if has_all(flags):
			return "Minority Control — Masz komplet. Wejdź do dziupli Danka (drzwi w dolnej ścianie Piwnicy)" if map_id == "basement" else ""
		var here := _missing(cycle, flags, act).filter(func(i: Dictionary) -> bool: return i.mapId == map_id)
		if not here:
			return ""
		return "Minority Control — Składnik dla Danka tutaj: " + " · ".join(here.map(func(i: Dictionary) -> String: return i.label))
	if stage == cycle.vision and map_id == cycle.targetMapId:
		return "Minority Control — Efekt Motyla: zlikwiduj %s" % cycle.targetLabel
	if stage == cycle.target and map_id == "basement":
		return "Minority Control — Cel zlikwidowany. Wróć do dziupli Danka"
	return ""
