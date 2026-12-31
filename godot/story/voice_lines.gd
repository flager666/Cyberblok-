class_name VoiceLines
extends RefCounted
## Finds the recording of a line. A recording carries a hash of its text, so one that no longer
## matches the script stays silent.

static var _manifest: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/voice.json"))
static var _pause := RegEx.create_from_string("([.!?…:;])\\s*\\n{2,}")
static var _breaks := RegEx.create_from_string("\\n{2,}")
static var _marks := RegEx.create_from_string("[*`~]")
static var _spaces := RegEx.create_from_string("[ \\t]+")


## {file, cues} of the recording, or {}.
static func find(key: String, text: String) -> Dictionary:
	var entries: Variant = _manifest.get(key, [])
	var wanted := text_hash(text)
	for e: Dictionary in (entries if entries is Array else [entries]):
		if e.textHash == wanted:
			return {"file": "res://voice/" + e.file, "cues": e.get("cues", [])}
	return {}


static func spoken_text(text: String) -> String:
	var s := _pause.sub(text.replace("\r\n", "\n"), "$1 ", true)
	s = _breaks.sub(s, ". ", true).replace("\n", " ")
	return _spaces.sub(_marks.sub(s, "", true), " ", true).strip_edges()


## FNV-1a over UTF-16 code units.
static func text_hash(text: String) -> String:
	var h := 0x811c9dc5
	var units := spoken_text(text).to_utf16_buffer()
	for i in range(0, units.size(), 2):
		h = ((h ^ units.decode_u16(i)) * 0x01000193) & 0xffffffff
	return "%08x" % h
