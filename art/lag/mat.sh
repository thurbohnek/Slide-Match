cd /home/user/skyv/art/lag; w(){ for i in $(seq 1 25); do awk '{exit !($1<1.6)}' /proc/loadavg && break; sleep 6; done; cat /proc/loadavg; }
w; GL=1 node b.cjs v11,v12,new 1 9
w; GL=1 DARK=1 W=412 H=915 node b.cjs v11,v12,new 1 48
w; GL=1 W=412 H=915 node b.cjs v11,new 1 44
w; GL=1 DARK=1 node b.cjs v11,new 1 41
w; TH=4 node b.cjs v11,v12,new 1 9
w; TH=6 W=412 H=915 node b.cjs v11,v12,new 1 48
echo END
