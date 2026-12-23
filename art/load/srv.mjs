// node srv.mjs port root [kbps rttms] : test server. gzip, shared bandwidth, latency per request, strict CSP, optional rules in /__ctl?rules=JSON
// rules: [{re, delay, fail}]   /frame.html = a sandboxed iframe with the game under a strict CSP    /__log = requests since last reset
import http from 'http';import fs from 'fs';import path from 'path';import zlib from 'zlib';
const [,,port,root,kbps0,rtt0]=process.argv;let kbps=+kbps0||0,rtt=+rtt0||0,rules=[],log=[],csp='';
const T={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',webp:'image/webp',png:'image/png',json:'application/json'};
const gz=new Map();let free=0;const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function send(res,buf){if(!kbps)return res.end(buf);const C=4096;for(let i=0;i<buf.length;i+=C){const d=buf.subarray(i,i+C),now=Date.now();free=Math.max(free,now)+d.length*8/kbps;if(free-now>1)await wait(free-now);if(res.destroyed)return;res.write(d)}res.end()}
http.createServer(async(q,res)=>{const u=new URL(q.url,'http://x');
 if(u.pathname==='/__ctl'){if(u.searchParams.has('rules'))rules=JSON.parse(u.searchParams.get('rules')).map(r=>({...r,re:new RegExp(r.re)}));if(u.searchParams.has('kbps'))kbps=+u.searchParams.get('kbps');if(u.searchParams.has('rtt'))rtt=+u.searchParams.get('rtt');if(u.searchParams.has('csp'))csp=u.searchParams.get('csp');log=[];return res.end('ok')}
 if(u.pathname==='/__log')return res.end(JSON.stringify(log));
 if(u.pathname==='/frame.html'){res.setHeader('content-type','text/html');return res.end(`<!doctype html><body style="margin:0"><iframe id="g" src="/index.html" sandbox="${u.searchParams.get('sb')||'allow-scripts allow-same-origin'}" style="border:0;width:100vw;height:100vh"></iframe>`)}
 const f=path.join(root,path.normalize(decodeURIComponent(u.pathname)));const file=f.endsWith('/')?f+'index.html':f;const e={u:u.pathname,t0:Date.now()};log.push(e);
 const r=rules.find(r=>r.re.test(u.pathname));if(r?.fail){res.statusCode=404;return res.end()}
 if(rtt)await wait(rtt);if(r?.delay)await wait(r.delay);
 if(!fs.existsSync(file)){res.statusCode=404;return res.end()}
 let b=fs.readFileSync(file);const ext=file.split('.').pop();res.setHeader('content-type',T[ext]||'application/octet-stream');res.setHeader('cache-control','max-age=600');res.setHeader('access-control-allow-origin','*');
 if(csp)res.setHeader('content-security-policy',csp);
 if(/js|css|html|json/.test(ext)){const k=file+fs.statSync(file).mtimeMs;if(!gz.has(k))gz.set(k,zlib.gzipSync(b));b=gz.get(k);res.setHeader('content-encoding','gzip')}
 res.setHeader('content-length',b.length);e.n=b.length;res.on('finish',()=>e.t1=Date.now());await send(res,b);
}).listen(+port);
