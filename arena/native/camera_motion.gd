extends RefCounted
## Persistent, critically damped position and focus. Cue changes update goals;
## they never reset the camera's position or velocity.
var position = Vector3.ZERO
var focus = Vector3.ZERO
var velocity = Vector3.ZERO
var focus_velocity = Vector3.ZERO
var initialized = false
const RESPONSE = 10.0

func reset(at: Vector3, looking_at: Vector3):
	position = at
	focus = looking_at
	velocity = Vector3.ZERO
	focus_velocity = Vector3.ZERO
	initialized = true

func spring(value: Vector3, speed: Vector3, goal: Vector3, delta: float) -> Array:
	# Exact solution for a stationary target: consistent at 30, 60 and 120 Hz.
	var offset = value-goal
	var impulse = speed+offset*RESPONSE
	var decay = exp(-RESPONSE*delta)
	return [goal+(offset+impulse*delta)*decay,(speed-impulse*RESPONSE*delta)*decay]

func advance(at: Vector3, looking_at: Vector3, delta: float, still=false):
	if not initialized or still:
		reset(at,looking_at)
		return
	# A resumed/suspended renderer must not use a long frame to teleport.
	var step = clampf(delta,0.0,0.05)
	var travel = spring(position,velocity,at,step)
	var aim = spring(focus,focus_velocity,looking_at,step)
	var displacement: Vector3 = travel[0]-position
	position += displacement.limit_length(8.5*step)
	velocity = (travel[1] as Vector3).limit_length(8.5)
	focus = aim[0]
	focus_velocity = aim[1]
