// Sample one whole frame, including shadow, mirror and screen passes. Three
// combines pass queries and reports milliseconds on either graphics API.
// Never wait for readback in the animation loop or overlap query pools.
export function gpuMeter(renderer) {
  let running=false,pending=false,disabled=false;
  const capable=()=>{
    if(disabled||!renderer.resolveTimestampsAsync)return false;
    const b=renderer.backend;
    return !!(b?.isWebGPUBackend?b.hasFeature?.('timestamp-query'):b?.hasTimestamp);
  };
  function begin(wanted) {
    running=!!wanted && !pending && capable();
    renderer.backend.trackTimestamp=running;
    return running;
  }
  async function end(commit) {
    if(!running)return;
    pending=true;running=false;
    try{
      const ms=await renderer.resolveTimestampsAsync('render');
      if(Number.isFinite(ms)&&ms>0&&ms<10000)commit(ms);
    }catch{
      // Some browser/driver combinations expose the query feature but
      // disable readback for privacy. Frame time still drives adaptation.
      disabled=true;
    }finally{
      renderer.backend.trackTimestamp=false;pending=false;
    }
  }
  return {begin,end,get available(){return capable();}};
}

export function distribution(frames) {
  const valid=frames.filter(x=>x>0&&Number.isFinite(x)).sort((a,b)=>a-b);
  if(!valid.length)return {p50:null,p95:null,p99:null,missed:null};
  const pct=p=>valid[Math.ceil(valid.length*p)-1];
  return {p50:pct(.50),p95:pct(.95),p99:pct(.99),
    missed:valid.filter(x=>x>1000/60+.5).length/valid.length};
}
