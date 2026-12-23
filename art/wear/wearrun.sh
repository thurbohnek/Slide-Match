#!/bin/bash
# go.sh script items... : render in chunks through the queue, log to wear/log.txt
set -f; cd /home/user/skyv/art; s=$1; shift; for i in "$@"; do ./blend.sh wear/$s.py $i 2>&1 | grep --line-buffered -v "^Fra\|^Saved\|^ Time\|^Time\|^$\|^Read\|render  " >> wear/log.txt; done; echo "DONE $s $*" >> wear/log.txt
