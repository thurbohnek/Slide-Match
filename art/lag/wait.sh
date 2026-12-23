# wait until the machine is quiet (max ~100 s)
for i in $(seq 1 ${1:-16}); do awk '{exit !($1<1.6)}' /proc/loadavg && break; sleep 6; done; cat /proc/loadavg
