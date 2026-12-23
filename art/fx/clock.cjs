module.exports=()=>{
  // virtual clock: time only moves when we say so
  const rp=performance.now.bind(performance),rr=window.requestAnimationFrame.bind(window),rs=window.setTimeout.bind(window);let v=null,q=[];window.__clk={rr,freeze(){v=rp()},step(ms){const n=v+ms;while(v<n){v=Math.min(n,v+16.67);const a=q;q=[];for(const f of a)f(v);}},get v(){return v}};
  performance.now=()=>v===null?rp():v;window.requestAnimationFrame=f=>v===null?rr(x=>v===null?f(x):q.push(f)):q.push(f);};
