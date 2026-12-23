# put art/icons/toy.css into game/css/style.css between the pass9 ICONS markers (re-reads the file right before writing)
p='/home/user/skyv/game/css/style.css'; t=open('/home/user/skyv/art/icons/toy.css').read().strip()+'\n'; s=open(p).read(); a=s.index('/* === pass9 ICONS:'); e='/* === end pass9 ICONS === */\n'; b=s.index(e)+len(e); open(p,'w').write(s[:a]+t+s[b:]); print('ok',len(t))
