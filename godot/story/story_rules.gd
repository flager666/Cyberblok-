class_name StoryRules
extends RefCounted
## Rules of the story: levels, 2d6 checks, items, the shop, endings and objectives (the old game's
## rules.ts). A state is a plain Dictionary, the same one a save file holds. Nothing here changes the
## state it is given: every function returns a new one.

const SIGNATURE_STAT_CAP := 6
const BASE_STAT_CAP := 5
const MIN_START_STAT := 1
const MAX_START_STAT := 5
const STARTING_STAT_POOL := 12
## Hard ceiling for a core stat from every source
const ABSOLUTE_STAT_CAP := 10
const BASE_MOVE_SPEED := 2.2  # tiles per second
const HEP_EXHAUSTION := 60
const ELEKTROLITY_HEAL := 10
const ROUTER_SHOCK_HEP := 5
const MILK_TOAST := "Układ biologiczny zresetowany. Wszystkie negatywne statusy usunięte. Nanoboty medyczne wracają do pracy."
const KARTOFEL_TOAST := "Zasilanie organiczne aktywne. System predykcyjny oślepiony. 0% śladu w sieci."

static var _last_id := 0


## Toasts and XP pop-ups are told apart by their id.
static func new_id() -> int:
	_last_id = maxi(_last_id + 1, int(Time.get_unix_time_from_system() * 1000.0))
	return _last_id


static func toast(text: String, tone := "info") -> Dictionary:
	return {"id": new_id(), "text": text, "tone": tone}


## A copy of a state (or of its flags or stats) with some values changed.
static func with(d: Dictionary, changes: Dictionary) -> Dictionary:
	return d.merged(changes, true)


static func with_flags(state: Dictionary, changes: Dictionary) -> Dictionary:
	return with(state, {"flags": with(state.flags, changes)})


static func matches(value: Variant, wanted: Variant) -> bool:
	return typeof(value) == typeof(wanted) and value == wanted


static func truthy(v: Variant) -> bool:
	return true if v else false


# ── Levels ───────────────────────────────────────────────────────────────────────────────────────

static func xp_for_step(level: int) -> int:
	return 100 + (maxi(1, level) - 1) * 30


static func total_xp_for_level(level: int) -> int:
	var steps := maxi(1, level) - 1
	return steps * 100 + 15 * steps * (steps - 1)


static func level_for_xp(xp: int) -> int:
	var level := 1
	while maxi(0, xp) >= total_xp_for_level(level + 1):
		level += 1
	return level


static func xp_progress(xp: int) -> Dictionary:
	var level := level_for_xp(xp)
	var step := xp_for_step(level)
	var inside := maxi(0, xp) - total_xp_for_level(level)
	return {"level": level, "xpInLevel": inside, "xpForNextLevel": step,
			"progressPercent": clampi(roundi(100.0 * inside / step), 0, 100)}


static func xp_rank(xp: int, level := 0) -> Dictionary:
	if level == 0:
		level = level_for_xp(xp)
	var ranks := [[8, "Legenda Rdzenia"], [7, "Architekt Pionizacji"], [5, "Operator CyberBloku"], [3, "Technik Korytarzowy"]]
	for i in ranks.size():
		if level >= ranks[i][0] or xp >= total_xp_for_level(ranks[i][0]):
			return {"title": ranks[i][1], "tier": 5 - i}
	return {"title": "Świeżak z Kapsuły", "tier": 1}


static func stat_cap(stat: String, signature: String) -> int:
	return SIGNATURE_STAT_CAP if stat == signature else BASE_STAT_CAP


static func grant_xp(state: Dictionary, amount: float, source := "", label := "Doświadczenie") -> Dictionary:
	if amount <= 0.0 or (source and state.claimedXpSources.get(source)):
		return state
	var points := roundi(amount)
	var xp: int = state.xp + points
	var level := level_for_xp(xp)
	var gained := maxi(0, level - int(state.level))
	var id := new_id()
	var next := with(state, {
		"xp": xp,
		"claimedXpSources": with(state.claimedXpSources, {source: true}) if source else state.claimedXpSources,
		"lastXpEvent": {"id": id, "amount": points, "label": label, "leveledUp": gained > 0, "newLevel": level},
	})
	if gained:
		next.level = level
		next.skillPoints = state.skillPoints + gained
		next.toast = {"id": id, "tone": "credit",
				"text": "AWANS! Poziom %d · +%d Punkt Rozwoju (otwórz Kartę Postaci [I])" % [level, gained]}
	return next


