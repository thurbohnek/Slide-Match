#!/bin/bash
# wait.sh <n> : until n items are rendered (or ~9 min)
for i in $(seq 1 108); do [ $(grep -v "render  " /home/user/skyv/art/wear/log.txt | grep -c "s$\|DONE") -ge $1 ] && break; sleep 5; done; grep -v "render  " /home/user/skyv/art/wear/log.txt | tail -${2:-30}; date
