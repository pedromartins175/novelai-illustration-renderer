class_name Traits extends RefCounted
## What she comes to be known for on the street: charm, courage, empathy (the 3D game's traits.gd). Each only grows, so much a day and no more;
## it is a few words, never a number: on the card after a shift, over the story (Tab), in one entry of the Lorebook ("<Her name> – known for").

const NEED := [2.0, 8.0, 20.0, 38.0, 60.0]
const A_DAY := 3.0
const WORDS := {
	"charm": ["", "a friendly face", "good company", "someone who lights up a room", "a woman nobody forgets", "the heart of any evening"],
	"courage": ["", "someone who does not scare easily", "someone sure of foot and nerve", "a bold one", "a woman without fear", "the one who comes when you call"],
	"empathy": ["", "a good listener", "a thoughtful soul", "someone you can trust", "someone who sees what others miss", "the one people turn to"]}
const ORDER := ["charm", "courage", "empathy"]

var p := {"charm": 0.0, "courage": 0.0, "empathy": 0.0}
var day := 0
var got := {}


func step(t: String) -> int:
	return NEED.filter(func(x): return float(p[t]) >= x).size()


func word(t: String) -> String:
	return WORDS[t][step(t)]


## True: it grew.
func grow(t: String, much: float, today: int) -> bool:
	if day != today:
		day = today
		got = {}
	var v := minf(A_DAY - float(got.get(t, 0.0)), much)
	if v <= 0.0:
		return false
	got[t] = float(got.get(t, 0.0)) + v
	p[t] = float(p[t]) + v
	return true


func line(her := "her") -> String:
	var ws: Array = ORDER.map(word).filter(func(w): return w != "")
	return "" if ws.is_empty() else "People on Lantern Street know %s as %s." % [her, Work.join(ws)]


func clause(t: String) -> String:
	return "" if word(t) == "" else "On the street she is known as %s." % word(t)
