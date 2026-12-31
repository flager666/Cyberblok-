class_name ShopWindow
extends GameWindow
## The terminal: Neo-Vinted's market, the old memory for sale, and the way into the next act.

var _note := ""


func _money() -> VBoxContainer:
	var col := Kit.column(0)
	var small := Kit.label(Kit.t("SALDO KONTA"), 11, Kit.DIM)
	small.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	col.add_child(small)
	var sum := Kit.label(Lang.number(story.state.stats.kredyty) + " K", 22, Kit.AMBER, Kit.display)
	sum.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	col.add_child(sum)
	return col


func fill() -> void:
	var f: Dictionary = story.state.flags
	var small := [["TERMINAL FAGATKI", Kit.SKY], ["·", Kit.SKY], ["POZIOM -2", Kit.SKY]]
	if f.terminalOverclocked:
		small.append(["· OVERCLOCK (-15% CENY)", Kit.GREEN])
	title(small, "NEO-VINTED & SYSTEM", "Zamknij", [_money()])
	if _note:
		var p := Kit.panel(Color("101c26"), Color(Kit.SKY, 0.6), 10)
		p.add_child(Kit.para(_note, 12, Kit.PALE, Kit.mono))
		body.add_child(p)
	if story.state.act == 1 and f.routerFixed:
		var go := Kit.main_button("Wbij do lobby", tap(story.launch_pubg), 18)
		go.name = "lobby"
		go.set_meta(&"first", true)
		body.add_child(_banner(Kit.t("SIEĆ PRZYWRÓCONA · PING") + " %d MS" % story.state.stats.ping, "Wbij do lobby (PUBG — Samolot Transportowy)",
				"Rozpoczyna Akt II: Nieproszony Gość. Możesz najpierw sprzedać DDR4 lub kupić tabletki.", go, Color("101824"), Kit.SKY))
	if story.state.act >= 2 and f.logsInspected and not f.gpuQuestCompleted and not f.gpuAcquired and not f.rysiekClosed:
		var tip := Kit.main_button("Odsłuchaj cynk Flagera" if f.gpuQuestStarted else "Sprawdź cynk (Zaułek)", tap(story.inspect_gpu_alert), 14, Color("a855f7"))
		tip.name = "gpu"
		body.add_child(_banner("ALERT NEO-VINTED · NOWA OFERTA Z ZAUŁKA (2017)", "„ZABYTEK 2017 — GTX 1080 Ti 11GB, TRZY WENTYLATORY. PŁACZĘ JAK SPRZEDAJĘ.”",
				"Odbiór osobisty w zaułku za CyberBlokiem 4 (Kram „BGA” Ryśka). 150 Kredytów. Bez marudzenia.", tip, Color("171126"), Color("c084fc")))
	if f.neoVintedUnlocked:
		body.add_child(Kit.label(Kit.t("TWOJE OGŁOSZENIA SPRZEDAŻY"), 12, Kit.DIM))
		body.add_child(_ddr4(f))
	body.add_child(Kit.label(Kit.t("RYNEK NEO-VINTED — SPRZĘT I ZAOPATRZENIE"), 12, Kit.DIM))
	if not f.neoVintedUnlocked:
		var none := Kit.panel(Color("11161f"))
		none.add_child(Kit.para("Brak połączenia z rynkiem Neo-Vinted. Najpierw napraw światłowód w piwnicy CyberBloku 4.", 14))
		body.add_child(none)
		return
	var goods := grid(2, 12)
	for item: Dictionary in StoryData.SHOP:
		if item.minAct <= story.state.act:
			goods.add_child(_item(item, f))
	body.add_child(goods)


func _banner(small: String, name_of: String, about: String, act: Button, fill_with: Color, edge: Color) -> PanelContainer:
	var p := Kit.panel(fill_with, edge)
	var line := Kit.row(16)
	p.add_child(line)
	var col := Kit.column(3)
	col.size_flags_horizontal = SIZE_EXPAND_FILL
	col.add_child(Kit.para(small, 12, edge.lightened(0.15), Kit.mono))
	col.add_child(Kit.para(name_of, 15, Color.WHITE, Kit.sans_bold))
	col.add_child(Kit.para(about, 12))
	line.add_child(col)
	act.size_flags_vertical = SIZE_SHRINK_CENTER
	line.add_child(act)
	return p


