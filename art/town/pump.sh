#!/bin/bash
cd /home/user/skyv/art/town; while [ -s todo.txt ]; do ../blend.sh worker.py >> logs/w$1.log 2>&1; sleep 1; done
