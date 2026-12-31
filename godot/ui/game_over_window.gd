class_name GameOverWindow
extends GameWindow
## The end of a run: how it ended, what was reached and where to go from here.

signal retried(level: StringName)
signal epilogue_wanted
signal restarted
signal title_wanted

var retry_label := "Powtórz walkę z WITEK-OMEGA"
## The difficulty of the next flight
var level := &"normal"


func _init(s: Story) -> void:
	super(s)
	wide = 576
	whole = false


func fill() -> void:
	# (a retry takes it away a moment before this closes)
	if story.state.snapshot == null:
		return
	var s: Dictionary = story.state.snapshot
	var won: bool = s.outcome == "victory"
	sheet.set_meta(&"line", Kit.SKY if won else Color("ea580c"))
	head.add_child(Kit.label(Kit.t("PROTOKÓŁ ZAKOŃCZONY · AKT V" if won else "PRZECIĄŻENIE KORY PRZEDCZOŁOWEJ · AKT IV"), 12, Kit.SKY if won else Color("fb923c")))
	head.add_child(Kit.para(s.endingTitle, 34, Color.WHITE, Kit.display))
	body.add_child(Kit.para(s.endingSummary, 15, Color("cbd5e1")))
	var xp := StoryRules.xp_progress(s.get("xp", 0))
	var p := Kit.panel()
	var col := Kit.column(8)
	p.add_child(col)
	var line := Kit.row(10)
	line.add_child(Kit.label(Kit.t("RANGA EXP"), 11, Kit.DIM))
	line.add_child(Kit.line(s.get("xpRankTitle") if s.get("xpRankTitle") else StoryRules.xp_rank(s.get("xp", 0)).title, 18, Kit.SKY, Kit.display))
	line.add_child(Kit.mixed([[Kit.t("POZIOM") + " %d ·" % s.get("level", xp.level), Color("cbd5e1")], [Lang.number(s.get("xp", 0)) + " XP", Kit.AMBER]]))
	line.get_child(2).custom_minimum_size.x = 170
	col.add_child(line)
	var progress := Kit.row(10)
	progress.add_child(Kit.bar(xp.progressPercent / 100.0, Kit.SKY))
	progress.add_child(Kit.label("%d / %d %s %d" % [xp.xpInLevel, xp.xpForNextLevel, Kit.t("do POZ"), xp.level + 1], 10, Kit.DIM))
	col.add_child(progress)
	body.add_child(p)
	var tiles := grid(3, 12)
	for t: Array in [["KREDYTY", Lang.number(s.stats.kredyty) + " K", Kit.AMBER],
			["AUTONOMIA / SKRYPTY" if won else "SEKTOR / POZIOM", "%d / %d" % [s.stats.autonomia, s.stats.skrypty] if won else "%d / 3" % s.get("bossPhaseReached", 1), Kit.SKY],
			["CZAS SESJI", SaveSlots.play_time(s.playTimeSeconds), Kit.TEXT]]:
		var tile := Kit.panel(Color("101620"), Kit.EDGE, 11)
		tile.size_flags_horizontal = SIZE_EXPAND_FILL
		var two := Kit.column(2)
		two.add_child(Kit.line(t[0], 11, Kit.DIM))
		two.add_child(Kit.line(t[1], 22, t[2], Kit.display))
		tile.add_child(two)
		tiles.add_child(tile)
	body.add_child(tiles)
	if not won and story.state.mode == "cyberspace":
		body.add_child(_levels())
	var acts := HFlowContainer.new()
	acts.add_theme_constant_override(&"h_separation", 10)
	acts.add_theme_constant_override(&"v_separation", 8)
	if not won and story.state.mode == "cyberspace":
		_add(acts, "retry", Kit.main_button(retry_label, func() -> void: retried.emit(level), 20, Color("ea580c")), true)
	if won and s.flags.endingId in Story.GOOD_ENDINGS:
		_add(acts, "epilogue", Kit.main_button("Obejrzyj epilog ponownie", func() -> void: epilogue_wanted.emit(), 20, Kit.AMBER))
	_add(acts, "again", Kit.main_button("Zagraj ponownie", func() -> void: restarted.emit(), 20, Kit.SKY if won else Color("64748b")), won)
	_add(acts, "title", Kit.press("Ekran tytułowy", func() -> void: title_wanted.emit(), {"font": Kit.sans_medium, "size": 14, "high": 44, "fill": Color("0e131b")}))
	foot.add_child(acts)


func _levels() -> Control:
	var col := Kit.column(6)
	col.add_child(Kit.label(Kit.t("Poziom trudności"), 11, Kit.DIM))
	var line := grid(3, 8)
	for d in CyberWorld.DIFFICULTIES:
		var on := d == level
		var b := Kit.press(CyberRecords.DIFFICULTY_LABELS[d][0], tap(func() -> void:
			level = d
			redraw()), {"font": Kit.display, "size": 17, "high": 44, "line": Kit.SKY if on else Kit.LINE,
				"fill": Color("0b2336") if on else Color("101620"), "color": Color("e0f2fe") if on else Color("cbd5e1")})
		b.name = "level_" + d
		b.size_flags_horizontal = SIZE_EXPAND_FILL
		line.add_child(b)
	col.add_child(line)
	return col


func _add(to: Container, id: String, b: Button, first := false) -> void:
	b.name = id
	if first:
		b.set_meta(&"first", true)
	to.add_child(b)
