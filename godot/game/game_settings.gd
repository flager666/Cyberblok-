class_name GameSettings
extends RefCounted
## What the player has set for the whole game, kept between runs next to the cyberspace settings.

static var brightness := 1.0
## Film shots in talks
static var shots := true
static var voice := true
static var muted := false
static var volume := 0.8
## Stick and buttons on the screen
static var touch := false
static var calm := false
## Lines go on by themselves
static var auto := false


static func start() -> void:
	brightness = CyberRecords.read("settings", "brightness", 1.0)
	shots = CyberRecords.read("settings", "shots", true)
	voice = CyberRecords.read("settings", "voice", true)
	muted = CyberRecords.read("settings", "muted", false)
	volume = CyberRecords.read("settings", "volume", 0.8)
	touch = CyberRecords.read("settings", "touch", OS.has_feature("mobile"))
	calm = CyberRecords.read("settings", "calm", false)
	auto = CyberRecords.read("settings", "auto", false)
	Kit.touch = touch


static func value(key: String) -> Variant:
	return (GameSettings as GDScript).get(key)


static func put(key: String, value: Variant) -> void:
	(GameSettings as GDScript).set(key, value)
	CyberRecords.write("settings", key, value)
	Kit.touch = touch
