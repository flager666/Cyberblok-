class_name Story
extends RefCounted
## The running story: holds the state and does what the player asks for (talk, choose, use, buy).
## The screens only call these functions and draw `state`; every change sends `changed`.

signal changed
## A sound to play, by name (sounds/<name>.wav)
signal sound(name: StringName)
## slap_glitch, shock_glitch or fade_reset
signal visual_fx(id: String)

const GOOD_ENDINGS := ["cisza_radiowa", "salata"]
const GRADE_XP := 25
const GRADE_SOURCE := "milestone:cyber_grade"

var state: Dictionary = StoryRules.initial_state()


## Takes over a state (a new game, a loaded save) and tells everyone.
func set_state(next: Dictionary) -> void:
	var before := state
	state = next
	if state.level > before.level and before.shell == "playing" and state.xp >= before.xp:
		sound.emit(&"level_up")
	if state.activeDialogueId != before.activeDialogueId:
		match state.activeDialogueId:
			"street_melci_slap_1":
				_fx("slap_glitch")
			"act2_pubg_freeze":
				sound.emit(&"glitch")
	_hear_passives()
	changed.emit()


func change(values: Dictionary) -> void:
	set_state(StoryRules.with(state, values))


func say(text: String, tone := "info") -> void:
	change({"toast": StoryRules.toast(text, tone)})


func start(build := {}) -> void:
	set_state(StoryRules.with(StoryRules.initial_state(true, build), {"shell": "prologue"}))


func node() -> Dictionary:
	return StoryData.DIALOGUES[state.activeDialogueId] if state.activeDialogueId != null else {}


func choices() -> Array:
	return node().get("choices", []).filter(func(c: Dictionary) -> bool: return StoryRules.is_choice_visible(c, state.flags))


func _open(dialogue: String) -> void:
	change({"activeDialogueId": dialogue})


func _go(map_id: String, x: float, y: float) -> void:
	change({"mapId": map_id, "playerX": x, "playerY": y})


func _fx(id: String) -> void:
	sound.emit({"slap_glitch": &"slap", "shock_glitch": &"shock", "fade_reset": &"bio_reset"}[id])
	visual_fx.emit(id)


func _effect_signals(effect: Dictionary) -> void:
	if effect.has("visualFx"):
		_fx(effect.visualFx)
	if effect.get("consumeCyberMilk"):
		sound.emit(&"bio_reset")
		sound.emit(&"radio_chirp")


## The traits that speak up on their own: their XP and flags count once.
func _hear_passives() -> void:
	if state.shell != "playing" or state.activeDialogueId == null:
		return
	var heard := StoryRules.passives(node(), state.stats).filter(
			func(p: Dictionary) -> bool: return not state.seenPassives.get(p.id))
	if not heard:
		return
	var seen := {}
	var flags := {}
	var xp := 0
	var labels: Array[String] = []
	for p: Dictionary in heard:
		seen[p.id] = true
		if p.has("unlockFlag"):
			flags[p.unlockFlag] = true
		if p.get("xpReward"):
			xp += p.xpReward
			labels.append(StoryData.stat(p.stat).label)
	var next := StoryRules.with(StoryRules.with_flags(state, flags), {"seenPassives": StoryRules.with(state.seenPassives, seen)})
	var label := "Pasyw: %s" % labels[0] if labels.size() == 1 else "Głosy pasywne (%d)" % labels.size()
	set_state(StoryRules.grant_xp(next, xp, "", label))


# ── Dialogue ─────────────────────────────────────────────────────────────────────────────────────

## The transition that covers the screen before `advance()`, or "".
func pending_transition() -> String:
	return StoryData.TRANSITIONS.get(state.activeDialogueId, "") if state.activeDialogueId != null else ""