## Returns [next state, message].
static func spend_skill_point(state: Dictionary, stat: String) -> Array:
	if state.skillPoints <= 0:
		return [state, "Brak wolnych Punktów Rozwoju."]
	var cap := stat_cap(stat, state.signatureStat)
	var label: String = StoryData.stat(stat).label
	if state.stats[stat] >= cap:
		return [state, "%s osiągnęła limit (%d)." % [label, cap]]
	var value: int = state.stats[stat] + 1
	var failed: Dictionary = state.failedWhiteChecks.duplicate()
	var unlocked := 0
	for id: String in state.failedWhiteChecks:
		if id.begins_with(stat + ":"):
			failed.erase(id)
			unlocked += 1
	var next := with(state, {"skillPoints": state.skillPoints - 1,
			"stats": with(state.stats, {stat: value}), "failedWhiteChecks": failed})
	var suffix := " · Odblokowano %d Biały Test!" % unlocked if unlocked else ""
	return [next, "%s zwiększona do %d%s" % [label, value, suffix]]


# ── A new game and old saves ─────────────────────────────────────────────────────────────────────

## `build` comes from the character creation: {archetypeId, signatureStat, coreStats}.
static func initial_state(playing := false, build := {}) -> Dictionary:
	var s: Dictionary = StoryData.raw.initial_state.duplicate(true)
	if build:
		s.archetypeId = build.archetypeId
		s.signatureStat = build.signatureStat
		s.stats.merge(build.coreStats, true)
		s.stats[build.signatureStat] = mini(SIGNATURE_STAT_CAP, s.stats[build.signatureStat] + 1)
	if playing:
		s.shell = "playing"
		s.activeDialogueId = "act1_intro_1"
	return s


## Fills in whatever an older save does not know yet. {} when it is not a save.
static func migrate(saved: Variant) -> Dictionary:
	if not saved is Dictionary or not (saved.get("act") is int or saved.get("act") is float) or not saved.get("stats") is Dictionary:
		return {}
	var base := initial_state(true)
	var flags := with(base.flags, saved.get("flags") if saved.get("flags") is Dictionary else {})
	var xp := maxi(0, floori(_number(saved.get("xp"))))
	var claimed: Dictionary = {}
	if saved.get("claimedXpSources") is Dictionary:
		claimed = saved.claimedXpSources.duplicate()
	else:
		for pair: Array in [["soldDdr4", "vinted_ddr4"], ["routerFixed", "router_flawless"], ["logsInspected", "predictive_logs"],
				["streamDone", "stream_duel"], ["bossDefeated", "boss_witek"], ["kartofelQuestCompleted", "kartofel_charged"]]:
			if flags[pair[0]]:
				claimed["milestone:" + pair[1]] = true
		if not flags.nuggetsyDebuff:
			claimed["milestone:vinted_gastrofix"] = true
	var next := with(with(base, saved), {
		"shell": "playing", "activeModal": null, "xp": xp, "level": level_for_xp(xp),
		"skillPoints": maxi(0, floori(_number(saved.get("skillPoints")))),
		"claimedXpSources": claimed, "lastXpEvent": null,
		"stats": with(base.stats, saved.stats), "flags": flags,
	})
	for pair: Array in [["archetypeId", "custom"], ["signatureStat", "cwaniactwo"], ["failedWhiteChecks", {}],
			["attemptedRedChecks", {}], ["seenPassives", {}]]:
		if next[pair[0]] == null:
			next[pair[0]] = pair[1]
	if not saved.has("archetypeId"):
		next.archetypeId = "custom"
	if not saved.has("signatureStat"):
		next.signatureStat = "cwaniactwo"
	return next


static func _number(v: Variant) -> float:
	return float(v) if v is int or v is float else 0.0


# ── Condition ────────────────────────────────────────────────────────────────────────────────────

static func is_julkizacja(stats: Dictionary, flags: Dictionary) -> bool:
	return not flags.pionizedFlager and stats.antyJulek <= 0


