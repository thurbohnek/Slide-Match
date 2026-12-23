#!/bin/bash
# one job after the other
cd /home/user/skyv/art/stage
j(){ ../blend.sh "$@" >> shots/q.txt 2>&1; echo "$(date +%T) done $*" >> shots/qdone.txt; }
j obj.py pond:0 bed:0 snow:1:0 snow:2:0 badge:1 badge:2 door:l
j cells.py
j obj.py paint:2:0 lock hammer icon:postman pond:1 bed:1