func advance() -> void:
	var n := node()
	if not n:
		return
	var effect: Dictionary = n.get("effects", {})
	_effect_signals(effect)
	var flags: Dictionary = state.flags
	var next := StoryRules.apply_effect(state, effect, "node:" + n.id,
			"Zdobyto: %s" % effect.addItem.name if effect.has("addItem") else "Postęp fabularny")
	if n.id == "act1_flager_blik":
		var blik := (40 if flags.talkedBackAct1 else 50) + (30 if flags.negotiatedHigherBlik else 0)
		sound.emit(&"blik")
		next = StoryRules.with(next, {
			"stats": StoryRules.with(next.stats, {"kredyty": next.stats.kredyty + blik}),
			"toast": StoryRules.toast("+%d Kredytów · Bliczek „szlugi i obladzanie”%s" % [blik,
					" (+30 K stawka wynegocjowana!)" if flags.negotiatedHigherBlik else ""], "credit"),
		})
	if effect.has("triggerVictory"):
		_finish(next, effect.triggerVictory)
		return
	next.activeDialogueId = n.get("nextNodeId")
	# „Echa z 2020” starts by itself if Kondzio's talk ended without a pause for it.
	if n.id in ["act2_complete", "act2_complete_7030"] and not flags.fifiQuestStarted:
		sound.emit(&"radio_chirp")
		next.activeDialogueId = "fifi_impulse_1"
	set_state(next)


func _finish(next: Dictionary, ending: String) -> void:
	sound.emit(&"victory")
	next.activeDialogueId = null
	if ending in GOOD_ENDINGS:
		CyberRecords.write("story", "epilogue_unlocked", true)
		next.shell = "epilogue"
	set_state(next)


## A choice without a check. One with a check goes through StoryRules.roll() and `finish_roll()`.
func choose(choice: Dictionary) -> void:
	var effect: Dictionary = choice.get("effects", {})
	_effect_signals(effect)
	sound.emit(&"ui_click")
	var next := StoryRules.apply_effect(state, effect, "choice:%s:%s" % [state.activeDialogueId, choice.id], "Wybór dialogowy")
	if state.flags.kartofelCharged and choice.id in ["fifi_kartofel_bio", "gpu_kartofel_spoof"]:
		sound.emit(&"radio_chirp")
		next = StoryRules.discharge_kartofel(next,
				"Kartofel-Bank zasilił Skrytkę 404 poza siecią! (0% baterii · Zdobyto: Dysk SSD Fifiego)" if choice.id == "fifi_kartofel_bio"
				else "Kartofel-Bank wysłał lewego bliczka (0 K)! (0% baterii · Rysiek zwinął kram)")
	if effect.has("triggerVictory"):
		_finish(next if next != state else next.duplicate(), effect.triggerVictory)
		return
	set_state(StoryRules.with(next, {"activeDialogueId": choice.get("nextNodeId")}))


## Takes the result of the roll the player has just watched.
func finish_roll(choice: Dictionary, result: Dictionary) -> void:
	var sc: Dictionary = choice.skillCheck
	var effect: Dictionary = sc.get("successEffects" if result.success else "failureEffects", {})
	if effect.has("visualFx"):
		_fx(effect.visualFx)
	var failed: Dictionary = state.failedWhiteChecks.duplicate()
	var next := state
	if sc.kind == "red":
		next = StoryRules.with(state, {"attemptedRedChecks": StoryRules.with(state.attemptedRedChecks, {sc.id: true})})
	elif result.success:
		failed.erase(sc.id)
	else:
		# With the modifiers, so that a new item or modifier opens the check again too.
		failed[sc.id] = result.statValue + result.modifierTotal
	var stat_label: String = StoryData.stat(sc.stat).label
	next = _settle_check(StoryRules.with(next, {"failedWhiteChecks": failed}), effect,
			effect.get("xp", 0) + sc.get("xpOnSuccess" if result.success else "xpOnFailure", 0),
			("check_win:" if result.success else "check_fail:") + sc.id,
			"Test %s (%s)" % [stat_label, "Sukces" if result.success else "Próba"])
	set_state(StoryRules.with(next, {"activeDialogueId": sc.successNodeId if result.success else sc.failureNodeId}))


func _settle_check(next: Dictionary, effect: Dictionary, xp: int, source: String, label: String) -> Dictionary:
	var rest := effect.duplicate()
	rest.erase("xp")
	return StoryRules.grant_xp(StoryRules.apply_effect(next, rest), xp, source, label)