static func hep_percent(act: int, flags: Dictionary) -> int:
	var base := 64 if act == 5 else 80 if flags.nuggetsyDebuff else 100
	return clampi(base + (15 if flags.biologicalReset else 0) - (15 if flags.melciSlapped else 0)
			- clampi(flags.get("hepDamage", 0), 0, 60), 20, 115)


static func is_exhausted(act: int, flags: Dictionary) -> bool:
	return hep_percent(act, flags) < HEP_EXHAUSTION


static func has_negative_status(state: Dictionary) -> bool:
	var f: Dictionary = state.flags
	return f.nuggetsyDebuff or f.melciSlapped or f.hepDamage > 0 or is_julkizacja(state.stats, f)


static func move_speed(flags: Dictionary, stats: Dictionary, act: int) -> float:
	return snappedf(BASE_MOVE_SPEED * (0.8 if flags.nuggetsyDebuff else 1.0) * (1.06 if stats.ping <= 25 else 1.0)
			* (0.88 if is_exhausted(act, flags) else 1.0), 0.01)


static func ping_penalty(ping: int) -> int:
	return -2 if ping >= 180 else -1 if ping >= 120 else 0


# ── Checks (2d6 + stat + modifiers) ──────────────────────────────────────────────────────────────

## Returns [bonus, labels]: high PING hurts every check, exhaustion hurts LUTOWNICA.
static func condition_modifiers(stat: String, stats: Dictionary, flags: Dictionary, act: int) -> Array:
	var bonus := 0
	var labels := []
	var lag := ping_penalty(stats.ping)
	if lag:
		bonus += lag
		labels.append("%d Lag łącza (PING %d ms)" % [lag, stats.ping])
	if stat == "lutownica" and is_exhausted(act, flags):
		bonus -= 1
		labels.append("-1 Wycieńczenie (HEP < %d%%)" % HEP_EXHAUSTION)
	return [bonus, labels]


static func check_modifiers(check: Dictionary, stats: Dictionary, flags: Dictionary, act: int) -> Array:
	var bonus := 0
	var labels := []
	for mod: Dictionary in check.get("modifiers", []):
		var val: Variant = flags.get(mod.flag)
		if matches(val, mod.equals) if mod.has("equals") else truthy(val):
			bonus += mod.bonus
			labels.append("%s%d %s" % ["+" if mod.bonus >= 0 else "", mod.bonus, mod.label])
	var condition := condition_modifiers(check.stat, stats, flags, act)
	return [bonus + condition[0], labels + condition[1]]


## Exact chance in percent over all 36 rolls: 1-1 always fails, 6-6 always wins.
static func chance(stat_value: int, bonus: int, difficulty: int) -> int:
	var wins := 0
	for a in range(1, 7):
		for b in range(1, 7):
			if a + b == 12 or (a + b > 2 and a + b + stat_value + bonus >= difficulty):
				wins += 1
	return roundi(wins / 36.0 * 100.0)


## Rolls the dice, or uses the two given in `dice`.
static func roll(check: Dictionary, stats: Dictionary, flags: Dictionary, act: int, dice := []) -> Dictionary:
	var d1: int = dice[0] if dice else randi_range(1, 6)
	var d2: int = dice[1] if dice else randi_range(1, 6)
	var value: int = stats[check.stat]
	var mods := check_modifiers(check, stats, flags, act)
	var total: int = d1 + d2 + value + mods[0]
	return {
		"checkId": check.id, "stat": check.stat, "kind": check.kind, "d1": d1, "d2": d2,
		"statValue": value, "modifierTotal": mods[0], "modifierLabels": mods[1], "total": total,
		"difficulty": check.difficulty, "chancePercent": chance(value, mods[0], check.difficulty),
		"success": d1 + d2 != 2 and (d1 + d2 == 12 or total >= check.difficulty),
		"isCritSuccess": d1 + d2 == 12, "isCritFail": d1 + d2 == 2,
	}


static func passives(node: Dictionary, stats: Dictionary) -> Array:
	return node.get("passiveChecks", []).filter(func(p: Dictionary) -> bool: return stats[p.stat] + 6 >= p.difficulty)


static func difficulty_label(difficulty: int) -> String:
	return "Łatwy" if difficulty <= 8 else "Średni" if difficulty <= 10 else "Trudny" if difficulty <= 12 else "Legendarny"


