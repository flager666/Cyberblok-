class_name TalkGestures
extends RefCounted
## Body language for every subtitle of a talk. Strongest first: gestures placed by hand in the
## script; the implant link (away from his desk Flager is a voice: her hand goes to the earpiece); the stage note;
## a greeting, a "yes", a curse; hands that go with the words, on about every second line. Whoever
## listens nods now and then. Nothing is random. Words are matched in Polish, whatever is on screen.

const REMOTE := ["flager"]
const NEUTRAL := ["fagatka", "system"]
## Seconds between two gestures of the same person
const RADIO_GAP := 1.2
const GAP := 4.0
## A listener moves at most this often and after so many lines
const LISTENER_GAP := 7.0
const LISTENER_LINES := 3
const STRONG := ["cry", "angry", "frustrated"]
const FILLERS := ["explain", "open_hands", "explain_left"]
const WORD_END := "(?=[\\s,.!?…:;—–-]|$)"
const OPENING := "^[„\"«(\\s]*"

static var _notes := [
	[_re("płacz|płacze|łz[aąy]|szloch"), "cry"],
	[_re("klaszcz|klaskan|bije brawo"), "clap"],
	[_re("kiwa głową|kiwnięci|potakuj|przytakuj|skin(?:ie|ął|ęła) głową"), "agree"],
	[_re("krzyżuje (?:ręce|ramiona)|zakłada ręce|skrzyżowan"), "fold_arms"],
	[_re("krzyk|krzycz|wrzeszcz|wrzask|wściek|uderza pięścią|warczy"), "angry"],
	# Neither a sigh of relief nor a crooked lamp post
	[_re("^(?!.*ulg[iaą]).*(?:westchn|wzdycha|(?:^|\\s)krzywi|zirytowan|irytacj|przewraca oczami)"), "frustrated"],
	[_re("wzrusza ramionami"), "shrug"],
	[_re("^wskazuje"), "point"],
	[_re("rozgląda|zerka|podejrzliwie|lustruje"), "look_around"],
	[_re("macha|wita się|pozdrawia|salutuje"), "greet"],
]
static var _implant := _re("implant|siatków|powiadomieni|aktualizacj")
static var _greeting := _re(OPENING + "(?:siema(?:nko|ka)?|cześć|hej|elo|witaj(?:cie)?|witam|dzień dobry|dobry wieczór|yo)" + WORD_END)
static var _agree := _re(OPENING + "(?:no dobra|tak|dobra|jasne|spoko|okej|ok|zgoda)(?=[,.!…])")
static var _swear := _re("kurw|pierdol|jeb|chuj")
static var _outcry := _re("[?!]!|!\\?")
## Words, the gesture that goes with them, and another so as not to repeat it
static var _talk := [
	[_word("nie wiem|kto wie|nieważne|trudno|wszystko jedno|jakoś|peszek|może|chyba|ładna próba|w sumie"), "shrug", "open_hands"],
	[_word("czekaj|zaraz|hmm+|pamiętam|pamiętasz|dziwne|ciekawe|zastanów"), "think", "question"],
	[_re(OPENING + "(?:o )?nie" + WORD_END + "|(?<![\\p{L}])(?:żadn\\p{L}*|nigdy|ani)(?![\\p{L}])"), "deny", "explain_left"],
	[_word("po pierwsze|po drugie|po trzecie|jeden:|dwa:|trzy:|dlatego|czyli|bo|żeby|algorytm|procent"), "explain", "explain_left"],
	[_re("\\?"), "question", "open_hands"],
	[_word("tam|patrz|zobacz|widzisz|widzicie|bierz|weź|łap|idź|spadaj|zmykaj|przyjdź|tę|tamtą"), "point", "explain"],
	[_word("wszyscy|wszystko|wszystkie|milion\\p{L}*|cał\\p{L}+|zero|koniec|nikt|ludzie|ludzi|świat"), "open_hands", "explain"],
]

var radio := false
## Flager sits right in front of her: no earpiece, and his hands talk too
var face_to_face := false
var _node := ""
## Who she talks to in the room, "" for nobody so far
var _present := ""
var _radio_at := -INF
var _moved_at := {}
var _last := {}
## Lines said since their hands last moved
var _quiet := {}
var _turn := 0
var _heard := 0
var _reacted_at := -INF


static func _re(pattern: String) -> RegEx:
	return RegEx.create_from_string("(*UTF)(*UCP)(?i)" + pattern)


static func _word(words: String) -> RegEx:
	return _re("(?<![\\p{L}])(?:%s)(?![\\p{L}])" % words)


static func _worded(line: String, last: String) -> String:
	for rule: Array in _talk:
		if rule[0].search(line):
			return rule[2] if rule[1] == last else rule[1]
	return ""


static func _talking(line: String, last: String, turn: int) -> String:
	var worded := _worded(line, last)
	if worded:
		return worded
	var at := turn % FILLERS.size()
	return FILLERS[(at + 1) % FILLERS.size()] if FILLERS[at] == last else FILLERS[at]


