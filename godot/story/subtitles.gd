class_name Subtitles
extends RefCounted
## Cuts a line into short subtitles (a sentence or a phrase at a time) and times them: from the
## recording's cues, from its length, or at reading pace.

const MAX_CHARS := 110
const MERGE_SHORT_BELOW := 26
const MERGE_MAX := 72
const MIN_PART := 24
const OPENING := "„«\"(“"
const CLOSING := "”»\")’'"
const TERMINATORS := ".!?…"
const ABBREVIATIONS := ["np", "tzw", "tj", "dr", "ul", "nr", "wg", "św", "godz", "ok", "tzn", "prof", "inż", "mgr", "pt",
		"vs", "etc", "eg", "ie", "approx"]

static var _breaks := RegEx.create_from_string("(,|;|:|\\.\\.\\.|…) | (—|–|-) | // ")
static var _spaces := RegEx.create_from_string("[ \\t]+")
static var _sentence_end := RegEx.create_from_string("[.!?…][\"”»)]*$")
static var _phrase_end := RegEx.create_from_string("[,;:—–-]$")


static func split(text: String) -> PackedStringArray:
	var parts: Array[String] = []
	for paragraph: String in _spaces.sub(text.replace("\r\n", "\n"), " ", true).split("\n", false):
		if paragraph.strip_edges():
			for sentence in _sentences(paragraph.strip_edges()):
				parts.append_array(_shorten(sentence))
	var out := PackedStringArray()
	for part in parts:
		var last := out.size() - 1
		if last >= 0 and (out[last].length() < MERGE_SHORT_BELOW or part.length() < MERGE_SHORT_BELOW) \
				and out[last].length() + 1 + part.length() <= MERGE_MAX:
			out[last] += " " + part
		else:
			out.append(part)
	return out


static func _starts_sentence(ch: String) -> bool:
	return ch != "" and (ch in OPENING or ch in "—-[*" or ch.is_valid_int() or ch != ch.to_lower())


static func _is_letter(ch: String) -> bool:
	return ch.to_lower() != ch.to_upper()


static func _sentences(p: String) -> Array[String]:
	var out: Array[String] = []
	var start := 0
	var quotes := 0
	var i := 0
	while i < p.length():
		var ch := p[i]
		if ch in "„«“":
			quotes += 1
		elif ch in "”»" and quotes > 0:
			quotes -= 1
		if ch not in TERMINATORS:
			i += 1
			continue
		var j := i
		while j < p.length() and p[j] in TERMINATORS:
			j += 1
		# A closing quote right after the full stop still belongs to the sentence.
		while j < p.length() and p[j] in CLOSING:
			if p[j] in "”»" and quotes > 0:
				quotes -= 1
			j += 1
		var ends := j + 1 < p.length() and p[j] == " " and quotes == 0 and _starts_sentence(p[j + 1])
		if ends and ch == "." and j - i == 1:
			var w := i
			while w > 0 and _is_letter(p[w - 1]):
				w -= 1
			var word := p.substr(w, i - w)
			if word in ABBREVIATIONS or (word == "r" and i >= 3 and p[i - 3].is_valid_int()):
				ends = false
		if ends:
			out.append(p.substr(start, j - start).strip_edges())
			start = j + 1
		i = j
	if p.substr(start).strip_edges():
		out.append(p.substr(start).strip_edges())
	return out


## Cuts a sentence that is too long at the comma or dash nearest its middle, else at a space.
static func _shorten(sentence: String) -> Array[String]:
	var whole: Array[String] = [sentence]
	if sentence.length() <= MAX_CHARS:
		return whole
	var mid := sentence.length() / 2.0
	var cut := -1
	for m in _breaks.search_all(sentence):
		var before := m.get_string(2) != "" or m.get_string().begins_with(" //")
		var at := m.get_start() if before else m.get_end() - 1
		if at >= MIN_PART and sentence.length() - at >= MIN_PART and (cut < 0 or absf(at - mid) < absf(cut - mid)):
			cut = at
	if cut < 0:
		for k in sentence.length():
			if sentence[k] == " " and (cut < 0 or absf(k - mid) < absf(cut - mid)):
				cut = k
	if cut <= 0:
		return whole
	var left := sentence.left(cut).strip_edges()
	var right := sentence.substr(cut).strip_edges()
	if not left or not right:
		return whole
	return _shorten(left) + _shorten(right)


## When each subtitle ends, in seconds. `cues` come with the recording: [{start, end}].
static func timeline(lines: PackedStringArray, audio_length := 0.0, cues := []) -> PackedFloat64Array:
	var ends := PackedFloat64Array()
	if cues and cues.size() == lines.size():
		for c: Dictionary in cues:
			ends.append(c.end)
		return ends
	var t := 0.0
	if audio_length > 0.0:
		var sum := 0.0
		for line in lines:
			sum += _weight(line)
		for line in lines:
			t += _weight(line) / sum * audio_length
			ends.append(t)
		return ends
	for line in lines:
		t += reading_time(line)
		ends.append(t)
	return ends


static func reading_time(line: String) -> float:
	return clampf(1.1 + line.length() * 0.055, 1.6, 7.0)


## Characters plus the breath at the end.
static func _weight(line: String) -> float:
	return line.length() + (8.0 if _sentence_end.search(line) else 4.0 if _phrase_end.search(line) else 2.0)


static func index_at(ends: PackedFloat64Array, time: float) -> int:
	for i in ends.size():
		if time < ends[i]:
			return i
	return ends.size() - 1