## Whether a choice is listed at all; locked ones are still listed.
static func is_choice_visible(choice: Dictionary, flags: Dictionary) -> bool:
	if choice.has("hideIfFlag") and flags.get(choice.hideIfFlag):
		return false
	for f: String in choice.get("hideIfFlags", []):
		if flags.get(f):
			return false
	if not choice.has("showIfFlag"):
		return true
	var val: Variant = flags.get(choice.showIfFlag)
	return matches(val, choice.showIfFlagValue) if choice.has("showIfFlagValue") else truthy(val)


## Why a choice cannot be taken, or "" when it can.
static func choice_lock(choice: Dictionary, state: Dictionary) -> String:
	var stats: Dictionary = state.stats
	var flags: Dictionary = state.flags
	if choice.has("flagReq"):
		var val: Variant = flags.get(choice.flagReq)
		if not (matches(val, choice.flagReqValue) if choice.has("flagReqValue") else truthy(val)):
			return "Wymaga wcześniejszego odkrycia"
	if choice.get("assertive") and is_julkizacja(stats, flags):
		return "Zablokowane przez debuff Julkizacja"
	if choice.has("req") and stats[choice.req.stat] < choice.req.min:
		return "Wymaga %s %d (masz %d)" % [choice.req.label, choice.req.min, stats[choice.req.stat]]
	if choice.has("skillCheck"):
		var sc: Dictionary = choice.skillCheck
		if sc.kind == "red" and state.attemptedRedChecks.get(sc.id):
			return "Czerwony Test — jednorazowa próba wykorzystana"
		# A failed white check opens again once stat + modifiers beat the failed attempt.
		if sc.kind == "white" and state.failedWhiteChecks.has(sc.id):
			if stats[sc.stat] + check_modifiers(sc, stats, flags, state.act)[0] <= state.failedWhiteChecks[sc.id]:
				return "Biały Test zablokowany — podbij %s lub zdobądź nowy modyfikator, by ponowić" % StoryData.stat(sc.stat).label
	return ""


static func can_bypass(check: Dictionary, flags: Dictionary) -> bool:
	return flags.kartofelCharged and check.stat in ["skrypty", "lutownica"]


# ── Items ────────────────────────────────────────────────────────────────────────────────────────

static func has_item(state: Dictionary, id: String) -> bool:
	return state.inventory.any(func(i: Dictionary) -> bool: return i.id == id and i.quantity > 0)


static func _add_item(inventory: Array, item: Dictionary) -> Array:
	if inventory.any(func(i: Dictionary) -> bool: return i.id == item.id):
		return inventory.map(func(i: Dictionary) -> Dictionary: return with(i, {"quantity": i.quantity + 1}) if i.id == item.id else i)
	return inventory + [with(item, {"quantity": 1})]


static func _remove_item(inventory: Array, id: String) -> Array:
	return inventory.map(func(i: Dictionary) -> Dictionary: return with(i, {"quantity": i.quantity - 1}) if i.id == id else i) \
			.filter(func(i: Dictionary) -> bool: return i.quantity > 0)


static func _without(inventory: Array, ids: Array) -> Array:
	return inventory.filter(func(i: Dictionary) -> bool: return i.id not in ids)


## Clears every negative status. The same state comes back when there is no milk.
static func consume_milk(state: Dictionary) -> Dictionary:
	if not has_item(state, "cyber_milk"):
		return state
	var ping: int = state.stats.ping
	return with(state, {
		"stats": with(state.stats, {"antyJulek": maxi(1, state.stats.antyJulek), "ping": mini(ping, maxi(20, ping - 10))}),
		"flags": with(state.flags, {"nuggetsyDebuff": false, "melciSlapped": false, "hepDamage": 0, "cyberMilkDrunk": true}),
		"inventory": _remove_item(state.inventory, "cyber_milk"),
		"toast": toast(MILK_TOAST),
	})


## Whether the Kartofel-Bank can be charged now.
static func can_charge_kartofel(state: Dictionary) -> bool:
	return (state.flags.kartofelFound or has_item(state, "kartofel_bank_empty")) \
			and not state.flags.kartofelCharged and has_item(state, "organic_potato")


