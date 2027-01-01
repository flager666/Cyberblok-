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
## climbing (1) and diving (−1) in the fight with the mech
var rise := 0.0
## the touch slider's height, 0..1, or −1 when it is not used
var height := -1.0
var fire_held := false
var bomb_pressed := false
## a fresh press or tap: cuts the stage intro short
var skip_intro := false
