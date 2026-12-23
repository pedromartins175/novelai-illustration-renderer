#!/bin/bash
# shot.sh OUT.png [game arguments] – a picture of the game. DRIVER=vulkan (as on the player's PC, slow) or opengl3 (quick, other colours).
#   shot.sh /tmp/a.png --pos=78,40 --look=0,0.4,5 --mood=day              the street (x,z; look: turn, tilt, distance)
#   DRIVER=vulkan shot.sh /tmp/b.png --zone=mart --pos=6,7.4 --look=0,0.45,4.5 --mood=night --wait=6
#   PACK=LivingMap3D.exe shot.sh …                                        a published version instead of the source
G="$(cd "$(dirname "$0")/../../godot" && pwd)"; o=$(realpath -m "$1"); shift
src=(--path "$G"); [ -n "$PACK" ] && src=(--main-pack "$(realpath "$PACK")")
timeout 280 xvfb-run -a -s "-screen 0 1600x900x24" "${GODOT:-godot}" --rendering-driver "${DRIVER:-opengl3}" "${src[@]}" --resolution "${RES:-1280x720}" -- --native --quiet --shot="$o" "$@" 2>&1 | grep -E "^shot|SCRIPT|SHADER" -A2 | head -12