static func charge_kartofel(state: Dictionary) -> Dictionary:
	if not can_charge_kartofel(state):
		return state
	var first: bool = not state.flags.kartofelQuestCompleted
	var rest := _without(_remove_item(state.inventory, "organic_potato"), ["kartofel_bank_empty", "kartofel_bank_charged"])
	var next := with(state, {
		"inventory": [with(StoryData.raw.kartofel_charged, {"quantity": 1})] + rest,
		"flags": with(state.flags, {"kartofelQuestStarted": true, "kartofelFound": true, "kartofelCharged": true, "kartofelQuestCompleted": true}),
	})
	if first:
		next.stats = with(state.stats, {"kredyty": state.stats.kredyty + 30})
		if not state.journal.any(func(j: Dictionary) -> bool: return j.id == "entry_kartofel_complete"):
			next.journal = [{
				"id": "entry_kartofel_complete",
				"title": "Ziemniak bez adresu MAC — Ukończono",
				"body": "Ogniwo galwaniczne z prawdziwego ziemniaka zasiliło Kartofel-Bank w pełnej ciszy radiowej. Flager dostał czysty zrzut danych (+30 K), a gadżet wielokrotnego użytku został w ekwipunku.",
				"act": state.act,
			}] + state.journal
		next = grant_xp(next, 45, "milestone:kartofel_charged", "Ziemniak bez adresu MAC")
	next.toast = toast(KARTOFEL_TOAST, "credit")
	return next


static func discharge_kartofel(state: Dictionary, text := KARTOFEL_TOAST) -> Dictionary:
	if not state.flags.kartofelCharged:
		return state
	return with(state, {
		"flags": with(state.flags, {"kartofelCharged": false}),
		"inventory": [with(StoryData.raw.kartofel_empty, {"quantity": 1})]
				+ _without(state.inventory, ["kartofel_bank_charged", "kartofel_bank_empty"]),
		"toast": toast(text),
	})


static func router_shock(state: Dictionary) -> Dictionary:
	return with_flags(state, {"hepDamage": mini(60, state.flags.hepDamage + ROUTER_SHOCK_HEP)})


# ── Shop ─────────────────────────────────────────────────────────────────────────────────────────

static func shop_item(id: String) -> Dictionary:
	for item: Dictionary in StoryData.SHOP:
		if item.id == id:
			return item
	return {}


static func shop_price(item: Dictionary, flags: Dictionary) -> int:
	return floori(item.price * (0.85 if flags.terminalOverclocked else 1.0))


## Returns [next state, message].
static func buy(state: Dictionary, id: String) -> Array:
	var item := shop_item(id)
	if not item:
		return [state, "Nieznany przedmiot."]
	if item.get("once") and item.has("purchasedFlag") and state.flags[item.purchasedFlag]:
		return [state, "Ten moduł jest już zainstalowany."]
	var price := shop_price(item, state.flags)
	if state.stats.kredyty < price:
		return [state, "Za mało kredytów na koncie."]
	var stats := with(state.stats, {"kredyty": state.stats.kredyty - price})
	var flags: Dictionary = state.flags.duplicate()
	var message := "Kupiono: %s" % item.name
	var xp := []
	match id:
		"tabletka":
			flags.nuggetsyDebuff = false
			var first: bool = state.flags.nuggetsyDebuff and not state.claimedXpSources.get("milestone:vinted_gastrofix")
			message = "Debuff „Przydziałowe Nuggetsy” usunięty%s. Prędkość poruszania przywrócona!" % (" (+25 XP)" if first else "")
			if first:
				xp = ["milestone:vinted_gastrofix", "Kuracja Gastro-Fix"]
		"elektrolity":
			var healed := mini(ELEKTROLITY_HEAL, state.flags.hepDamage)
			flags.hepDamage -= healed
			message = "Elektrolity wypite (+%d%% HEP)." % healed if healed > 0 else "Elektrolity wypite — HEP i tak był pełny."
		"efajki":
			var cap := stat_cap("antyJulek", state.signatureStat)
			if stats.antyJulek < cap:
				stats.antyJulek += 1
				message = "Paczka e-fajek w kieszeni (+1 ANTY-JULEK)."
			else:
				message = "Paczka e-fajek w kieszeni — bez efektu (ANTY-JULEK na limicie %d)." % cap
		"organic_potato":
			if state.claimedXpSources.get("milestone:kartofel_potato"):
				message = "Kupiono kolejnego Organicznego Ziemniaka! Połącz go z Kartofel-Bankiem w Ekwipunku [I]."
			else:
				message = "Kupiono przemyconego Organicznego Ziemniaka (+25 XP). Połącz go z Kartofel-Bankiem w Ekwipunku [I]!"
				xp = ["milestone:kartofel_potato", "Organiczna bulwa bez adresu MAC"]
		"thermal_paste":
			flags.boughtThermalPaste = true
			message = "Kupiono Pastę MX-31 + Termopady! Możesz teraz bezpiecznie przeserwisować GTX 1080 Ti przy terminalu."
		"firewall_mod":
			flags.boughtFirewall = true
			stats.skrypty = _raise(stats.skrypty, 2)
			message = "Zainstalowano Moduł Firewall v4 (+2 SKRYPTY)."
		"cooling_kit":
			flags.boughtCooling = true
			stats.lutownica = _raise(stats.lutownica, 2)
			stats.ping = maxi(8, stats.ping - 10)
			message = "Zamontowano chłodzenie cieczą (+2 LUTOWNICA, -10 ms PING)."
	var inventory: Array = state.inventory
	if id == "organic_potato":
		inventory = _add_item(inventory, StoryData.raw.organic_potato)
	elif id != "elektrolity":
		inventory = inventory + [{"id": "%s_%d" % [id, new_id()], "name": item.name, "description": item.description,
				"category": "hardware" if item.get("once") else "consumable", "quantity": 1}]
	var next := with(state, {"stats": stats, "flags": flags, "inventory": inventory})
	if xp:
		next = grant_xp(next, 25, xp[0], xp[1])
	return [next, message]


