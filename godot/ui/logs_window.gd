class_name LogsWindow
extends GameWindow
## Kondzio's archive: three entries to read before the answer.

signal done

const VIOLET := Color("a78bfa")
const ENTRIES := [
	["clash_2020", "2020-04-12", "CLASH_ROYALE_MATCH_01 // FIFI_BRIDGE",
		"Inkubator relacji: Kreatywny (Fagatka) + Pragmatyk (Flager) + Wizjoner (Kondzio)",
		"Pierwsze uruchomienie Clash Royale, poznanie Fifiego (przewidywany sukces relacji: 94.2%) oraz pierwszy montaż „Twierdzy Krzyżowiec” dla Kondzia. To nie był losowy matchmaking — algorytm zmapował Wasze profile dekadę temu."],
	["pred_2031", "2031-07-15 [WPIS Z JUTRA]", "BUFOR_ROUTERA_SEKTOR_-2 // SCENARIUSZ_B",
		"Fagatka podejmuje decyzję o współpracy (Predykcja zapisana dzień wcześniej)",
		"Log wygenerowany z datą jutrzejszą w lokalnym routerze piwnicznym. „Mieliśmy też scenariusz B, na wypadek gdybyś odmówił, ale on zakładał... cóż, brak tlenu w twoim sektorze. Cieszę się, że jesteś racjonalny.”"],
	["paulina_404", "2031-07-14 06:55:00 [ZA 12 MINUT]", "ANOMALIA_404 // PAULINA (BIOLOGICAL GLITCH)",
		"Zdarzenie: Akceptacja warunków. Status: Zgodny z planem. Uwaga: Monitorować anomalie typu: Paulina",
		"Jedyny rekord z błędem śledzenia (OFFLINE w martwej strefie). Prawdziwa ziemia i słońce zamiast hydroponiki pod fioletowymi LED-ami są dla systemu czystym szumem — sałata nie ma adresu MAC i nie wymaga aktualizacji sterowników."],
]

var _read := {}


func _init(s: Story) -> void:
	super(s)
	wide = 672
	whole = false
	sheet.set_meta(&"line", Color("7c3aed"))


func fill() -> void:
	title([["HOLOGRAM KONDZIA", VIOLET], ["·", VIOLET], ["ARCHIWUM PREDYKCYJNE", VIOLET]], "KLIKNIJ 3 PODŚWIETLONE WPISY W LOGACH", "")
	for e: Array in ENTRIES:
		body.add_child(_entry(e))
	foot.add_child(rule())
	foot.add_child(Kit.gap(12))
	var line := Kit.row(12)
	var count := Kit.label("%s %d / %d" % [Kit.t("ZBADANE REKORDY:"), _read.size(), ENTRIES.size()], 12, Kit.DIM)
	count.size_flags_horizontal = SIZE_EXPAND_FILL
	line.add_child(count)
	var go := Kit.main_button("Zamknij logi i odpowiedz", func() -> void: done.emit(), 18, VIOLET)
	go.name = "go"
	go.disabled = _read.size() < ENTRIES.size()
	line.add_child(go)
	foot.add_child(line)


func _entry(e: Array) -> Button:
	var known: bool = _read.has(e[0])
	var b := Kit.press("", tap(func() -> void:
		_read[e[0]] = true
		redraw()), {"fill": Color("141326") if known else Color("10121d"), "line": VIOLET if known else Kit.LINE})
	b.name = "log_" + e[0]
	b.size_flags_horizontal = SIZE_EXPAND_FILL
	var col := Kit.column(4)
	var top := Kit.row(8)
	var what := Kit.mixed([[e[1], Color("c4b5fd")], ["·", Color("c4b5fd")], [e[2], Color("c4b5fd")]], 11)
	what.size_flags_horizontal = SIZE_EXPAND_FILL
	top.add_child(what)
	top.add_child(Kit.label(Kit.t("ODCZYTANO" if known else "KLIKNIJ ABY ODSZYFROWAĆ"), 11, Kit.GREEN if known else Kit.AMBER))
	col.add_child(top)
	col.add_child(Kit.para(e[3], 14, Color.WHITE, Kit.sans_bold))
	if known:
		col.add_child(Kit.para(e[4], 12, Color("cbd5e1")))
	hug(b, col, 12)
	return b


## A button as high as what is written on it.
static func hug(b: Button, inside: Control, pad: float) -> void:
	inside.position = Vector2(pad, pad)
	b.add_child(inside)
	pass_clicks(inside)
	b.resized.connect(func() -> void: inside.size.x = b.size.x - pad * 2)
	inside.minimum_size_changed.connect(func() -> void:
		b.custom_minimum_size.y = maxf(44, inside.get_combined_minimum_size().y + pad * 2)
		inside.size.y = 0)


static func pass_clicks(c: Control) -> void:
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for child in c.get_children():
		if child is Control:
			pass_clicks(child)
