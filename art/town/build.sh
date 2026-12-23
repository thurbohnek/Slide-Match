#!/bin/bash
cd /home/user/skyv; V=art/venv/bin/python; $V art/town/post.py && for p in town townn towng; do $V art/pack.py $p --q ${1:-84}; done
