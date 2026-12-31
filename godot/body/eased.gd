class_name Eased
extends RefCounted
## Follows a target like a critically damped spring: never a jolt, whatever the target does.

var value := 0.0
var _speed := 0.0
var _rate: float


func _init(rate: float) -> void:
	_rate = rate


func to(target: float, dt: float, rate := -1.0) -> float:
	if rate < 0.0:
		rate = _rate
	var gap := value - target
	var push := _speed + rate * gap
	var decay := exp(-rate * dt)
	_speed = (_speed - rate * push * dt) * decay
	value = target + (gap + push * dt) * decay
	return value


func reset(to_value := 0.0) -> void:
	value = to_value
	_speed = 0.0
