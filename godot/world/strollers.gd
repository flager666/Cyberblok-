class_name Strollers
extends StreetWalkers
## The people under the block in the prologue: each walks straight on, and nobody is in their way
## (src/three/prologueStroll.ts).

var _plan: Array


func _init(plan: Array) -> void:
	_plan = plan
	super(plan.size())


func spread(_now: Now, _in_sight := Callable()) -> void:
	for i: int in walkers.size():
		var w := walkers[i]
		var p: Dictionary = _plan[i]
		w.out = true
		w.x = p.x
		w.z = p.z
		w.speed = p.pace
		w.wants = p.pace
		w.go = atan2(p.toX - p.x, p.toZ - p.z)
		w.loco = Locomotion.new(w.go)
		w.loco.mode = Locomotion.MOVE
		w.loco.speed = p.pace
		w.loco.vx = sin(w.go) * p.pace
		w.loco.vz = cos(w.go) * p.pace


func step(dt: float, _now: Now) -> void:
	for w: Walker in walkers:
		w.loco.step(Locomotion.Wish.new(w.go, w.wants), dt)
		w.x += w.loco.vx * dt
		w.z += w.loco.vz * dt
		w.speed = StreetWalkers._far(w.loco.vx, w.loco.vz)
