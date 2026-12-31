class_name Relationships
extends RefCounted
## How the characters feel about Fagatka, worked out from the story's flags, and the lines that
## depend on it.

const TIERS := ["hostile", "tense", "neutral", "warm", "trusted"]
const COLORS := {"hostile": "#f87171", "tense": "#fb923c", "neutral": "#94a3b8", "warm": "#38bdf8", "trusted": "#34d399"}
const LABELS := {
	"flager": ["WROGO", "NAPIĘCIE", "SZORSTKO", "RESPEKT", "ZAUFANIE"],
	"kondzio": ["CHŁÓD", "DYSTANS", "GŁADKO", "UKŁAD", "SOJUSZ"],
	"sasiad": ["NIEUFNOŚĆ", "DYSTANS", "NEUTRALNIE", "SWÓJ CHŁOP", "ZAUFANIE"],
	"rysiek": ["SPALONY", "OSTROŻNIE", "BIZNES", "FACHOWIEC", "SWÓJ Z BRANŻY"],
	"melci": ["LÓD", "DYSTANS", "BADAWCZO", "SYMPATIA", "BLISKO"],
	"witek": ["POGARDA", "GORYCZ", "OBSERWACJA", "UZNANIE", "RÓWNY"],
}
## The highest score that still counts as neutral and as warm
const LIMITS := {"flager": [1, 3], "kondzio": [0, 1], "sasiad": [0, 2], "rysiek": [0, 2], "melci": [0, 2], "witek": [0, 1]}


static func is_npc(speaker: String) -> bool:
	return speaker in LABELS


## {npc, score, tier, label, color}
static func of(npc: String, f: Dictionary, stats: Dictionary) -> Dictionary:
	var score := _score(npc, f, stats)
	var limits: Array = LIMITS[npc]
	var i := 0 if score <= -2 else 1 if score == -1 else 2 if score <= limits[0] else 3 if score <= limits[1] else 4
	var label: String = LABELS[npc][i]
	if npc == "sasiad" and i == 2 and f.neighborState == "meditating":
		label = "TRANS"
	return {"npc": npc, "score": score, "tier": TIERS[i], "label": label, "color": COLORS[TIERS[i]]}


static func _score(npc: String, f: Dictionary, stats: Dictionary) -> int:
	var julk := StoryRules.is_julkizacja(stats, f)
	var s := 0
	match npc:
		"flager":
			s = -int(f.talkedBackAct1) + int(f.negotiatedHigherBlik) + int(f.witek2025Defied) + int(f.flagerSecretKnown) \
					+ 3 * int(f.gpuOutcome == "gifted_flager") + 2 * int(f.sharedLastCig) + 2 * int(f.pionizedFlager) \
					+ int(stats.autonomia >= 4) - 2 * int(julk)
		"kondzio":
			s = -3 * int(f.kondzioExposed) - 2 * int(f.kondzioSniffed) - int(f.neighborState == "awakened") \
					+ int(f.negotiated7030) + int(f.paulinaRoute and not f.kondzioExposed)
		"sasiad":
			s = {"awakened": 1, "reprogrammed": 1, "fled": -3}.get(f.neighborState, 0) \
					+ {"hacked_free": 1, "smashed": -2}.get(f.vendingState, 0) \
					+ {"soldered_clean": 2, "patched_dns": 2, "hijacked_ads": -2, "taped_over": -1}.get(f.redPixelOutcome, 0)
		"rysiek":
			s = -4 * int(f.rysiekClosed) - 2 * int(f.gpuBluffFailed) + int(f.gpuDefectFound) + int(f.potatoTradedForDdr4) \
					+ int(f.gpuAcquired and not f.gpuBoughtBlind) + int(f.gpuServiced)
		"melci":
			s = {"slapped": -4, "dismissed": -2, "success": 3}.get(f.melciState, 0) - int(f.melciWarned) - int(julk) + int(f.biologicalReset)
		"witek":
			s = -2 + int(f.witek2025Defied) + int(f.droneInspected) + int(f.logsInspected) + int(f.fifiDriveFound)
	return s


## The text, the stage note and the relationship to show for a line: {text, note, relationship}.
static func present(node: Dictionary, f: Dictionary, stats: Dictionary) -> Dictionary:
	var out := {"text": node.text, "note": node.get("stageNote", ""),
			"relationship": of(node.speaker, f, stats) if is_npc(node.speaker) else {}}
	for v: Dictionary in node.get("toneVariants", []):
		if _fits(v, node.speaker, f, stats):
			out.text = v.text
			out.note = v.get("stageNote", out.note)
			break
	return out


static func _fits(v: Dictionary, speaker: String, f: Dictionary, stats: Dictionary) -> bool:
	if v.get("tiers"):
		var npc: String = v.get("npc", speaker)
		if not is_npc(npc) or of(npc, f, stats).tier not in v.tiers:
			return false
	for k: String in v.get("requireFlags", {}):
		if not StoryRules.matches(f.get(k), v.requireFlags[k]):
			return false
	if stats.autonomia < v.get("minAutonomia", 0):
		return false
	return not v.has("julkizacja") or StoryRules.is_julkizacja(stats, f) == v.julkizacja


static func choice_label(choice: Dictionary, relationship: Dictionary) -> String:
	return choice.get("toneLabels", {}).get(relationship.tier, choice.label) if relationship else choice.label
