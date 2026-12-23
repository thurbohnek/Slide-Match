for a in "31 mid 150 play" "32 tour32 150 play" "33 new 150 play" "34 all48 120" "35 early 100 rm"; do timeout 260 node monkey.cjs $a; done > monkey.txt 2>&1
echo FINISHED >> monkey.txt