static func sell_ddr4(state: Dictionary) -> Array:
	if not state.flags.collectedDdr4 or state.flags.soldDdr4:
		return [state, "Nie masz skrzynki DDR4 na sprzedaż."]
	var premium: bool = state.stats.gadane >= 4
	var reward := 50 if premium else 35
	var next := grant_xp(with(state, {
		"stats": with(state.stats, {"kredyty": state.stats.kredyty + reward}),
		"flags": with(state.flags, {"soldDdr4": true}),
		"inventory": _without(state.inventory, ["ddr4_box"]),
	}), 20, "milestone:vinted_ddr4", "Sprzedaż DDR4 na Neo-Vinted")
	return [next, "Sprzedano Skrzynkę DDR4 za +50 Kredytów (+20 XP, premia GADANE +15 K)!" if premium
			else "Sprzedano Skrzynkę DDR4 kolekcjonerowi za +35 Kredytów (+20 XP)!"]


static func trade_ddr4(state: Dictionary) -> Array:
	if not state.flags.collectedDdr4 or state.flags.soldDdr4:
		return [state, "Nie masz już wolnej skrzynki pamięci DDR4 na wymianę."]
	var next := grant_xp(with(state, {
		"flags": with(state.flags, {"soldDdr4": true, "potatoTradedForDdr4": true}),
		"inventory": _add_item(_without(state.inventory, ["ddr4_box"]), StoryData.raw.organic_potato),
	}), 25, "milestone:kartofel_potato", "Organiczna bulwa bez adresu MAC")
	return [next, "Wymieniono skrzynkę DDR4 na przemyconego Organicznego Ziemniaka!"]


# ── What a line or a choice does ─────────────────────────────────────────────────────────────────

## Adds to a core stat, up to the ceiling; one that is already above it stays.
static func _raise(value: int, by: int) -> int:
	return mini(maxi(value, ABSOLUTE_STAT_CAP), value + by)


static func apply_stats(stats: Dictionary, delta: Dictionary) -> Dictionary:
	var out := stats.duplicate()
	for key: String in ["lutownica", "skrypty", "antyJulek", "gadane", "cwaniactwo"]:
		var by: int = delta.get(key, 0)
		out[key] = _raise(stats[key], by) if by > 0 else maxi(0 if key == "antyJulek" else 1, stats[key] + by)
	out.ping = clampi(stats.ping + delta.get("ping", 0), 8, 250)
	out.kredyty = maxi(0, stats.kredyty + delta.get("kredyty", 0))
	out.autonomia = maxi(0, stats.autonomia + delta.get("autonomia", 0))
	return out


