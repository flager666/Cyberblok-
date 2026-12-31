class_name Rig
extends RefCounted
## Which bone is which: the numbers of the bones the body code works with. All people share one skeleton.

class Half:
	var thigh: int
	var calf: int
	var foot: int
	var toe: int
	var clavicle: int
	var upper: int
	var fore: int
	var hand: int
	## Index first, little finger last; three joints each
	var fingers: Array[PackedInt32Array] = []
	var thumb: PackedInt32Array

var hips: int
var spine: PackedInt32Array
var neck: PackedInt32Array
var head: int
var left: Half
var right: Half


func _init(pose: BonePose) -> void:
	head = pose.find("Head")
	left = _side(pose, "L_")
	right = _side(pose, "R_")
	hips = pose.find("Hip")
	# From the hips to the head: what also carries the arms is the spine, the rest the neck
	var arms := {}
	var b := pose.parent[left.upper]
	while b != hips:
		arms[b] = true
		b = pose.parent[b]
	b = pose.parent[head]
	while b != hips:
		if arms.has(b):
			spine.insert(0, b)
		else:
			neck.insert(0, b)
		b = pose.parent[b]


func _side(pose: BonePose, prefix: String) -> Half:
	var s := Half.new()
	s.thigh = pose.find(prefix + "Thigh")
	s.calf = pose.find(prefix + "Calf")
	s.foot = pose.find(prefix + "Foot")
	s.toe = pose.find(prefix + "ToeBase")
	s.clavicle = pose.find(prefix + "Clavicle")
	s.upper = pose.find(prefix + "Upperarm")
	s.fore = pose.find(prefix + "Forearm")
	s.hand = pose.find(prefix + "Hand")
	for finger: String in ["Index", "Mid", "Ring", "Pinky", "Thumb"]:
		var chain := PackedInt32Array()
		for i: int in range(1, 4):
			chain.append(pose.find("%s%s%d" % [prefix, finger, i]))
		if finger == "Thumb":
			s.thumb = chain
		else:
			s.fingers.append(chain)
	return s


## Everything but fingers, face and the small bones that spread a twist.
func main_bones() -> PackedInt32Array:
	var all := PackedInt32Array([0, hips, head])
	all.append_array(spine)
	all.append_array(neck)
	for s: Half in [left, right]:
		all.append_array([s.thigh, s.calf, s.foot, s.toe, s.clavicle, s.upper, s.fore, s.hand])
	return all
