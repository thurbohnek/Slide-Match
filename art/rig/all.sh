cd /home/user/skyv/art/rig
( ../blend.sh shots.py misc; ../blend.sh shots.py head bear; ../blend.sh shots.py body bear; echo FIRST > t/first
for h in bunny cat frog dino unicorn; do ../blend.sh shots.py head $h; ../blend.sh shots.py body $h; echo $h; done ) > t/all.log 2>&1; echo ALL >> t/first
