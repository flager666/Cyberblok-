class_name Craft
extends Node3D
## One enemy to look at: its model, a gun that traverses on its own, engine flames, and the ways its
## hull lights up. The models come ready for the arena (nose to +Z, scaled) from
## scripts/godot/export-models.mjs, so changing a file in `models/` changes the enemy.

const EMBER := Color(1.0, 0.353, 0.122)

## model, flame colour, flame radius and length
const MODELS := {
	&"scout": ["shmup_scout", 0xf97316, 0.13, 0.65],
	&"carrier": ["shmup_carrier", 0xfde047, 0.12, 0.7],
	&"interceptor": ["shmup_interceptor", 0xe879f9, 0.13, 0.95],
	&"heavy": ["shmup_heavy", 0xf97316, 0.15, 1.0],
	&"turret": ["shmup_turret"],
	&"bunker": ["shmup_bunker"],
	&"battery": ["shmup_battery"],
	&"cruiser": ["shmup_cruiser", 0x86efac, 0.14, 0.95],
	&"guardian": ["shmup_guardian"],
	&"hunter": ["shmup_hunter", 0x38bdf8, 0.24, 1.8],
}
## Red lights on the hull repainted: green tanks and violet turrets in stage 1, violet batteries.
const REPAINT := {
	&"turret_green": "res://models/shmup_turret_color_green.jpg",
	&"bunker_purple": "res://models/shmup_bunker_color_purple.jpg",
	&"battery_purple": "res://models/shmup_battery_color_purple.jpg",
}
## Small craft whose painted lights shine, to stand out from the grey deck.
const LIGHTS := {
	&"scout": "res://models/shmup_scout_glow.jpg",
	&"carrier": "res://models/shmup_carrier_glow.jpg",
}
## guardians brighten in their own colour when hit: a white flash would hide them all the time
const OWN_FLASH := {&"guardian": 0x22d3ee, &"hunter": 0x38bdf8}

var kind: StringName
var gun: Node3D
var jets: Array[Jet] = []

# flight measured from frame to frame, for the heading and the bank
var primed := false
var last := Vector2.ZERO
var velocity := Vector2.ZERO
var heading := 0.0
var roll := 0.0

var _materials: Array[StandardMaterial3D] = []
var _base: Array[Color] = []
var _glowing: Array[Color] = []


func _init(enemy_kind: StringName, model: StringName, repaint := &"") -> void:
	kind = enemy_kind
	var spec: Array = MODELS[model]
	var scene: PackedScene = load("res://models/%s.gltf" % spec[0])
	var body := scene.instantiate()
	add_child(body)
	gun = body.find_child("Gun", true, false)
	_own_materials(body, repaint)
	if LIGHTS.has(model):
		for m in _materials:
			m.emission_texture = load(LIGHTS[model])
			m.emission_operator = BaseMaterial3D.EMISSION_OP_ADD
	if spec.size() > 1:
		for nozzle in body.find_children("Nozzle*", "Node3D", true, false):
			var jet := Jet.new(spec[2], spec[3], Arena.color(spec[1]))
			jet.rotation.y = PI
			nozzle.add_child(jet)
			jets.push_back(jet)
	for m in _materials:
		_base.push_back(m.albedo_color)
		_glowing.push_back(m.emission if m.emission_enabled else Color.BLACK)
		m.emission_enabled = true


## Every craft gets materials of its own: it flashes and chars alone.
func _own_materials(body: Node, repaint: StringName) -> void:
	var copies := {}
	for m: MeshInstance3D in body.find_children("*", "MeshInstance3D", true, false):
		for i in m.mesh.get_surface_count():
			var from := m.get_active_material(i) as StandardMaterial3D
			if not copies.has(from):
				var copy: StandardMaterial3D = from.duplicate()
				if repaint != &"":
					copy.albedo_texture = load(REPAINT[repaint])
				copies[from] = copy
				_materials.push_back(copy)
			m.set_surface_override_material(i, copies[from])


## 0..1: just been hit.
func flash(on: bool) -> void:
	var own: int = OWN_FLASH.get(kind, 0)
	for i in _materials.size():
		if on and own:
			_materials[i].emission = Arena.color(own)
			_materials[i].emission_energy_multiplier = 0.55
		elif on:
			_materials[i].emission = Color.WHITE
			_materials[i].emission_energy_multiplier = 0.65
		else:
			_materials[i].emission = _glowing[i]
			_materials[i].emission_energy_multiplier = 1.6


## A wreck: the hull darkens to char while an ember glow dies down.
func burn(heat: float, char_share: float) -> void:
	for i in _materials.size():
		_materials[i].albedo_color = _base[i].darkened(0.6 * clampf(char_share, 0, 1))
		_materials[i].emission = EMBER
		_materials[i].emission_energy_multiplier = maxf(0.0, heat) * 1.2


func reset() -> void:
	primed = false
	heading = 0.0
	roll = 0.0
	transform = Transform3D.IDENTITY
	visible = true
	for i in _materials.size():
		_materials[i].albedo_color = _base[i]
	flash(false)
	for j in jets:
		j.throttle = 1.0


# --- Shapes that capsules and hazards are made of ------------------------------------------------

static func _box(x: float, y: float, z: float) -> BoxMesh:
	var b := BoxMesh.new()
	b.size = Vector3(x, y, z)
	return b


static func _cone(radius: float, height: float, sides: int, top := 0.0) -> CylinderMesh:
	var c := CylinderMesh.new()
	c.bottom_radius = radius
	c.top_radius = top
	c.height = height
	c.radial_segments = sides
	c.rings = 0
	return c


## An eight-sided gem.
static func gem(radius: float) -> SphereMesh:
	var s := SphereMesh.new()
	s.radius = radius
	s.height = radius * 2
	s.radial_segments = 4
	s.rings = 1
	return s
