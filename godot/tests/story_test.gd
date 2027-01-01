extends SceneTree
## Repeats whole games played in the old version (scripts/godot/record-story.mjs) and compares the
## state and everything the screens would show after every step; then the texts and the saves.
##   godot --headless --path godot -s tests/story_test.gd

const PLAIN := ["flags", "stats", "claimedXpSources", "seenPassives", "attemptedRedChecks", "failedWhiteChecks"]

var story := Story.new()
var _checks := 0
var _errors := 0
var _where := ""


func _initialize() -> void:
	CyberRecords.path = "user://story_test.cfg"
	SaveSlots.path = "user://story_test_saves.json"
	var golden: Dictionary = StoryData.load_json("res://tests/story_games.json")
	var steps := 0
	for game: Dictionary in golden.games:
		steps += game.steps.size()
		_play(game)
	print("story: %d games, %d steps" % [golden.games.size(), steps])
	_texts(golden.english)
	_script()
	_saves()
	for path: String in [CyberRecords.path, SaveSlots.path]:
		DirAccess.remove_absolute(ProjectSettings.globalize_path(path))
	print("story: %d checks, %s" % [_checks, "OK" if _errors == 0 else "%d FAILED" % _errors])
	quit(1 if _errors else 0)


func ok(value: bool, what: String) -> void:
	_checks += 1
	if not value:
		_errors += 1
		if _errors <= 25:
			print("%s: %s" % [_where, what])


func same(got: Variant, want: Variant, what: String) -> void:
	var numbers := (got is int or got is float) and (want is int or want is float)
	ok((numbers or typeof(got) == typeof(want)) and got == want, "%s is %s, not %s" % [what, got, want])


func _play(game: Dictionary) -> void:
	for i: int in game.steps.size():
		var step: Array = game.steps[i]
		_where = "game %d, step %d %s" % [game.seed, i, str(step.slice(0, 2)).left(80)]
		if step[0] == "save":
			_check_save(step)
			continue
		var before := story.state
		if step[0] == "start":
			story.start(step[1])
			same(story.state.shell, "prologue", "the first screen")
			# The recorded games begin after the prologue
			story.change({"shell": "playing"})
			before = StoryRules.initial_state(true, step[1])
		else:
			if step[0] in ["spend", "charge", "milk"] and before.activeModal == null:
				story.change({"activeModal": "inventory"})
				before = story.state
			_do(step)
		if not _compare(before, story.state, step[-2]):
			return
		same(VoiceLines.text_hash(_view()), step[-1], "the view")


func _choice(id: String) -> Dictionary:
	for c: Dictionary in story.choices():
		if c.id == id:
			return c
	ok(false, "no choice " + id)
	return {}


func _do(step: Array) -> void:
	match step[0]:
		"advance": story.advance()
		"choose": story.choose(_choice(step[1]))
		"bypass": story.bypass(_choice(step[1]))
		"roll":
			var c := _choice(step[1])
			story.finish_roll(c, StoryRules.roll(c.skillCheck, story.state.stats, story.state.flags, story.state.act, step[2]))
		"interact": story.interact(step[1])
		"router": story.router_done(step[1])
		"router_shock": story.router_shock()
		"logs": story.logs_done()
		"close": story.close_modal()
		"buy": story.buy(step[1])
		"sell_ddr4": story.sell_ddr4()
		"trade_ddr4": story.trade_ddr4()
		"pubg": story.launch_pubg()
		"gpu_alert": story.inspect_gpu_alert()
		"spend": story.spend_point(step[1])
		"charge": story.charge_kartofel()
		"milk": story.drink_milk()
		"powerbank": story.use_kartofel_powerbank()
		"cyber_lost": story.cyber_lost(step[1], step[2])
		"cyber_retry": story.retry_cyber()
		"cyber_won": story.cyber_won(step[1])
		"stream":
			var duel := StreamDuel.new(story.state)
			for a: Array in step[1]:
				if duel.settled:
					ok(duel.next_caller(), "one caller more")
				duel.answer(duel.options()[a[0]], a[1])
			ok(duel.settled and not duel.next_caller(), "the stream is over")
			story.stream_done(duel.summary())
		_: ok(false, "unknown step")


## The recorded changes must be there, and nothing else may have changed.
func _compare(before: Dictionary, now: Dictionary, diff: Dictionary) -> bool:
	var errors := _errors
	for key: String in now:
		if key in ["playTimeSeconds", "muted", "facing", "toast", "lastXpEvent", "snapshot"]:
			continue
		var want: Variant = before[key]
		var got: Variant = now[key]
		if key in PLAIN:
			want = before[key].merged(diff.get(key, {}), true)
			for gone: String in diff.get(key + "-", []):
				want.erase(gone)
			for k: String in want:
				same(got.get(k), want[k], "%s.%s" % [key, k])
			same(got.size(), want.size(), key + " count")
			continue
		if key == "inventory":
			got = _items(got)
			want = _items(want)
		elif key == "journal":
			got = got.map(func(j: Dictionary) -> Array: return [j.id, j.title, j.body, j.act])
			want = want.map(func(j: Dictionary) -> Array: return [j.id, j.title, j.body, j.act])
		same(got, diff.get(key, want), key)
	if diff.has("toast"):
		same([now.toast.text, now.toast.tone] if now.toast else [], diff.toast, "toast")
	if diff.has("xpEvent"):
		var e: Dictionary = now.lastXpEvent
		same([e.amount, e.label, e.leveledUp, e.newLevel], diff.xpEvent, "XP event")
	if diff.has("snapshot"):
		var s: Dictionary = now.snapshot
		same([s.endingTitle, s.endingSummary, s.xpRankTitle, s.get("bossPhaseReached", 0), int(s.get("bossHpPercent", 0))], diff.snapshot, "snapshot")
	return errors == _errors


