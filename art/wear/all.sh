#!/bin/bash
# first what does not depend on the head: badges, rings, crate, cloud, umbrella, balloon, snowman
cd /home/user/skyv/art; W=wear/wearrun.sh
( $W sp "sp.* ring baton crate cloud rain whis grip*"; $W sx "can* shaft hook bal snow* pom* bun tape" ) &
wait; echo ALLDONE >> wear/log.txt
