class_name Lang
extends RefCounted
## Two languages: the game's texts are written in Polish and are the keys of the English table
## (data/en.json), so `tr("Dalej")` needs nothing in Polish.


static func start() -> void:
	var en := Translation.new()
	en.locale = "en"
	var texts: Dictionary = CyberData.load_json("res://data/en.json")
	for pl: String in texts:
		en.add_message(pl, texts[pl])
	TranslationServer.add_translation(en)
	var system := "pl" if OS.get_locale_language() == "pl" else "en"
	use(CyberRecords.read("settings", "language", system))


static func use(code: String) -> void:
	TranslationServer.set_locale(code)
	CyberRecords.write("settings", "language", code)


static func current() -> String:
	return "pl" if TranslationServer.get_locale().begins_with("pl") else "en"


## 1234567 → "1 234 567" or "1,234,567"
static func number(n: int) -> String:
	var gap := "\u00a0" if current() == "pl" else ","
	var digits := str(absi(n))
	var out := ""
	while digits.length() > 3:
		out = gap + digits.right(3) + out
		digits = digits.left(-3)
	return ("-" if n < 0 else "") + digits + out


## 1.5 → "1,5" in Polish, without a needless ".0"
static func decimal(v: float) -> String:
	var s := str(int(v)) if v == floorf(v) else "%.1f" % v
	return s.replace(".", ",") if current() == "pl" else s