## The Kartofel-Bank wins a SKRYPTY or LUTOWNICA check without a roll.
func bypass(choice: Dictionary) -> void:
	if not state.flags.kartofelCharged:
		return
	var sc: Dictionary = choice.skillCheck
	var effect: Dictionary = sc.get("successEffects", {}).duplicate()
	if effect.has("visualFx"):
		_fx(effect.visualFx)
	sound.emit(&"check_success")
	sound.emit(&"radio_chirp")
	var next := StoryRules.discharge_kartofel(state)
	if sc.kind == "red":
		next.attemptedRedChecks = StoryRules.with(next.attemptedRedChecks, {sc.id: true})
	else:
		next.failedWhiteChecks = next.failedWhiteChecks.duplicate()
		next.failedWhiteChecks.erase(sc.id)
	effect.erase("toast")
	next = _settle_check(next, effect, effect.get("xp", 0) + sc.get("xpOnSuccess", 0), "check_win:" + sc.id,
			"Ciche hakowanie · %s" % StoryData.stat(sc.stat).label)
	set_state(StoryRules.with(next, {"activeDialogueId": sc.successNodeId}))


# ── Things on the map ────────────────────────────────────────────────────────────────────────────

## Objects that always open the same dialogue
const DIALOGUE_OF := {
	"den_board": "den_board_inspect", "den_jar": "den_jar_inspect",
	"capsule_bigos": "act1_bigos", "capsule_bed": "act1_bed", "capsule_vent_stash": "act1_vent_stash",
	"capsule_ddr4": "act1_ddr4_pickup", "capsule_jacket": "act1_jacket_pickup",
	"street_lamp": "street_lamp_inspect", "street_ewaste": "street_ewaste_inspect", "street_junction": "street_junction_inspect",
	"street_vending": "street_vending_inspect", "street_transformer": "shed_transformer_inspect",
	"shed_synth_grass": "shed_grass_pickup", "shed_copper_wires": "shed_cables_pickup",
	"server_kondzio_holo": "act4_kondzio_holo",
}
## Doors: [map, x, y] on the other side
const DOOR_TO := {
	"den_to_basement": ["basement", 8.5, 5.2], "corridor_to_capsule": ["capsule", 4.5, 5.0],
	"corridor_to_basement": ["basement", 2.5, 5.0], "street_to_corridor": ["corridor", 12.2, 2.6],
	"street_to_alley": ["alley", 2.2, 3.5], "alley_to_street": ["street", 12.1, 6.5],
	"shed_to_street": ["street", 12.2, 3.1], "basement_to_corridor": ["corridor", 11.5, 4.2],
}


