class_name Manner
extends RefCounted
## How Fagatka carries herself at this point of the story. Looks only: she is as fast in every one.
##  free: her usual walk · sleepy: just out of bed · wary: places where nobody should see her
##  bold: she knows by now what she is worth


static func of(state: Dictionary) -> StringName:
	if state.flags.nuggetsyDebuff:
		return &"free"  # worn out she has a walk of her own
	if state.act >= 4:
		return &"bold"
	if state.mapId in ["basement", "server_room", "alley", "danek_den"]:
		return &"wary"
	if state.act == 1 and state.mapId == "capsule" and not state.flags.tookJacket:
		return &"sleepy"
	return &"free"