func _ddr4(f: Dictionary) -> PanelContainer:
	var price := 50 if story.state.stats.gadane >= 4 else 35
	var about := Kit.t("Nie znaleziono jeszcze w kapsule (sprawdź karton pod biurkiem).")
	if f.potatoTradedForDdr4:
		about = Kit.t("Wymieniono u kolekcjonera na przemyconego Organicznego Ziemniaka.")
	elif f.soldDdr4:
		about = Kit.t("Sprzedane kolekcjonerowi za {0} K.", [price])
	elif f.collectedDdr4:
		about = Kit.t("Gotowe do wystawienia (+50 K · premia GADANE 4+) lub wymiany na Organicznego Ziemniaka." if price == 50
				else "Gotowe do wystawienia (+35 K) lub wymiany barterowej na Organicznego Ziemniaka.")
	var p := Kit.panel(Color("121821"))
	var line := Kit.row(12)
	p.add_child(line)
	var col := Kit.column(2)
	col.size_flags_horizontal = SIZE_EXPAND_FILL
	col.add_child(Kit.para("Skrzynka starych pamięci DDR4", 14, Kit.TEXT, Kit.sans_bold))
	var says := Kit.para("", 12)
	says.text = about
	col.add_child(says)
	line.add_child(col)
	var ready: bool = f.collectedDdr4 and not f.soldDdr4
	if ready:
		var swap := Kit.press("Wymień na Ziemniaka", func() -> void:
			_note = "Wymieniono Skrzynkę DDR4 na Organicznego Ziemniaka!"
			story.trade_ddr4(), {"fill": Color("052e2b"), "line": Kit.GREEN, "color": Color("a7f3d0")})
		swap.name = "trade"
		swap.size_flags_vertical = SIZE_SHRINK_CENTER
		line.add_child(swap)
	var sell := Kit.press(Kit.t("Wymieniono") if f.potatoTradedForDdr4 else Kit.t("Sprzedano") if f.soldDdr4 else Kit.t("Wystaw za +{0} K", [price]), func() -> void:
		_note = "Sprzedano Skrzynkę DDR4 za +%d Kredytów!" % price
		story.sell_ddr4(), {"fill": Color("f59e0b"), "line": Color("f59e0b"), "color": Color("0c0a04"), "font": Kit.mono_bold})
	sell.name = "sell"
	sell.disabled = not ready
	sell.size_flags_vertical = SIZE_SHRINK_CENTER
	line.add_child(sell)
	return p


func _item(item: Dictionary, f: Dictionary) -> PanelContainer:
	var price := StoryRules.shop_price(item, f)
	var owned: bool = item.get("once", false) and item.has("purchasedFlag") and f[item.purchasedFlag]
	var healthy: bool = item.id == "tabletka" and not f.nuggetsyDebuff or item.id == "elektrolity" and f.hepDamage <= 0
	var potatoes := 0
	for i: Dictionary in story.state.inventory:
		if i.id == "organic_potato":
			potatoes = i.quantity
	var rich: bool = story.state.stats.kredyty >= price
	var p := Kit.panel(Color("111720"))
	p.size_flags_horizontal = SIZE_EXPAND_FILL
	var col := Kit.column(8)
	p.add_child(col)
	var top := Kit.row(8)
	top.add_child(Kit.para(item.name, 14, Kit.TEXT, Kit.sans_bold))
	top.add_child(Kit.label("%d K" % price, 14, Kit.AMBER))
	col.add_child(top)
	var about := Kit.para(item.description, 12)
	about.size_flags_vertical = SIZE_EXPAND_FILL
	col.add_child(about)
	col.add_child(Kit.para(item.effectLabel, 11, Kit.SKY, Kit.mono))
	var word := Kit.t("Kup ({0} K)", [price])
	if owned:
		word = Kit.t("Zainstalowano")
	elif healthy:
		word = Kit.t("HEP pełny" if item.id == "elektrolity" else "Żołądek stabilny")
	elif not rich:
		word = Kit.t("Za mało kredytów")
	elif item.id == "organic_potato" and potatoes > 0:
		word = Kit.t("Kup kolejnego ({0} K · masz ×{1})", [price, potatoes])
	var b := Kit.press(word.to_upper(), func() -> void:
		_note = "Zrealizowano zakup: %s (%d K)" % [item.name, price]
		story.buy(item.id), {"fill": Color("1a2737"), "line": Color("475569"), "high": 34})
	b.name = "buy_" + item.id
	b.disabled = owned or healthy or not rich
	col.add_child(b)
	return p
