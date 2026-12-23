#!/bin/bash
# art/blend.sh script.py [args]  – ALWAYS run Blender scripts through this: 2 at once, 2 threads each, first come first served.
# PRIO=1 art/blend.sh ...  – one extra lane, ONLY for RIG (others wait for the figures).
D=/home/user/skyv/art; run(){ export OMP_NUM_THREADS=2; nice -n $1 taskset -c $2 $D/venv/bin/python "${@:3}"; exit $?; }
if [ "$PRIO" = 1 ]; then exec 9>$D/.slotP; flock 9; run 2 0-3 "$@"; fi
exec 8>$D/.turn; flock 8          # queue: only the first in line looks for a slot
while :; do for s in 1 2; do exec 9>$D/.slot$s; if flock -n 9; then flock -u 8; exec 8>&-; run 8 $((s*2-2)),$((s*2-1)) "$@"; fi; done; sleep 1; done
