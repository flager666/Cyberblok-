class_name Arena
extends RefCounted
## From the rules' pixels to the scene: the arena is centred on the origin, x to the right, z down
## the screen, and everything flies at PLAY_Y above it.

const SCALE := 1.0 / 34.0
## the field the game is played on (Cyber._new_world asks for it)
const WIDTH := CyberWorld.WIDE
const W := WIDTH * SCALE
const D := CyberWorld.HEIGHT * SCALE
const PLAY_Y := 0.35
## top of the deck seen from above; the views from behind the ship raise it by LOW_LIFT
const FLOOR_Y := -4.2
const LOW_LIFT := 3.2


static func x(px: float) -> float:
	return (px - WIDTH / 2) * SCALE


static func z(py: float) -> float:
	return (py - CyberWorld.HEIGHT / 2) * SCALE


static func at(px: float, py: float, height := PLAY_Y) -> Vector3:
	return Vector3(x(px), height, z(py))


## Frame-rate independent share of the way to go at `rate` per second.
static func ease_by(rate: float, dt: float) -> float:
	return 1.0 - exp(-rate * dt)


static func color(hex: int) -> Color:
	return Color.hex((hex << 8) | 0xff)