func interact(id: String) -> void:
	sound.emit(&"ui_click")
	var f: Dictionary = state.flags
	var act: int = state.act
	if id in StoryData.raw.danek_caches:
		_open(StoryData.raw.danek_caches[id])
		return
	var after := _after_stream(id)
	if after:
		if after == "act3_vod_1":
			sound.emit(&"glitch")
		_open(after)
		return
	if id in DIALOGUE_OF:
		_open(DIALOGUE_OF[id])
		return
	if id in DOOR_TO:
		var door: Array = DOOR_TO[id]
		_go(door[0], door[1], door[2])
		return
	match id:
		"basement_to_den":
			if f.routerFixed:
				_go("danek_den", 5.5, 5.0)
			else:
				say("Drzwi do suszarni zaryglowane od środka. Najpierw przepnij router — Flager czeka.", "warn")
		"den_danek":
			_open(DanekQuest.dialogue(f, act))
		"den_crt":
			# Kondzio's hologram is gone in Act III; the CRT fans hold the same dust.
			_open("danek_c2_ing2_crt" if f.danekStage == "c2_gather" and not f.danekIng2 and act >= 3 else "den_crt_inspect")
		"capsule_terminal":
			if f.fifiDriveFound and not f.fifiQuestCompleted:
				_open("fifi_decrypt_1")
			elif f.gpuAcquired and not f.gpuQuestCompleted:
				_open("gpu_capsule_decision" if f.gpuServiced else "gpu_capsule_blind_service" if f.gpuBoughtBlind else "gpu_capsule_clean_service")
			else:
				change({"activeModal": "neo_vinted"})
		"server_shop_term":
			change({"activeModal": "neo_vinted"})
		"capsule_camera":
			var open := StoryGoals.unfinished(f)
			if open:
				change({"activeDialogueId": "act3_stream_point_of_no_return",
						"toast": StoryRules.toast("Niedokończone: %s" % " · ".join(open), "warn")})
			else:
				_open("act3_stream_intro_1")
		"capsule_kondzio":
			_open("act2_kondzio_logs" if not f.logsInspected else "act2_kondzio_choice" if f.fifiQuestStarted else "act2_after_logs")
		"capsule_door":
			if f.tookJacket:
				_go("corridor", 2.5, 2.6)
			else:
				_open("act1_need_jacket")
		"corridor_neighbor":
			_open(_neighbor(f))
		"corridor_vending":
			_open({"hacked_free": "act1_vending_after_free", "smashed": "act1_vending_after_smashed"}.get(f.vendingState, "act1_vending"))
		"corridor_to_street":
			# Only after the router: earlier the shed would pull the player off the main job.
			var hint: bool = f.routerFixed and StoryRules.has_negative_status(state) and not f.shedFlagerHintSeen and not f.cyberMilkObtained
			if hint:
				sound.emit(&"radio_chirp")
			change({"mapId": "street", "playerX": 2.5, "playerY": 2.8,
					"activeDialogueId": "shed_flager_hint" if hint else state.activeDialogueId})
		"street_melci":
			_open({"slapped": "street_melci_after_slap", "dismissed": "street_melci_after_dismissed"}.get(f.melciState, "street_melci_1"))
		"street_shed_door":
			var next := StoryRules.with_flags(state, {"shedQuestStarted": true})
			set_state(StoryRules.with(next, {"mapId": "shed", "playerX": 2.2, "playerY": 4.8} if f.shedDoorOpen
					else {"activeDialogueId": "shed_door_locked"}))
		"street_paulina_crate":
			_open("paulina_crate_empty" if f.paulinaCrateOpened else "paulina_crate_inspect")
		"street_inpost_locker":
			_open("street_inpost_done" if f.fifiLockerOpened else
					"street_inpost_inspect" if f.fifiQuestStarted or f.logsInspected else "street_inpost_before_act2")
		"street_rysiek_stall":
			_open(_rysiek(f, act))
		"shed_goat":
			_open("shed_goat_done" if f.cyberMilkObtained else "shed_goat_intro")
		"basement_kartofel_scrap":
			_open("kartofel_scrap_done" if f.kartofelFound else "kartofel_scrap_inspect")
		"basement_router":
			if f.danekMinerTip and not f.minerDiscovered:
				_open("danek_miner_tip")
			elif not f.routerFixed:
				_open("act1_router_prep")
			elif f.redPixelQuestStarted and not f.redPixelCompleted and not f.redPixelHostsDumped:
				_open("redpixel_router_hosts")
			else:
				say("Router działa stabilnie (Ping %d ms). Wróć do kapsuły!" % state.stats.ping)
		"basement_miner":
			_open({"cut": "act1_miner_after_cut", "hijacked": "act1_miner_after_hijacked"}.get(f.minerState, "act1_miner"))
		"server_coolant_valve":
			_open("act4_coolant_already" if f.serverCooled else "act4_coolant_valve")
		"server_main_console":
			if act == 5:
				_open("act5_cisza_8" if f.sharedLastCig else "act5_cisza_4")
			elif not f.thermalCrisisActive:
				sound.emit(&"glitch")
				_open("act4_crisis_1")
			else:
				say("Rdzeń schłodzony azotem! Podejdź do Stanowiska Flagera po prawej!" if f.serverCooled else
						"Temperatura rdzenia 92%! Podejdź do Stanowiska Flagera lub Zaworu Azotu po lewej!", "rust")
		"server_flager_desk":
			if act == 5:
				_open("act5_cisza_8" if f.sharedLastCig else "act5_cisza_1")
			else:
				_open("act4_reversal_1" if f.thermalCrisisActive else "act4_flager_idle")


