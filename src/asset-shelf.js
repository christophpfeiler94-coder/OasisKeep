// The files of the game, kept in the browser. assets/manifest.json (tools/asset-list.mjs) names each with its size and version. Whatever
// is fetched through fetch-again.js passes here: a file that is kept is handed over at once, one on its way is not asked for twice, and a
// new one is put away under its version. So a changed file is fetched anew, and all others only once. Without a manifest, or where the
// browser keeps nothing, files come over the network as before.
const root=typeof document==='undefined'?null:new URL('../assets/',import.meta.url).href;
const STORE='oasiskeep.assets',STALL=45000;
const entries=new Map(),kept=new Set(),coming=new Map(),got=new Map(),puts=new Set();
let store=null,exact=false,opened=null,tell=()=>{};

// The masks of the figures serve High as well (figure-surface.js).
export const isUltra=path=>path.startsWith('ultra/')&&!path.endsWith('-mask.ktx2');
// These are asked for by the browser itself (modules, films, pictures of the page) and live in its own cache. Here only a mark is kept.
export const byBrowser=path=>/\.(js|webm|svg|css)$/.test(path)||/^(ui|video|icons)\//.test(path);
const key=e=>root+e.path+'?v='+e.version;
const hex=buffer=>Array.from(new Uint8Array(buffer),b=>b.toString(16).padStart(2,'0')).join('');

export function openShelf(){
  return opened||=(async()=>{
    if(!root||!document.querySelector('meta[name="oasis-binary-models"]'))return;
    try{
      const r=await fetch(root+'manifest.json',{cache:'no-cache'});if(!r.ok)return;
      const list=await r.json();exact=list.exact;
      for(const [path,size,version] of list.files)entries.set(path,{path,size,version});
    }catch{entries.clear();return;}
    try{
      store=await caches.open(STORE);
      const have=new Set((await store.keys()).map(q=>q.url));
      for(const e of entries.values())if(have.has(key(e)))kept.add(e);
    }catch{store=null;}                                                     // not a secure address, or storage is blocked
  })();
}
const find=url=>{
  const at=String(url);
  return root&&at.startsWith(root)?entries.get(at.slice(root.length)):undefined;
};
const progress=(e,n)=>{got.set(e,Math.min(n,e.size));tell();};
async function download(e,low){
  const stop=new AbortController();let timer;
  const wake=()=>{clearTimeout(timer);timer=setTimeout(()=>stop.abort(Error('No answer for '+e.path)),STALL);};
  wake();
  try{
    const r=await fetch(root+e.path,{signal:stop.signal,priority:low?'low':'auto'});
    if(!r.ok||!r.body)return {status:r.status,body:null,type:''};
    const parts=[],reader=r.body.getReader();let n=0;
    for(let step;!(step=await reader.read()).done;){parts.push(step.value);n+=step.value.length;progress(e,n);wake();}
    const body=new Uint8Array(n);let at=0;for(const p of parts){body.set(p,at);at+=p.length;}
    const type=r.headers.get('Content-Type')||'';
    const job=keep(e,body,type).finally(()=>puts.delete(job));puts.add(job);
    return {status:200,body,type};
  }catch(error){progress(e,0);throw error;}
  finally{clearTimeout(timer);}
}
async function keep(e,body,type){
  if(!store)return;
  try{
    // Between two versions of the site the list and the file may not belong together. Such a file is used, but not kept.
    if(exact&&hex(await crypto.subtle.digest('SHA-256',body)).slice(0,16)!==e.version)return;
    await store.put(key(e),new Response(byBrowser(e.path)?null:body,{headers:{'Content-Type':type}}));kept.add(e);
  }catch(error){store=null;console.warn('Game files are not kept in this browser',error);}   // full
}
// The answer for one of the game's files, or null when the address is not one of them.
export async function fromShelf(url,low=false){
  if(!root)return null;
  await openShelf();
  const e=find(url);if(!e)return null;
  if(store&&kept.has(e)&&!byBrowser(e.path)){
    const r=await store.match(key(e)).catch(()=>null);if(r)return r;
    kept.delete(e);
  }
  let job=coming.get(e);
  if(!job)coming.set(e,job=download(e,low).finally(()=>coming.delete(e)));
  const {status,body,type}=await job;
  return new Response(body,{status,headers:{'Content-Type':type}});
}
// Everything the chosen graphics mode uses that is not kept yet. want(url) fetches one file. Resolves when each has come or been given up.
export async function stock({ultra=false,lanes=()=>6,want,onProgress=()=>{}}){
  await openShelf();
  const scope=[...entries.values()].filter(e=>ultra||!isUltra(e.path)),missing=scope.filter(e=>!kept.has(e)).sort((a,b)=>b.size-a.size);
  const sum=list=>list.reduce((n,e)=>n+e.size,0),all=sum(scope),size=sum(missing);
  const report=()=>onProgress({all,size,done:missing.reduce((n,e)=>n+(got.get(e)||0),0)});
  tell=report;report();
  let i=0,busy=0;const lost=[];
  await new Promise(done=>{
    const next=()=>{
      if(i>=missing.length&&!busy)return done();
      while(busy<lanes()&&i<missing.length){
        const e=missing[i++];
        if(got.get(e)===e.size&&!coming.has(e))continue;                    // the game fetched it itself meanwhile
        busy++;
        want(root+e.path).then(r=>{if(!r.ok)lost.push(e.path);},()=>lost.push(e.path)).then(()=>{busy--;progress(e,e.size);next();});
      }
      if(i>=missing.length&&!busy)done();
    };
    next();
  });
  tell=()=>{};
  await Promise.all(puts);
  if(lost.length)console.warn('Files that did not arrive',lost);
  tidy();
  return lost;
}
// Versions that no longer exist make room.
async function tidy(){
  if(!store)return;
  try{const now=new Set(Array.from(entries.values(),key));for(const q of await store.keys())if(!now.has(q.url))await store.delete(q);}catch{/* next time */}
}
