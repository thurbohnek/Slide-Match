#!/bin/bash
cd /home/user/skyv/art/stage; ../blend.sh "$@" >> shots/q.txt 2>&1; echo "$(date +%T) done $*" >> shots/qdone.txt
