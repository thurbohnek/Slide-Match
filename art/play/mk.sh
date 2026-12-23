for a in "23 tour32 150 play" "24 all48 150" "25 early 120 rm" "26 tour32 150" "27 mid 120" "28 new 100"; do timeout 260 node monkey.cjs $a; done > monkey.txt 2>&1
echo FINISHED >> monkey.txt
