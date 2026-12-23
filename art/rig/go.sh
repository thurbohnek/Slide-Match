cd /home/user/skyv/art/rig; export PRIO=1
for j in "$@"; do ../blend.sh shots2.py $j; h=${j%%:*}
../venv/bin/python recolor.py $h; python3 join.py h$h; ../venv/bin/python ../pack.py h$h; echo $h >> t/first; done
