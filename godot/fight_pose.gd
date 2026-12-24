class_name FightPose
extends RefCounted
## The poses of a fight, made in code: for the small figures, and for a model whose file has no animation of that name.
## A pose is a list of angles (radians), the same for every kind of body:
##   lean forward · twist to its left · fallen back · left arm forward (-), bent, out · right arm the same ·
##   left thigh forward (-), knee · right thigh, knee · head down · roll

const LEAN := 0
const TWIST := 1
const TILT := 2
const LA := 3
const RA := 6
const LT := 9
const RT := 11
const HEAD := 13
const ROLL := 14
const SIZE := 15

const GUARD := [0.14, -0.45, 0.0, -1.05, 1.75, 0.10, -0.75, 2.15, 0.16, -0.42, 0.42, 0.24, 0.42, 0.08, 0.0]
# what a blow looks like: drawn back, and at the moment it lands
const BLOWS := {
	"Fight_Jab_L": [[0.10, -0.15, 0.0, -0.75, 2.25, 0.15, -0.75, 2.2, 0.16, -0.40, 0.45, 0.26, 0.45, 0.05, 0.0],
		[0.24, -0.95, 0.0, -1.52, 0.06, 0.0, -0.70, 2.2, 0.16, -0.62, 0.50, 0.40, 0.30, 0.05, 0.0]],
	"Fight_Jab_R": [[0.10, -0.80, 0.0, -1.0, 1.9, 0.1, -0.45, 2.3, 0.30, -0.42, 0.45, 0.26, 0.45, 0.05, 0.0],
		[0.28, 0.65, 0.0, -0.80, 2.2, 0.16, -1.52, 0.06, 0.0, -0.60, 0.60, 0.48, 0.45, 0.05, 0.0]],
	"Fight_Upper": [[0.45, -0.85, 0.0, -1.0, 1.9, 0.1, 0.25, 1.5, 0.25, -0.80, 1.05, 0.05, 1.05, -0.1, 0.0],
		[-0.10, 0.70, 0.0, -0.60, 2.0, 0.2, -2.35, 0.75, 0.05, -0.28, 0.15, 0.24, 0.12, -0.25, 0.0]],
	"Fight_Kick": [[-0.18, -0.30, 0.0, -0.75, 1.2, 0.75, -0.25, 1.0, 1.05, 0.06, 0.25, -1.45, 2.05, 0.15, 0.0],
		[-0.55, 0.15, 0.0, -0.60, 1.4, 0.45, 0.35, 0.8, 0.55, 0.12, 0.18, -1.68, 0.08, 0.30, 0.0]],
	"Fight_Fly": [[0.30, -0.35, 0.0, -0.9, 1.5, 0.6, -0.3, 1.2, 0.9, -1.20, 1.80, -1.10, 2.10, 0.0, 0.0],
		[-0.62, 0.20, 0.0, -0.45, 1.0, 0.8, 0.45, 0.7, 0.9, -0.55, 1.85, -1.62, 0.05, 0.35, 0.0]],
	"Fight_Spin": [[0.10, -0.60, 0.0, -0.8, 1.3, 0.8, -0.3, 1.1, 0.9, -0.30, 0.50, -0.60, 1.50, 0.1, 0.0],
		[-0.35, 0.40, 0.0, -0.55, 1.1, 0.9, 0.30, 0.7, 1.0, 0.05, 0.30, -1.55, 0.10, 0.2, 0.25]],
	"Fight_Round": [[-0.05, -0.75, 0.0, -0.9, 1.6, 0.4, 0.10, 1.2, 0.8, -0.15, 0.35, 0.10, 1.30, 0.05, 0.0],
		[-0.45, 0.70, 0.0, -0.60, 1.5, 0.5, 0.40, 0.8, 0.7, 0.10, 0.20, -1.90, 0.12, 0.20, -0.22]],
	"Fight_Shove": [[-0.10, 0.0, 0.0, -0.75, 2.25, 0.20, -0.75, 2.25, 0.20, -0.35, 0.50, 0.30, 0.45, 0.0, 0.0],
		[0.42, 0.0, 0.0, -1.50, 0.10, 0.05, -1.50, 0.10, 0.05, -0.85, 0.75, 0.55, 0.20, 0.10, 0.0]],
	"Fight_Hook": [[0.05, -1.05, 0.0, -0.95, 1.7, 0.1, 0.35, 1.15, 1.30, -0.40, 0.50, 0.30, 0.45, 0.0, 0.0],
		[0.28, 0.95, 0.0, -0.60, 2.1, 0.2, -1.40, 0.70, 0.55, -0.60, 0.60, 0.45, 0.35, 0.05, 0.0]],
	"Fight_Straight": [[-0.05, -1.05, 0.0, -1.35, 0.9, 0.0, 0.70, 2.15, 0.30, -0.45, 0.50, 0.30, 0.55, 0.0, 0.0],
		[0.30, 0.75, 0.0, -0.80, 2.2, 0.16, -1.54, 0.04, 0.0, -0.70, 0.65, 0.52, 0.30, 0.05, 0.0]],
}
# the blows with a foot
const FEET := ["Fight_Kick", "Fight_Round", "Fight_Fly", "Fight_Spin"]
# what is held for a while
const HELD := {
	"Fight_Block": [0.24, -0.15, 0.0, -1.55, 2.15, -0.12, -1.45, 2.2, -0.12, -0.55, 0.75, 0.12, 0.75, 0.35, 0.0],
	"Fight_Parry": [0.05, 0.45, 0.0, -1.55, 0.85, 0.75, -0.8, 2.1, 0.2, -0.50, 0.45, 0.35, 0.35, 0.0, 0.0],
	"Fight_Dodge": [0.50, -0.70, 0.0, -0.9, 2.0, 0.2, -0.7, 2.2, 0.2, -1.00, 1.45, 0.10, 1.30, 0.0, 0.18],
	"Fight_Hit_Face": [-0.40, 0.60, 0.0, -0.35, 0.9, 0.6, -0.2, 0.8, 0.7, -0.30, 0.45, 0.40, 0.65, -0.45, 0.14],
	"Fight_Hit_Body": [0.70, -0.10, 0.0, -0.55, 1.9, 0.0, -0.55, 1.95, 0.0, -0.75, 1.0, -0.05, 0.9, 0.45, 0.0],
	"Fight_Dazed": [0.42, 0.10, 0.0, -0.3, 0.5, 0.35, -2.15, 2.25, 0.35, -0.45, 0.75, 0.15, 0.80, 0.55, 0.0],
	"Fight_Talk": [0.02, 0.0, 0.0, -0.75, 1.05, 0.35, -0.55, 0.95, 0.35, -0.08, 0.08, 0.06, 0.08, -0.05, 0.0],
	"Fight_Stand": [0.12, 0.0, 0.0, -0.35, 1.0, 0.15, -0.35, 1.0, 0.15, -0.12, 0.16, 0.06, 0.16, 0.05, 0.0],
	"Fight_Open": [0.95, 0.0, 0.0, -1.15, 0.35, 0.0, -1.15, 0.35, 0.0, -0.95, 1.15, -0.55, 1.05, 0.2, 0.0],
	"Fight_Charge": [0.72, 0.35, 0.0, 0.25, 1.7, 0.35, -0.55, 2.0, 0.10, -0.90, 1.10, 0.30, 0.90, -0.35, 0.0],
	"Fight_Threat": [0.26, -0.55, 0.0, -1.38, 0.30, 0.05, 0.30, 2.05, 0.55, -0.55, 0.40, 0.30, 0.25, 0.15, 0.0],
	"Fight_Alert": [-0.06, 0.0, 0.0, -0.15, 0.55, 0.45, -0.15, 0.55, 0.45, -0.12, 0.10, 0.14, 0.10, -0.12, 0.0],
	"Fight_Limp": [0.42, 0.15, 0.0, -0.55, 1.75, -0.05, 0.05, 0.3, 0.15, -0.1, 0.3, 0.1, 0.1, 0.35, 0.0],
	"Fight_Balance": [-0.30, 0.0, 0.0, -1.6, 0.25, 1.1, -1.6, 0.25, 1.1, -0.30, 0.35, 0.10, 0.45, -0.1, 0.0],
	"Fight_Cower": [0.62, 0.0, 0.0, -1.35, 2.0, -0.05, -1.30, 2.05, -0.05, -1.95, 2.35, -1.80, 2.30, 0.55, 0.0], # (the one he threatens: low, his arms before him…)
	"Fight_Warn": [0.30, 0.10, 0.0, -1.35, 2.0, 0.0, -2.55, 0.35, 0.25, -1.75, 2.15, -1.60, 2.10, -0.1, 0.0],   # (…and an arm up: look out)
	"Fight_Down": [0.0, 0.1, -1.0, -0.6, 0.4, 1.0, -0.3, 0.5, 0.9, -0.25, 0.55, -0.05, 0.15, 0.0, 0.0],
}