static func from_note(note: String) -> String:
	if note:
		for rule: Array in _notes:
			if rule[0].search(note):
				return rule[1]
	return ""


static func from_line(line: String) -> String:
	if _greeting.search(line):
		return "greet"
	if _agree.search(line):
		return "agree"
	return "angry" if "!" in line and _swear.search(line) else ""


## The line a gesture of the script belongs to, or -1.
static func cue_line(cue: Dictionary, lines: PackedStringArray) -> int:
	if not cue.get("onText"):
		return 0 if lines else -1
	for i: int in lines.size():
		if cue.onText.to_lower() in lines[i].to_lower():
			return i
	return -1


## A shout, tears, an outburst: worth a close-up.
static func is_strong(node: Dictionary, note: String, lines: PackedStringArray, index: int) -> bool:
	for cue: Dictionary in node.get("gestures", []):
		if cue.get("actor", node.speaker) == node.speaker and cue.gesture in STRONG and cue_line(cue, lines) == index:
			return true
	if node.speaker == "system":
		return false
	if index == 0 and from_note(note) in STRONG:
		return true
	return _outcry.search(lines[index]) != null or "!" in lines[index] and _swear.search(lines[index]) != null


## Spreads the Polish lines over as many subtitles as the shown language has.
static func spread(lines: PackedStringArray, count: int) -> PackedStringArray:
	if count == lines.size():
		return lines
	var out := PackedStringArray()
	out.resize(count)
	for i: int in lines.size():
		var at := floori(float(i * count) / lines.size())
		out[at] = out[at] + " " + lines[i] if out[at] else lines[i]
	return out


## What moves as line `index` starts: [[who, gesture]…].
func line_started(node: Dictionary, note: String, lines: PackedStringArray, index: int, now: float) -> Array:
	var speaker: String = node.speaker
	if node.id != _node:
		_node = node.id
		if _is_remote(speaker):
			radio = true
		elif speaker not in NEUTRAL:
			radio = false
			_present = speaker
	var out := []
	var busy := {}
	for cue: Dictionary in node.get("gestures", []):
		var who: String = cue.get("actor", speaker)
		if cue_line(cue, lines) == index and not busy.has(who):
			busy[who] = true
			out.append([who, cue.gesture])
			_note_move(who, cue.gesture, now)
	if node.get("autoGestures") == false:
		return out
	var line := lines[index]
	if radio and (_is_remote(speaker) or speaker == "fagatka") and not busy.has("fagatka") and now - _radio_at >= RADIO_GAP:
		out.append(["fagatka", "radio_talk" if speaker == "fagatka" else "radio_listen"])
		_radio_at = now
		busy.fagatka = true
	if speaker == "system":
		if index == 0 and (_implant.search(note) or _implant.search(line)) and not busy.has("fagatka"):
			_play(out, "fagatka", "implant_touch", now)
		return out
	if _is_remote(speaker):
		return out
	var quiet: int = _quiet.get(speaker, 1)
	_quiet[speaker] = quiet + 1
	if not busy.has(speaker):
		var cued := from_note(note) if index == 0 else ""
		if not cued:
			cued = from_line(line)
		if cued:
			_play(out, speaker, cued, now)
		elif quiet >= 1 and line:
			# Alone with her thoughts she has nobody to explain anything to
			var last: String = _last.get(speaker, "")
			var says := _worded(line, last) if speaker == "fagatka" and not _present else _talking(line, last, _turn)
			if says and _play(out, speaker, says, now):
				_turn += 1
	var listener := _present if speaker == "fagatka" else "fagatka"
	if listener and not busy.has(listener) and not (radio and listener == "fagatka"):
		_heard += 1
		if _heard >= LISTENER_LINES and now - _reacted_at >= LISTENER_GAP:
			if _play(out, listener, "fold_arms" if [speaker, "angry"] in out else "nod", now):
				_heard = 0
				_reacted_at = now
	return out


## An answer was picked: she says it.
func choice_made(now: float) -> Array:
	var out := []
	if radio:
		if now - _radio_at >= RADIO_GAP:
			_radio_at = now
			out.append(["fagatka", "radio_talk"])
	elif _present and _play(out, "fagatka", _talking("", _last.get("fagatka", ""), _turn), now):
		_turn += 1
	return out


func _is_remote(speaker: String) -> bool:
	return speaker in REMOTE and not face_to_face


func _note_move(who: String, gesture: String, now: float) -> void:
	_moved_at[who] = now
	_last[who] = gesture
	_quiet[who] = 0


func _play(out: Array, who: String, gesture: String, now: float) -> bool:
	if now - _moved_at.get(who, -INF) < GAP:
		return false
	out.append([who, gesture])
	# A nod is only the head: the hands stay free
	if gesture != "nod":
		_note_move(who, gesture, now)
	return true