func _neighbor(f: Dictionary) -> String:
	if f.neighborState == "fled":
		return "act1_neighbor_after_fled"
	if f.redPixelCompleted:
		return "redpixel_after_done"
	if f.redPixelQuestStarted:
		return "redpixel_hub"
	return {"awakened": "act1_neighbor_after_awake", "reprogrammed": "act1_neighbor_after_reprog"}.get(f.neighborState, "act1_neighbor")


func _rysiek(f: Dictionary, act: int) -> String:
	if f.rysiekClosed:
		return "street_rysiek_closed"
	if f.gpuAcquired:
		return "street_rysiek_done"
	if act < 2 or not f.logsInspected:
		return "street_rysiek_before_act2"
	return {50: "street_rysiek_miner_discount", 60: "street_rysiek_tech_discount", 70: "street_rysiek_bluff_discount"} \
			.get(f.gpuNegotiatedPrice, "street_rysiek_intro")


## Act III after the stream: the replay, the private hologram, the messages and the way down.
func _after_stream(id: String) -> String:
	var f: Dictionary = state.flags
	if state.act != 3 or not f.streamDone:
		return ""
	match id:
		"capsule_kondzio_after":
			return "act3_after_kondzio_repeat" if f.kondzioDebriefed else "act3_after_kondzio_deal"
		"capsule_camera_vod":
			return "act3_vod_again" if f.witekPinged else "act3_vod_1"
		"capsule_terminal":
			# Side-quest items still waiting for the terminal go first.
			if (f.fifiDriveFound and not f.fifiQuestCompleted) or (f.gpuAcquired and not f.gpuQuestCompleted):
				return ""
			return "act3_feed_hub"
		"capsule_door":
			return "act3_descent_1" if f.kondzioDebriefed else "act3_after_door_wait"
	return ""


# ── Windows: router, shop, logs, stream, inventory ───────────────────────────────────────────────

func close_modal() -> void:
	change({"activeModal": null})


func router_done(flawless: bool) -> void:
	sound.emit(&"glitch")
	var next := StoryRules.with(state, {"activeModal": null, "activeDialogueId": "act1_router_anomaly"})
	set_state(StoryRules.grant_xp(next, 25 if flawless else 0, "milestone:router_flawless", "Bezbłędne spięcie światłowodu"))


func router_shock() -> void:
	set_state(StoryRules.router_shock(state))


func buy(id: String) -> void:
	_deal(StoryRules.buy(state, id))


func sell_ddr4() -> void:
	_deal(StoryRules.sell_ddr4(state))


func trade_ddr4() -> void:
	_deal(StoryRules.trade_ddr4(state))


func _deal(result: Array) -> void:
	sound.emit(&"blik")
	var next: Dictionary = result[0]
	if next.level == state.level:
		next = StoryRules.with(next, {"toast": StoryRules.toast(result[1], "credit")})
	set_state(next)


func launch_pubg() -> void:
	var open := StoryGoals.unfinished(state.flags)
	var next := {"activeModal": null, "activeDialogueId": "act1_pubg_confirm"}
	if open:
		next.toast = StoryRules.toast("Otwarte wątki: %s" % " · ".join(open), "warn")
	change(next)


func inspect_gpu_alert() -> void:
	sound.emit(&"radio_chirp")
	change({"activeModal": null, "activeDialogueId": "gpu_alert_flager_replay" if state.flags.gpuQuestStarted else "gpu_alert_flager"})


func logs_done() -> void:
	sound.emit(&"ui_click")
	var next := StoryRules.with(StoryRules.with_flags(state, {"logsInspected": true}), {"activeModal": null, "activeDialogueId": "act2_after_logs"})
	set_state(StoryRules.grant_xp(next, 35, "milestone:predictive_logs", "Analiza Logów Predykcyjnych"))


