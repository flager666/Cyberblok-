class_name PowerUpsView
extends Node3D
## Capsules: a gem for weapons and shields, an arrow for speed, a hexagon for one more shield.

const LIMIT := 12
const COLORS := {
	&"vulcan": 0xef4444, &"laser": 0x38bdf8, &"missile": 0x22c55e, &"bomb": 0xfacc15,
	&"speed": 0xf8fafc, &"shield_max": 0x2dd4bf, &"shield": 0xa78bfa,
}


class Capsule:
	var body := Node3D.new()
	var gem: MeshInstance3D
	var arrow: MeshInstance3D
	var hexagon: MeshInstance3D
	var material := StandardMaterial3D.new()


var _capsules: Array[Capsule] = []


func _ready() -> void:
	var ring := TorusMesh.new()
	ring.inner_radius = 0.5
	ring.outer_radius = 0.62
	ring.rings = 24
	ring.ring_segments = 8
	for i in LIMIT:
		var c := Capsule.new()
		c.material.metallic = 0.6
		c.material.roughness = 0.25
		c.material.emission_enabled = true
		c.gem = _part(c, Craft.gem(0.42))
		c.arrow = _part(c, Craft._cone(0.34, 0.78, 3))
		c.arrow.rotation.x = -PI / 2
		c.hexagon = _part(c, Craft._cone(0.42, 0.24, 6, 0.42))
		_part(c, ring)
		c.body.visible = false
		add_child(c.body)
		_capsules.push_back(c)


func _part(c: Capsule, mesh: Mesh) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	m.mesh = mesh
	m.material_override = c.material
	c.body.add_child(m)
	return m


func draw(f: ViewFrame) -> void:
	var w := f.world
	for i in LIMIT:
		var c := _capsules[i]
		c.body.visible = i < w.power_ups.size()
		if not c.body.visible:
			continue
		var p := w.power_ups[i]
		c.body.position = Arena.at(p.x, p.y, f.up(w.player.h) + 0.2)
		c.arrow.visible = p.kind == &"speed"
		c.hexagon.visible = p.kind == &"shield_max"
		c.gem.visible = not c.arrow.visible and not c.hexagon.visible
		# the arrow keeps pointing forward and bobs; the others spin
		c.body.rotation.y = 0.0 if c.arrow.visible else w.elapsed * 3.8
		c.arrow.position.z = sin(w.elapsed * 7) * 0.08
		var hue := Arena.color(COLORS[p.weapon_color if p.kind == &"weapon" else p.kind])
		c.material.albedo_color = hue
		c.material.emission = hue
		c.material.emission_energy_multiplier = 1.1
