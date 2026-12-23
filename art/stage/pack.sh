cd /home/user/skyv/art; P=venv/bin/python
[ "$1" = f ] || { $P stage/clean.py; $P pack.py stageo --ppu 1.8 --q 87; }
$P stage/cut.py; for x in stagef stageg; do $P pack.py $x --q 80; done
