#!/bin/bash
# shot.sh OUT.png [--at=x,y,z] [--night] [--menu] [--wait=s] – a picture of the game (GODOT=… the engine)
o=$(realpath -m "$1"); shift; cd "$(dirname "$0")/.."
timeout 120 xvfb-run -a -s "-screen 0 1920x1080x24" "${GODOT:-godot}" --rendering-driver opengl3 --audio-driver Dummy --path . --resolution "${RES:-1920x1080}" -- --shot="$o" "$@" 2>&1 | grep -E "^shot|ERROR|SCRIPT|SHADER" -A2 | head -20
