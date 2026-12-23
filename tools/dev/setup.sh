#!/bin/bash
# What a new Linux machine needs to test the game: Godot 4.5.1 in $1 (or ~/godot), and Python's packages. Prints the line to set GODOT.
D=${1:-$HOME/godot}; mkdir -p "$D"; V=4.5.1-stable
[ -x "$D/godot" ] || { curl -sSfL -o "$D/g.zip" "https://github.com/godotengine/godot/releases/download/$V/Godot_v${V}_linux.x86_64.zip" && unzip -qo "$D/g.zip" -d "$D" && mv "$D/Godot_v${V}_linux.x86_64" "$D/godot" && rm "$D/g.zip"; } || exit 1
python3 -c "import bpy, cairocffi, PIL" 2>/dev/null || pip install --break-system-packages -q bpy cairocffi pillow numpy
R="$(cd "$(dirname "$0")/../.." && pwd)"; timeout 600 "$D/godot" --headless --path "$R/godot" --import >/dev/null 2>&1
for c in xvfb-run node google-chrome; do command -v $c >/dev/null || echo "missing: $c"; done
echo "export GODOT=$D/godot"