static func _mix(a: Array, b: Array, k: float) -> PackedFloat32Array:
	var out := PackedFloat32Array()
	out.resize(SIZE)
	for i in SIZE:
		out[i] = lerpf(float(a[i]), float(b[i]), k)
	return out


## The pose "at" seconds into a move that lands at "hit" and is over at "ln". now: the clock (breathing, swaying);
## tired: 0 → 1 how much it has taken; pace: how fast it walks (minus: backwards), ph: where the step is.
static func of(name: String, at: float, hit: float, ln: float, now: float, tired: float, pace: float, ph: float) -> PackedFloat32Array:
	var p: PackedFloat32Array
	if BLOWS.has(name):
		var back: Array = BLOWS[name][0]
		var land: Array = BLOWS[name][1]
		var snap := minf(0.10, hit * 0.6) # (the blow itself is quick, however long it was drawn back)
		if at < hit - snap:
			p = _mix(GUARD, back, smoothstep(0.0, minf(hit - snap, 0.26), at))
			if hit > 0.3: # (held back: it trembles a little, and draws a little further)
				p[LEAN] -= 0.06 * smoothstep(0.2, hit, at)
				p[ROLL] += sin(now * 34.0) * 0.012
		elif at < hit:
			p = _mix(back, land, pow(clampf((at - hit + snap) / snap, 0.0, 1.0), 0.8))
		else:
			p = _mix(land, GUARD, smoothstep(0.22, 1.0, (at - hit) / maxf(0.05, ln - hit)))
	elif name == "Fight_Down":
		var k := clampf(at / 0.55, 0.0, 1.0)
		p = _mix(HELD["Fight_Hit_Face"], HELD["Fight_Down"], k * k)
	elif HELD.has(name):
		p = _mix(GUARD, HELD[name], 1.0)
		if name in ["Fight_Hit_Face", "Fight_Hit_Body", "Fight_Parry", "Fight_Dodge"]: # (there at once, and out of it again)
			p = _mix(HELD[name], GUARD, smoothstep(0.55, 1.0, at / maxf(0.05, ln)))
		match name:
			"Fight_Talk", "Fight_Stand":
				if name == "Fight_Talk":
					p[LA] += 0.22 * sin(now * 2.1)
					p[RA] += 0.20 * sin(now * 2.7 + 1.0)
				p[LEAN] += 0.02 * sin(now * 2.0)
			"Fight_Open":
				p[LEAN] -= 0.55 * smoothstep(0.3, 1.0, at / maxf(0.05, ln))
			"Fight_Charge":
				if at >= hit: # (he is on his way)
					var s := sin(now * 17.0)
					p[LT] = -0.55 - 0.75 * s
					p[RT] = -0.55 + 0.75 * s
					p[LT + 1] = 0.7 + 0.7 * maxf(0.0, cos(now * 17.0))
					p[RT + 1] = 0.7 + 0.7 * maxf(0.0, -cos(now * 17.0))
				else:
					p[LEAN] += 0.15 * smoothstep(0.0, hit, at)
					p[ROLL] += sin(now * 34.0) * 0.012
			"Fight_Balance":
				for q in [[LA, 0.0], [RA, 1.4]]:
					p[q[0]] = -1.5 + 1.35 * sin(at * 13.0 + float(q[1]))
				p[LEAN] = -0.26 + 0.18 * sin(at * 7.0)
				p[ROLL] = 0.12 * sin(at * 9.0)
				p[RT] = -0.35 + 0.3 * sin(at * 9.0)
			"Fight_Dazed":
				p[ROLL] = 0.10 * sin(now * 4.2)
				p[LEAN] += 0.07 * sin(now * 3.1)
			"Fight_Cower":
				p[LEAN] += 0.012 * sin(now * 23.0)
			"Fight_Warn":
				p[RA] += 0.25 * sin(now * 13.0)
			"Fight_Threat":
				p[LEAN] += 0.07 * sin(now * 2.3)
				p[LA] += 0.16 * maxf(0.0, sin(now * 4.6))
				p[RA + 1] += 0.12 * sin(now * 5.0)
			"Fight_Limp":
				var s := sin(ph)
				p[LT] = -0.1 - 0.45 * s
				p[LT + 1] = 0.25 + 0.55 * maxf(0.0, cos(ph))
				p[RT] = 0.12 + 0.28 * s # (the stiff leg comes after)
				p[ROLL] = 0.10 * s
				p[LEAN] += 0.06 * maxf(0.0, s)
	elif name == "Fight_Run":
		p = _mix(GUARD, GUARD, 0.0)
		var s := sin(ph * 0.62)
		var c := cos(ph * 0.62)
		p[LEAN] = 0.30
		p[TWIST] = 0.12 * s
		p[LT] = -0.35 - 0.85 * s
		p[RT] = -0.35 + 0.85 * s
		p[LT + 1] = 0.45 + 0.95 * maxf(0.0, c)
		p[RT + 1] = 0.45 + 0.95 * maxf(0.0, -c)
		p[LA] = -0.25 + 0.7 * s
		p[RA] = -0.25 - 0.7 * s
		p[LA + 1] = 1.5
		p[RA + 1] = 1.5
	else: # on guard, standing or stepping
		p = _mix(GUARD, GUARD, 0.0)
	if name in ["Fight_Walk", "Fight_Back", "Fight_Idle"]:
		var w := clampf(absf(pace) / 1.2, 0.0, 1.0)
		var s := sin(ph) * signf(pace)
		var c := cos(ph)
		p[LT] += -s * 0.38 * w
		p[RT] += s * 0.38 * w
		p[LT + 1] += maxf(0.0, c) * 0.5 * w
		p[RT + 1] += maxf(0.0, -c) * 0.5 * w
		p[LA] += sin(now * 3.4) * 0.05 # (the fists are never quite still)
		p[RA] += sin(now * 3.4 + 0.8) * 0.05
	if tired > 0.0 and name != "Fight_Down":
		var b := sin(now * 5.2)
		p[LEAN] += (0.26 + 0.06 * b) * tired
		p[HEAD] += 0.18 * tired
		for a in [LA, RA]:
			p[a] += (0.35 + 0.05 * b) * tired * (0.0 if BLOWS.has(name) else 1.0)
		for k in [LT + 1, RT + 1]:
			p[k] += 0.22 * tired
	return p


## How much lower the hips are with these legs (thigh and shin in metres), so that the lower foot stays on the ground.
static func drop(p: PackedFloat32Array, thigh := 0.42, shin := 0.475) -> float:
	var l := thigh * cos(p[LT]) + shin * cos(p[LT] + p[LT + 1])
	var r := thigh * cos(p[RT]) + shin * cos(p[RT] + p[RT + 1])
	return thigh + shin - maxf(l, r)
