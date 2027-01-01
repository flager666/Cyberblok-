class_name MotionLibrary
extends RefCounted
## The recordings Fagatka's movement is picked from (`characters/fagatka.moves`, written by
## scripts/godot/export-characters.ts). Everything is in leg lengths, seen from her.

const FILE := "res://characters/fagatka.moves"
## Seconds ahead at which the way is compared
const LOOK_AHEAD := [0.2, 0.4, 0.6]
## How much a turn counts as movement (leg lengths for each radian)
const SPIN_IN_LEGS := 0.35
## Groups of four numbers that describe a frame: 0-5 where she will be, 6-11 where she will face,
## 12-14 how the root moves, 15-20 both feet, 21-26 how they move
const GROUPS := 7
## Frames whose ways are boxed in together, so that most of them need not be looked at
const BLOCK := 16

class Take:
	var name: String
	var tag: String
	var start: int
	var end: int
	var stride: int
	## Setting off or stopping
	var changes_pace: bool

static var _loaded: MotionLibrary

var fps: float
var count: int
var bones: PackedStringArray
var parent: PackedInt32Array
var twin: PackedInt32Array
var takes: Array[Take] = []
var scale: PackedFloat32Array
var turns: PackedVector4Array
var hips: PackedVector3Array
var speed: PackedVector3Array
var root: PackedVector3Array
## Left and right after each other
var balls: PackedVector3Array
var shoulders: PackedVector3Array
var down: PackedInt32Array
var stance: PackedInt32Array
var take_of: PackedInt32Array
var features: PackedVector4Array
## Least and most of the first twelve numbers in every block of a take: six in a row
var boxes: PackedVector4Array
## The first box of each take; its blocks start where the search in it does
var box_of: PackedInt32Array


static func get_it() -> MotionLibrary:
	if _loaded == null:
		_loaded = MotionLibrary.new()
	return _loaded


## The take of that name, or null.
func find(name: String) -> Take:
	for t: Take in takes:
		if t.name == name:
			return t
	return null


func _init() -> void:
	var bytes := FileAccess.get_file_as_bytes(FILE)
	var data := 4 + bytes.decode_u32(0)
	var head: Dictionary = JSON.parse_string(bytes.slice(4, data).get_string_from_utf8())
	fps = head.fps
	count = head.count
	bones = PackedStringArray(head.bones)
	parent = PackedInt32Array(head.parent)
	twin = PackedInt32Array(head.twin)
	scale = PackedFloat32Array(head.scale)
	for t: Dictionary in head.takes:
		var take := Take.new()
		take.name = t.name
		take.tag = t.tag
		take.start = t.start
		take.end = t.end
		take.stride = t.stride if t.get("stride") else 0
		take.changes_pace = "_start" in take.name or "_stop" in take.name
		takes.append(take)
	var part := func(name: String) -> PackedByteArray:
		var a: Array = head.arrays[name]
		return bytes.slice(data + int(a[0]), data + int(a[0]) + int(a[1]))
	turns = part.call("turns").to_vector4_array()
	hips = part.call("hips").to_vector3_array()
	speed = part.call("speed").to_vector3_array()
	root = part.call("root").to_vector3_array()
	balls = part.call("balls").to_vector3_array()
	shoulders = part.call("shoulders").to_vector3_array()
	down = part.call("down").to_int32_array()
	stance = part.call("stance").to_int32_array()
	take_of = part.call("take_of").to_int32_array()
	features = part.call("features").to_vector4_array()
	for take: Take in takes:
		box_of.append(boxes.size())
		for from: int in range(take.start + take.stride, take.end, BLOCK):
			for g: int in 3:
				var least := features[from * GROUPS + g]
				var most := least
				for f: int in range(from, mini(from + BLOCK, take.end)):
					least = least.min(features[f * GROUPS + g])
					most = most.max(features[f * GROUPS + g])
				boxes.append(least)
				boxes.append(most)


## The same seen in a mirror.
static func mirrored(from: PackedFloat32Array) -> PackedFloat32Array:
	var out := from.duplicate()
	for k: int in range(0, 12, 2):
		out[k] = -from[k]
	out[12] = -from[12]
	out[14] = -from[14]
	for at: int in [15, 21]:
		for k: int in 2:
			var a: int = at + k * 3
			var b: int = at + 3 - k * 3
			out[a] = -from[b]
			out[a + 1] = from[b + 1]
			out[a + 2] = from[b + 2]
	return out
