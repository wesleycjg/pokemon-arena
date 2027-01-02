extends RefCounted
## One presentation clock; no changes to authoritative rules or cue duration.
const CONTACT = ["impact","slash","kick","bite"]
static func is_contact(cue: Dictionary) -> bool:
	return str(cue.get("profile",{}).get("family","impact")) in CONTACT
static func impact(cue: Dictionary) -> float:
	return 0.48 if is_contact(cue) else 0.38
static func release(_cue: Dictionary) -> float:
	return 0.16
static func approach(p: float) -> float:
	if p<0.16: return -0.035*sin(p/0.16*PI)
	if p<0.48: return smoothstep(0.16,0.48,p)
	if p<0.54: return 1.0
	return 1.0-smoothstep(0.54,0.92,p)
static func recoil(p: float, hit: float) -> float:
	if p<hit: return 0.0
	var age = (p-hit)/(1.0-hit)
	# Quick displacement, a smaller second stagger, then a controlled recovery.
	return (1.0-exp(-age*45.0))*exp(-age*6.5)*(0.86+0.14*cos(age*42.0))
static func damaged(cue: Dictionary) -> bool:
	return cue.get("knockedOut",false) or float(cue.get("damage",0) if cue.get("damage")!=null else 0)>0
