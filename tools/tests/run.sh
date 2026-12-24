#!/bin/bash
# run.sh [suite…] – the game window played by script, with a NovelAI that is not there. One at a time: they share port 47811.
# GODOT=/path/to/godot (4.5.1); Chrome at $CHROME; logs in /tmp/lantern-tests
cd "$(dirname "$0")"; export GODOT=${GODOT:-godot}; L=${LOGS:-/tmp/lantern-tests}; mkdir -p $L
[ $# = 0 ] && set -- gnative gturn gpk gresc gcourse gday gwork gknown groam gbond gbondfull gdate gdate2 gdatefull gtrait gfight gride gsave gpace gsound
exec 9>$L/lock; flock -n 9 || { echo "another run is on"; exit 1; }
E=$(mktemp -d); python3 -m http.server 8765 --directory "$E" >/dev/null 2>&1 9>&- & H=$!; trap 'kill $H' EXIT; sleep 1; bad=0
for t in "$@"; do
	timeout 560 node $t.js > $L/$t.log 2>&1 9>&-; r=$?
	n=$(grep -c '^PASS' $L/$t.log); f=$(grep -c '^FAIL' $L/$t.log); echo "$t: $n passed, $f failed (exit $r)"
	grep -E '^FAIL|Error' $L/$t.log | cut -c1-250; { [ $r != 0 ] || [ $f != 0 ] || [ $n = 0 ]; } && bad=1
	pkill -f -- "--headless --path $(cd ../.. && pwd)/godot -- --test"; sleep 1
done
exit $bad
