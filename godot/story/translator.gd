class_name Translator
extends RefCounted
## English for the story's Polish texts. Besides whole texts it knows templates with {0}, {1}…, labels
## joined with " · " and known sentences glued together, because the rules build such texts.

## What only this version says
const HERE := {
	"obejrzyj powtórkę na Kamerze, przeczytaj wiadomości na Terminalu": "watch the replay on the Camera, read the messages on the Terminal",
	"Odblokowano {0} Biały Test!": "{0} White Check(s) unlocked!", "Język / Language": "Język / Language", "Ogranicz ruch i błyski": "Reduce motion and flashes", "Zakończ": "Quit", "Rdzeń Sieci": "Network Core",
	"Cyberprzestrzeń": "Cyberspace", "Dźwięk": "Sound", "Zapisy CyberBlok (*.json)": "CyberBlok saves (*.json)",
}

static var _dict: Dictionary = {}
static var _templates: Array[Dictionary] = []
static var _cache := {}
static var _slot := RegEx.create_from_string("\\{(\\d+)\\}")
static var _number := RegEx.create_from_string("^([+-]\\d+ )(.+)$")
static var _place := RegEx.create_from_string("^(.+) \\((.+)\\)$")
static var _word := RegEx.create_from_string("\\p{L}{2,}")
static var _special := RegEx.create_from_string("[.*+?^${}()|\\[\\]\\\\]")
## Polish texts nobody has translated yet, for the tests
static var missing := {}


## The text in the player's language. `args` fill {0}, {1}…; texts among them are translated too.
static func t(pl: String, args := []) -> String:
	var english := Lang.current() == "en"
	var out := to_english(pl) if english else pl
	for i in args.size():
		var arg: Variant = args[i]
		out = out.replace("{%d}" % i, to_english(arg) if english and arg is String else str(arg))
	return out


static func to_english(text: String) -> String:
	if not _dict:
		_load()
	if text in _cache:
		return _cache[text]
	var found: Variant = _lookup(text)
	if found == null and text.to_lower() != text.to_lower().replace("ą", "").replace("ć", "").replace("ę", "").replace("ł", "") \
			.replace("ń", "").replace("ó", "").replace("ś", "").replace("ź", "").replace("ż", ""):
		missing[text] = true
	var out: String = text if found == null else found
	if _cache.size() > 4000:
		_cache.clear()
	_cache[text] = out
	return out


static func _load() -> void:
	_dict = JSON.parse_string(FileAccess.get_file_as_string("res://data/story_en.json"))
	_dict.merge(HERE)
	for key: String in _dict:
		if not _slot.search(key):
			continue
		var slots: Array[String] = []
		var source := ""
		var weight := 0
		var at := 0
		for m in _slot.search_all(key):
			var part := key.substr(at, m.get_start() - at)
			source += _escape(part) + "([\\s\\S]*?)"
			weight += part.length()
			slots.append(m.get_string(1))
			at = m.get_end()
		weight += key.length() - at
		source += _escape(key.substr(at))
		_templates.append({"regex": RegEx.create_from_string("^%s$" % source), "slots": slots, "target": _dict[key], "weight": weight})
	# The template with more fixed text is the more exact one.
	_templates.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a.weight > b.weight)


static func _escape(s: String) -> String:
	return _special.sub(s, "\\$0", true)


static func _lookup(text: String) -> Variant:
	var core := text.strip_edges()
	if not _word.search(core):
		return text
	var at := text.find(core)
	var lead := text.left(at)
	var tail := text.substr(at + core.length())
	if core in _dict:
		return lead + _dict[core] + tail
	# Parts of a joined text are known with their dot, modifiers without their number
	if "· " + core in _dict:
		return lead + (_dict["· " + core] as String).trim_prefix("· ") + tail
	var number := _number.search(core)
	if number and number.get_string(2) in _dict:
		return lead + number.get_string(1) + _dict[number.get_string(2)] + tail
	var place := _place.search(core)
	if place and place.get_string(1) in _dict and place.get_string(2) in _dict:
		return "%s%s (%s)%s" % [lead, _dict[place.get_string(1)], _dict[place.get_string(2)], tail]
	for tpl in _templates:
		var m: RegExMatch = tpl.regex.search(core)
		if not m:
			continue
		var out: String = tpl.target
		for s in tpl.slots.size():
			out = out.replace("{%s}" % tpl.slots[s], to_english(m.get_string(s + 1)))
		return lead + out + tail
	if " · " in core:
		return lead + " · ".join(Array(core.split(" · ")).map(func(part: String) -> String: return to_english(part))) + tail
	var stop := core.find(". ")
	while stop >= 0:
		var head := core.left(stop + 1)
		if head in _dict:
			return "%s%s %s%s" % [lead, _dict[head], to_english(core.substr(stop + 2)), tail]
		stop = core.find(". ", stop + 1)
	return null