static func apply_effect(state: Dictionary, effect: Dictionary, source := "", label := "Doświadczenie") -> Dictionary:
	if not effect:
		return state
	var next := state.duplicate()
	if effect.has("stats"):
		next.stats = apply_stats(state.stats, effect.stats)
	next.flags = with(state.flags, effect.get("flags", {}))
	if effect.get("hepDelta", 0):
		next.flags.hepDamage = clampi(next.flags.hepDamage - effect.hepDelta, 0, 60)
	if effect.has("addItem"):
		next.inventory = _add_item(next.inventory, effect.addItem)
	if effect.has("removeItem"):
		for id: String in (effect.removeItem if effect.removeItem is Array else [effect.removeItem]):
			next.inventory = _remove_item(next.inventory, id)
	if effect.has("addJournal") and not state.journal.any(func(j: Dictionary) -> bool: return j.id == effect.addJournal.id):
		next.journal = [effect.addJournal] + state.journal
	if effect.has("setMap"):
		next.mapId = effect.setMap.mapId
		next.playerX = effect.setMap.x
		next.playerY = effect.setMap.y
	next.act = effect.get("setAct", state.act)
	if effect.get("startCyberspace"):
		next.mode = "cyberspace"
	elif effect.get("exitCyberspace"):
		next.mode = "physical"
	next.activeModal = effect.get("openModal", state.activeModal)
	if effect.get("toast"):
		var text: String = effect.toast
		var tone := "credit" if "+" in text or "Kredyt" in text else \
				"rust" if "Rdzaw" in text or "WITEK" in text or "ALARM" in text else "info"
		next.toast = toast(text, tone)
	if effect.get("xp", 0) > 0:
		next = grant_xp(next, effect.xp, source, label)
	if effect.get("consumeCyberMilk"):
		next = consume_milk(next)
	if effect.get("triggerVictory"):
		var ending := ending_text(next.flags, next.stats, effect.triggerVictory)
		next = with_flags(next, {"endingId": effect.triggerVictory})
		next.shell = "gameover"
		next.snapshot = {
			"outcome": "victory", "endingTitle": ending[0], "endingSummary": ending[1], "actReached": 5,
			"level": next.level, "xp": next.xp, "xpRankTitle": xp_rank(next.xp, next.level).title,
			"stats": next.stats.duplicate(), "playTimeSeconds": next.playTimeSeconds, "flags": next.flags,
		}
	return next


## Returns [title, summary].
static func ending_text(flags: Dictionary, stats: Dictionary, chosen: String) -> Array:
	var pixel: String = {
		"patched_dns": " Jego wizjer do dziś świeci czystym zielonym światłem bez ani jednej reklamy Sektora Alfa.",
		"soldered_clean": " Wylutowany z jego wizjera nadajnik Sektora Alfa wisi w korytarzu jako pamiątka.",
		"hijacked_ads": " Przez tydzień po finale w jego wizjerze wciąż leciała autopromocja streamu Fagatki.",
	}.get(flags.redPixelOutcome, "")
	var note := pixel
	if flags.neighborState == "awakened":
		note = " Sąsiad z 4B porzucił sekciarskie podcasty i prowadzi lokalny węzeł sąsiedzki." + pixel
	elif flags.vendingState == "hacked_free":
		note = " Automat na korytarzu do dziś wydaje darmowe pakiety mieszkańcom Poziomu -2." + pixel
	if flags.danekStage == "complete":
		note += " W suszarni obok Piwnicy Danek „Jasnowidz” wreszcie śpi na trzeźwo, a jego Tablica Apokalipsy od tygodni nie mrugnęła ani razu."
	match chosen:
		"cisza_radiowa":
			return ["Zakończenie Kanoniczne: Cisza Radiowa (Głębokie Południe)", "W czerwonym świetle serwerowni rozdzieliliście splot Flager_Fagatka_DualSign przy żarze dwóch ostatnich papierosów. Flager wyłączył główny monitor i ruszył na Północ ku szybom infrastruktury, a Ty z lutownicą, krwią na potylicy i paczką szlugów zszedłeś w rdzawe tunele metra Głębokiego Południa — budować ruch oporu od jednego kabla i jednej zjaranej karty sieciowej („Peszek, Fagatka. — Nie podlizuj się, Flager. I tak masz przejebane.”)." + note]
		"salata":
			return ["Zakończenie I: Martwa Strefa i Sałata Pauliny", "Odpiąłeś kabel w ostatniej sekundzie i zamknąłeś bramę Poziomu -2. Bez adresu MAC, bez algorytmu predykcyjnego i bez rozkazów Flagera — na powierzchni prawdziwe słońce i grządki Pauliny okazały się jedynym kodem, którego WITEK-OMEGA nie potrafi skompilować." + note]
		"architekt":
			var flager := "Flager — spionizowany na 167 000 K — pełni teraz rolę Twojego administratora technicznego." \
					if flags.pionizedFlager else "Flager musiał uznać, że uczeń przejął stery nad całym klastrem."
			return ["Zakończenie II: Nowy Architekt Sieci", "Przepisałeś jądro sieci i zamknąłeś rój WITEK-OMEGA w izolowanej piaskownicy przy stałym pingu %d ms. %s Program Pionizacja działa na Twoich zasadach.%s" % [stats.ping, flager, note]]
	return ["Zakończenie III: Protokół Symbiozy", "Zamiast niszczyć rdzawy kod, zintegrowałeś archiwum z 2025 roku z nowym rdzeniem. Rój przestał atakować Poziom -2, a CyberBlok 4 stał się pierwszą niezależną enklawą poza kontrolą Sektora Alfa." + note]


