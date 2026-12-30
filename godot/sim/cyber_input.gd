class_name CyberInput
extends RefCounted
## What the player holds and presses during one step.

var up := false
var down := false
var left := false
var right := false
## stick or touch, −1..1
var move_x := 0.0
var move_y := 0.0
var fire_held := false
var bomb_pressed := false
## a fresh press or tap: cuts the stage intro short
var skip_intro := false
