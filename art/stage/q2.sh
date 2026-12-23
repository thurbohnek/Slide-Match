#!/bin/bash
cd /home/user/skyv/art/stage
j(){ ../blend.sh "$@" >> shots/q.txt 2>&1; echo "$(date +%T) done $*" >> shots/qdone.txt; }
case $1 in
a) j obj.py snow:1:0 snow:1:1 snow:1:2 snow:2:0 snow:2:1 snow:2:2 doors; j frames.py bunting frost; j frames.py diamonds; j frames.py scallops; j frames.py stitches; j obj.py paint; j frames.py waves; j frames.py chalk; j frames.py leaves;;
b) j obj.py pond:0 bed:0 pond:0:1 pond:1:1 bed:0:1 bed:1:1; j obj.py velvet:h velvet:v star arrow snowcap icons; j frames.py knit; j frames.py crate; j frames.py bricks; j frames.py lights; j frames.py cobbles; j frames.py ridge; j frames.py daisies;;
esac