# ── The stream (Act III) ─────────────────────────────────────────────────────────────────────────

## A viewer's resistance and the show's engagement after one answer.
static func stream_answer(option: Dictionary, julk: int, engagement: int, state: Dictionary, dice := []) -> Dictionary:
	var result := {}
	var failed := false
	if option.has("skillCheck"):
		var check: Dictionary = option.skillCheck
		if state.flags.gpuOutcome == "mounted":
			check = with(check, {"modifiers": check.get("modifiers", []) + [{"flag": "gpuOutcome", "equals": "mounted",
					"bonus": 1, "label": "Złota Era Krzemu (GTX 1080 Ti)"}]})
		result = roll(check, state.stats, state.flags, state.act, dice)
		failed = not result.success
	var julk_by: int = option.get("failJulkizacjaDelta", 25) if failed else option.julkizacjaDelta
	var eng_by: int = option.get("failEngagementDelta", -12) if failed else option.engagementDelta
	return {
		"roll": result,
		"julkizacja": clampi(julk + julk_by, 0, 100), "engagement": clampi(engagement + eng_by, 5, 100),
		"julkizacjaDelta": julk_by, "engagementDelta": eng_by,
		"fagatkaReply": option.get("failFagatkaReply", option.fagatkaReply) if failed else option.fagatkaReply,
		"reactionSpeaker": option.get("failReactionSpeaker", option.reactionSpeaker) if failed else option.reactionSpeaker,
		"reactionText": option.get("failReactionText", option.reactionText) if failed else option.reactionText,
		"instantFail": truthy(option.get("failInstantLose") if failed else option.get("instantFail")),
	}


static func stream_summary(outcomes: Array, engagement: int, flags: Dictionary) -> Dictionary:
	var won := outcomes.filter(func(o: Dictionary) -> bool: return o.pionized).size()
	var paid := 0
	for o: Dictionary in outcomes:
		paid += o.payout
	var total := 1500
	if won:
		var raw := _round((paid + _round(engagement / 100.0 * 600 * won)) * (1.15 if flags.negotiated7030 else 1.0))
		total = maxi(1500, _round(raw / 50.0) * 50)
	return {
		"callerOutcomes": outcomes, "pionizedCount": won, "totalCallers": outcomes.size(), "finalEngagement": engagement,
		"totalPayout": total, "xpEarned": 30 + won * 30,
		"autonomiaDelta": 2 if won >= 4 else 1 if won >= 2 else 0,
		"antyJulekDelta": -1 if won == 0 else 1 if won == 4 else 0,
	}


static func _round(v: float) -> int:
	return floori(v + 0.5)


static func stream_result(won: int) -> String:
	return "triumph" if won >= 3 else "mixed" if won == 2 else "flop"


## How many fibre pairs of the router puzzle are right.
static func router_pairs(connections: Dictionary) -> int:
	var pairs := 0
	for pin: Array in [["A", "1"], ["B", "2"], ["C", "3"]]:
		if connections.get(pin[0]) == pin[1]:
			pairs += 1
	return pairs
