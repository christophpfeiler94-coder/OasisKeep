// Unique building types, ordered by proximity to the camera. The same
// request can be promoted by the build palette without decoding it twice.
export function modelStream(limit=2){
  const pending=new Map(), active=new Set(), loaded=new Set(), failures=new Map();
  const waiters=[];
  let load=null, scheduled=false;
  function pump(){
    scheduled=false;
    if(!load)return;
    if(!pending.size&&!active.size)for(const done of waiters.splice(0))done();
    while(active.size<limit&&pending.size){
      let next, score=Infinity;
      for(const [type,priority] of pending)if(priority<score){score=priority;next=type;}
      pending.delete(next);
      active.add(next);
      Promise.resolve().then(()=>load(next)).catch(e=>{
        console.warn('Model unavailable',next,e);
        return false;
      }).then(ok=>{
        if(ok)loaded.add(next);
        else failures.set(next,{count:(failures.get(next)?.count||0)+1,time:performance.now()});
        active.delete(next);
        pump();
      });
    }
  }
  function request(type,priority=0){
    if(loaded.has(type)||active.has(type))return;
    if(!Number.isFinite(priority))priority=Number.MAX_SAFE_INTEGER;
    const failed=failures.get(type);
    if(failed&&(failed.count>=3||performance.now()-failed.time<5000*failed.count))return;
    if(!pending.has(type)||pending.get(type)>priority)pending.set(type,priority);
    if(!scheduled&&load&&active.size<limit){
      scheduled=true;
      queueMicrotask(pump);
    }
  }
  return {request,
    connect(callback){load=callback;pump();},
    idle(){
      if(!load||!pending.size&&!active.size)return Promise.resolve();
      return new Promise(resolve=>waiters.push(resolve));
    },
    stats:()=>({loaded:[...loaded],loading:[...active],pending:[...pending.keys()],failed:[...failures.keys()].filter(k=>!loaded.has(k))})};
}

// The standard static export can be fetched as ordinary text. Unlike import(),
// this releases the encoded string once GLTFLoader has its byte buffer.
// The local server and offline release both supply the native GLB directly.
export function unwrapModel(text){
  const prefix="export default '";
  const trimmed=text.trimEnd();
  if(!trimmed.startsWith(prefix)||!trimmed.endsWith("';"))throw Error('Invalid model wrapper');
  return trimmed.slice(prefix.length,-2);
}
