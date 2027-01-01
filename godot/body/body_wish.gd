class_name BodyWish
extends RefCounted
## All that Fagatka's body has to know about one frame. An angle that is not there is NAN.

var loco: Locomotion
## Speed over the ground, tiles/s
var speed := 0.0
## Direction of the movement input as a yaw, and the speed it asks for
var go := NAN
var target_speed := 0.0
## Somebody she turns to while she stands, and whether she does it quickly
var face := NAN
var quick := false
## Where the camera looks (yaw, pitch with + down); NAN when the view does not follow her
var look := Vector2(NAN, 0)
var tired := false
var manner := &"free"
## Something solid holds her back, whatever the input asks for
var held := false
## Her hand on a thing, and the recorded bend that takes it down to one that lies low
var reach: Reach
var bend: Bend
## Hands against a wall, how she carries herself, and her hips off their place
var brace: Array[Reach] = []
var posture: Posture
var sway: Sway
## A recording that has part of her trunk and arms while she catches her balance; null for none
var thrown: Thrown
## Something she looks at, whatever else goes on, and how much (0..1)
var watch := Vector3.ZERO
var watch_weight := 0.0
## A gesture or a scene drives head and trunk
var head_busy := false


## A hand on a thing.
class Reach:
	## 1: left hand, -1: right hand
	var side := -1
	## Where the hand touches (world); `on_top`: from above
	var point := Vector3.ZERO
	var on_top := false
	## press (a fingertip), grip (round a handle) or flat
	var grip := &"press"
	## 0: the arm does what it did, 1: the hand is there
	var weight := 0.0
	## Laid flat: straight into the surface, where that is known
	var into := Vector3.ZERO
	## Holding an upright pole she carries: thumb up, the trunk has no part in it
	var pole := false


## A recorded bend that takes a hand down to a thing and up again.
class Bend:
	var take := "pick_up"
	var side := -1
	## How much of the way down, then up, is over
	var down := 0.0
	var up := 0.0
	## Where her wrist is when she has the thing, and how far from the shoulder it may be
	var wrist := Vector3.ZERO
	var arm := 0.0


## How she carries herself on top of any motion (radians).
class Posture:
	var stoop := 0.0
	var nod := 0.0
	## Chest and shoulders round and over to a side (+ to her left)
	var turn := 0.0
	var tilt := 0.0
	var shrug := 0.0
	## Arms kept close with the hands up a little, and held out for balance (0..1)
	var guard := 0.0
	var wide := 0.0
	## Hips lower (leg lengths)
	var crouch := 0.0


## A take that has part of her trunk, head and arms.
class Thrown:
	var take := ""
	## Seconds into it, and how much of it is seen (0..1)
	var at := 0.0
	var much := 0.0
	var mirror := false


## How far the hips are off their place, and where one foot is set down to catch her (tiles, world).
class Sway:
	var x := 0.0
	var z := 0.0
	var catches := false
	var foot := Vector2.ZERO