func _items(list: Array) -> Array:
	var stamp := RegEx.create_from_string("_\\d{12,}$")
	return list.map(func(i: Dictionary) -> Array: return [stamp.sub(i.id, ""), i.name, i.category, i.quantity])


func _view() -> String:
	var s := story.state
	var visible := []
	for o: Dictionary in StoryData.MAPS[s.mapId].interactables:
		if StoryData.is_visible(o, s.act, s.flags):
			visible.append(o.id)
	var parts := [StoryGoals.current(s.act, s.mapId, s.flags), str(StoryRules.hep_percent(s.act, s.flags)),
			str(roundi(StoryRules.move_speed(s.flags, s.stats, s.act) * 100)), String(Manner.of(s)), ",".join(visible)]
	if s.activeDialogueId != null:
		var p := Relationships.present(story.node(), s.flags, s.stats)
		var r: Dictionary = p.relationship
		parts.append_array([p.text, p.note, "%d%s%s" % [r.score, r.tier, r.label] if r else ""])
		for c: Dictionary in story.choices():
			parts.append_array([Relationships.choice_label(c, r), StoryRules.choice_lock(c, s)])
			if c.has("skillCheck"):
				var m := StoryRules.check_modifiers(c.skillCheck, s.stats, s.flags, s.act)
				parts.append_array([str(StoryRules.chance(s.stats[c.skillCheck.stat], m[0], c.skillCheck.difficulty)), ",".join(m[1])])
	return "|".join(parts)


## A save exported by the old game loads here and holds this very state.
func _check_save(step: Array) -> void:
	var read := SaveSlots.parse_import(step[1])
	if read.has("error"):
		ok(false, read.error)
		return
	var record: Dictionary = read.records[0]
	same(record.label, step[2], "label")
	same(record.meta.objectivePreview, step[3], "objective")
	for key: String in ["flags", "stats", "act", "mapId", "xp", "level", "activeDialogueId", "claimedXpSources", "failedWhiteChecks"]:
		same(record.state[key], story.state[key], "saved " + key)


func _texts(english: Dictionary) -> void:
	_where = "English"
	for pl: String in english:
		# The old game leaves these three in Polish
		if "Biały Test!" not in english[pl] and "obejrzyj powtórkę" not in english[pl] and not (pl.begins_with("Minority Control — Brakuje") and english[pl] != Translator.to_english(pl)):
			same(Translator.to_english(pl), english[pl], pl)


## Every line of the script: its translation, its recording and its subtitles.
func _script() -> void:
	_where = "script"
	Translator.missing.clear()
	var feminine := RegEx.create_from_string("(?i)\\b(zrobiłaś|byłaś|miałaś|powinnaś|mogłaś|wzięłaś|widziałaś|dałaś|chciałaś)\\b")
	var voiced := 0
	for id: String in StoryData.DIALOGUES:
		var n: Dictionary = StoryData.DIALOGUES[id]
		var texts := [n.text]
		for v: Dictionary in n.get("toneVariants", []):
			texts.append(v.text)
		for text: String in texts:
			var joined := " ".join(Subtitles.split(text))
			same(joined, " ".join(text.replace("\n", " ").split(" ", false)), id + " subtitles")
			Translator.to_english(text)
			if VoiceLines.find(id, text):
				voiced += 1
			ok(n.speaker == "melci" or not feminine.search(text), id + " speaks to Fagatka in the feminine")
		for c: Dictionary in n.get("choices", []):
			Translator.to_english(c.label)
			if c.has("nextNodeId"):
				ok(c.nextNodeId in StoryData.DIALOGUES, "%s → %s" % [id, c.nextNodeId])
	ok(Translator.missing.is_empty(), "no English for %s" % str(Translator.missing.keys()).left(300))
	ok(voiced >= 290, "%d recordings match" % voiced)


func _saves() -> void:
	_where = "saves"
	story.start()
	ok(SaveSlots.save("manual_2", story.state, "Próba"), "saved")
	ok(SaveSlots.save("autosave", story.state), "autosaved")
	SaveSlots.load_all()
	same(SaveSlots.slots.size(), 2, "slots")
	same(SaveSlots.slots.manual_2.label, "Próba", "label")
	same(SaveSlots.load_state("manual_2").flags, story.state.flags, "flags")
	same(SaveSlots.parse_import(SaveSlots.export_all()).records.size(), 2, "bundle")
	same(SaveSlots.parse_import("{}").has("error"), true, "a foreign file")
	SaveSlots.erase("manual_2")
	same(SaveSlots.load_state("manual_2"), {}, "erased")
