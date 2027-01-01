class_name CyberRecords
extends RefCounted
## What the player keeps between flights, on this device only.

const DIFFICULTY_LABELS := {
	&"easy": ["ŁATWY", "Słabsi wrogowie, wolniejsze pociski, +1 tarcza"],
	&"normal": ["NORMALNY", "Walka tak, jak ją zaplanowano"],
	&"hard": ["TRUDNY", "Twardsi i szybsi wrogowie, wynik ×1,5"],
}

static var path := "user://cyber.cfg"


## Losses decide the grade: every lost ship and every retry costs points, a long kill chain earns up
## to 10 back. S needs a clean flight, a single retry already rules out an A.
static func points(r: CyberWorld.Run) -> float:
	return 90.0 + minf(10.0, r.best_combo / 3.0) - r.ships_lost * 8.0 - r.retries * 10.0


static func grade(r: CyberWorld.Run) -> String:
	var p := points(r)
	return "S" if p >= 95 else "A" if p >= 75 else "B" if p >= 50 else "C"


static func _config() -> ConfigFile:
	var cfg := ConfigFile.new()
	cfg.load(path)
	return cfg


static func read(section: String, key: String, fallback: Variant) -> Variant:
	return _config().get_value(section, key, fallback)


static func write(section: String, key: String, value: Variant) -> void:
	var cfg := _config()
	cfg.set_value(section, key, value)
	cfg.save(path)


## where this version keeps its records: on the wider field there is more to shoot, so scores made on
## the old one stay apart under "records"
const RECORDS := "records_wide"


## The best flight on a difficulty: [score, grade], or [0, ""].
static func best(level: StringName) -> Array:
	var r: Variant = read(RECORDS, level, [0, ""])
	return r if r is Array and r.size() == 2 else [0, ""]


## Stores a finished flight when it beats the record of the easiest level used on the way.
## Returns the score to beat before it.
static func submit(run: CyberWorld.Run, score: int) -> int:
	var previous: int = best(run.easiest)[0]
	if score > previous:
		write(RECORDS, run.easiest, [score, grade(run)])
	return previous
