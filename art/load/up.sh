#!/bin/sh
# starts the test servers of art/load and notes their own process numbers
for x in "8821 art/load/before" "8812 art/load/before" "8822 game" "8796 game" "8823 game.v11-backup" "8798 game.v11-backup"; do set -- $x; curl -s -m2 -o /dev/null localhost:$1/ || { nohup node /home/user/skyv/art/load/srv.mjs $1 /home/user/skyv/$2 >/dev/null 2>&1 & echo $! >> /tmp/claude-0/s/784372650524/scratchpad/load.pids; }; done
