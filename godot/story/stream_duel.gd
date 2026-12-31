class_name StreamDuel
extends RefCounted
## The live audit of Act III: four callers, a few questions each.

## A caller is won once their resistance is at or below this.
const PIONIZE_AT := 25

var state: Dictionary
var caller := 0
var turn := 0
var julkizacja: int
var engagement: int
## Results of the finished calls
var outcomes: Array[Dictionary] = []
## Whether the current call has ended
var settled := false


func _init(story_state: Dictionary) -> void:
	state = story_state
	var hot := overheats()
	engagement = 55 if hot else 65
	julkizacja = mini(100, caller_now().initialJulkizacja + (10 if hot else 0))


func overheats() -> bool:
	return state.flags.gpuOverheatingFault and state.flags.gpuOutcome == "mounted"


func caller_now() -> Dictionary:
	return StoryData.STREAM_CALLERS[caller]


func turn_now() -> Dictionary:
	return caller_now().turns[turn]


func options() -> Array:
	return turn_now().options


## Answers with an option; returns what StoryRules.stream_answer() says about it.
func answer(option: Dictionary, dice := []) -> Dictionary:
	var res := StoryRules.stream_answer(option, julkizacja, engagement, state, dice)
	engagement = res.engagement
	julkizacja = res.julkizacja
	if not (res.instantFail or julkizacja <= 0 or julkizacja >= 100 or turn >= caller_now().turns.size() - 1):
		turn += 1
		return res
	var won: bool = not res.instantFail and julkizacja <= PIONIZE_AT
	julkizacja = 0 if won else maxi(40, julkizacja)
	settled = true
	var who := caller_now()
	var payout: int = who.baseReward if won else 0
	outcomes.append({
		"callerId": who.id, "callerHandle": who.handle, "callerSector": who.sector, "topic": who.topic,
		"pionized": won, "finalJulkizacja": julkizacja, "payout": payout,
		"summaryNote": "Spionizowano na żywo (+%d K)" % payout if won else
				"Widz zerwał połączenie / kompromitacja na antenie (0 K)" if res.instantFail else
				"Nie zbito Julkizacji widza — brak wpłaty (0 K)",
	})
	return res


## Goes on to the next caller; false when that was the last one.
func next_caller() -> bool:
	if caller + 1 >= StoryData.STREAM_CALLERS.size():
		return false
	caller += 1
	turn = 0
	settled = false
	julkizacja = caller_now().initialJulkizacja
	return true


func summary() -> Dictionary:
	return StoryRules.stream_summary(outcomes, engagement, state.flags)
