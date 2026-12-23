#!/bin/bash
# alone.sh <logs folder> [suite…] – run.sh in a net, a process list and a save folder of its own (root only): several agents can test at the same time
D=$1; shift; mkdir -p "$D/data"; T="$(cd "$(dirname "$0")" && pwd)"
export LOGS=$D XDG_DATA_HOME=$D/data
exec unshare -n -p -f --kill-child --mount-proc bash -c 'python3 -c "
import fcntl,socket,struct
s=socket.socket(); fcntl.ioctl(s,0x8914,struct.pack(\"16sh\",b\"lo\",0x1|0x40))"; exec "$0" "$@"' "$T/run.sh" "$@"
