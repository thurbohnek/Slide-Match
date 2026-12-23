#!/bin/bash
# requeue.sh names... : put sprites at the top of todo and make sure 3 pumps are alive
cd /home/user/skyv/art/town; ( flock 8; printf '%s\n' "$@" | cat - todo.txt > todo.new; mv todo.new todo.txt ) 8>todo.lock
n=$(pgrep -fc "^/bin/bash ./pump.sh"); while [ $n -lt 3 ]; do n=$((n+1)); setsid nohup ./pump.sh $n >/dev/null 2>&1 & done
