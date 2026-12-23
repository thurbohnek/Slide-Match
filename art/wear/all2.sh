#!/bin/bash
# specials and guard first, then winter/Pip/travellers, last rare looks and wardrobe
cd /home/user/skyv/art; W=wear/wearrun.sh
$W sp "gcap pcap sash collar" "bag vest lan hat"; $W sx "beanie muff pip pack night"
$W sr "grandpa.h monocle* cane spoon chef.h captain.h flowerhat.h professor.h" "helmet* doctor* dj.h diploma knee twins.h baby.b skate"
$W so "scarf.0 sung.h party.h crown.h kcrown.h sailor.h sunhat.h muffs.h badge.b cape*" "scarf.1 scarf.2 tie* rain* rope.b apples lantern"
echo ALL2DONE >> wear/log.txt
