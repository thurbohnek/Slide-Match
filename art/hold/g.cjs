const D='/tmp/claude-0/s/784372650524/scratchpad/hold/',url=process.argv[2]||'http://localhost:8820/';const S=require('./shot.cjs');
const rows=['320000','312132','352413','325432','143444','215213'],r2=['444...','.444.0','4444.0','.4...0','.4.555','222555'];
(async()=>{await S({url,dark:1,sets:[{name:D+'g1.png',rows},{name:D+'g2.png',rows:r2}]});await S({url,dark:1,dpr:1,sets:[{name:D+'g3.png',rows},{name:D+'g4.png',rows:r2}]})})()