func stream_done(summary: Dictionary) -> void:
	sound.emit(&"blik")
	var pay := _pl_number(summary.totalPayout)
	var won := "%d/%d" % [summary.pionizedCount, summary.totalCallers]
	var next := StoryRules.apply_effect(state, {
		"stats": {"kredyty": summary.totalPayout, "autonomia": summary.autonomiaDelta, "antyJulek": summary.antyJulekDelta},
		"xp": summary.xpEarned,
		"flags": {"streamResult": StoryRules.stream_result(summary.pionizedCount)},
		"addJournal": {
			"id": "entry_act3_stream_result",
			"title": "Akt III: Transmisja zakończona (%s spionizowanych)" % won,
			"body": "Transmisja przyniosła +%s Kredytów (%s spionizowanych dzwoniących, zaangażowanie %d%%). Kamery gasną — przed zejściem na -2 trzeba się rozliczyć z Kondziem." % [pay, won, summary.finalEngagement],
			"act": 3,
		},
		"toast": "+%s K z transmisji (%s spionizowanych)!" % [pay, won],
	}, "milestone:stream_duel", "Transmisja Pionizacja")
	set_state(StoryRules.with(next, {"activeModal": null, "activeDialogueId": "act3_stream_outro"}))


## 12345 → "12 345", 1500 → "1500": the way Polish texts write it.
func _pl_number(n: int) -> String:
	var s := str(n)
	return s if s.length() < 5 else s.left(-3) + "\u00a0" + s.right(3)


func spend_point(stat: String) -> void:
	var result := StoryRules.spend_skill_point(state, stat)
	if result[0] != state:
		sound.emit(&"level_up")
	set_state(StoryRules.with(result[0], {"toast": StoryRules.toast(result[1], "credit")}))


func drink_milk() -> void:
	if StoryRules.has_item(state, "cyber_milk"):
		sound.emit(&"bio_reset")
		sound.emit(&"radio_chirp")
		set_state(StoryRules.with(StoryRules.consume_milk(state), {"activeModal": null, "activeDialogueId": "shed_flager_milk_comment"}))


func charge_kartofel() -> void:
	if not StoryRules.can_charge_kartofel(state):
		return
	var first: bool = not state.flags.kartofelQuestCompleted
	sound.emit(&"bio_reset")
	if first:
		sound.emit(&"blik")
	set_state(StoryRules.with(StoryRules.charge_kartofel(state),
			{"activeModal": null, "activeDialogueId": "kartofel_charge_scene_1" if first else "kartofel_recharge_scene"}))


# ── Cyberspace (Act IV) ──────────────────────────────────────────────────────────────────────────

func use_kartofel_powerbank() -> void:
	set_state(StoryRules.discharge_kartofel(state))


func cyber_won(grade: String) -> void:
	var next := StoryRules.with(StoryRules.with_flags(state, {"bossDefeated": true}), {"act": 5, "activeDialogueId": "act5_freeze_1"})
	next = StoryRules.grant_xp(next, 100, "milestone:boss_witek", "Pokonanie WITEK-OMEGA")
	set_state(StoryRules.grant_xp(next, GRADE_XP if grade in ["S", "A"] else 0, GRADE_SOURCE, "Ocena lotu przez cyberprzestrzeń"))


func cyber_lost(phase: int, boss_hp: float) -> void:
	change({"shell": "gameover", "snapshot": {
		"outcome": "defeat", "endingTitle": "Synapsy Przepalone",
		"endingSummary": "WITEK-OMEGA zalał Twój bufor neuronowy rdzawym kodem. Flager odciął kevlarowy kabel w ostatniej milisekundzie — możesz spróbować ponownie wejść do rdzenia.",
		"actReached": 4, "level": state.level, "xp": state.xp, "xpRankTitle": StoryRules.xp_rank(state.xp, state.level).title,
		"stats": state.stats, "playTimeSeconds": state.playTimeSeconds, "bossPhaseReached": phase, "bossHpPercent": boss_hp,
		"flags": state.flags,
	}})


func retry_cyber() -> void:
	sound.emit(&"ui_click")
	change({"shell": "playing", "mode": "cyberspace", "snapshot": null, "activeDialogueId": null})
