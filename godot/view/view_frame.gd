class_name ViewFrame
extends RefCounted
## What the drawing parts need to know about the frame they are drawing.

var world: CyberWorld
## seconds since the last frame, 0 while paused
var dt := 0.0
## under 1 while time runs slowly for the eye (WITEK's transformation)
var time_scale := 1.0
## 0 seen from above, 1 from behind the ship
var low := 0.0
var camera: Camera3D
## where the camera of the chosen view stands, without shakes and cinematics
var camera_from := Vector3(0, 27.5, 7.6)
## top of the deck right now
var floor_y := Arena.FLOOR_Y
## 0..1 how far the fight has gone over to the one where heights count (WITEK's mech)
var rise := 0.0
## how far his mech stands up for the camera (radians)
var stand := 0.0
var in_cockpit := false
## 0..1 how far the camera has gone over to WITEK's transformation
var cinematic := 0.0
## 0..1 how far WITEK's mech has come down on its feet, and where a point on it then is
var boss_stand := 0.0
var boss_stand_point := Callable()


## Where `h` of the rules (px above the deck) is in the scene.
func up(h: float) -> float:
	return lerpf(Arena.PLAY_Y, floor_y + h * Arena.SCALE, rise)
