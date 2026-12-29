import { fromShelf } from './asset-shelf.js';

// Connections break. A file that did not arrive is asked for again after a moment, so that one dropped download does not
// leave a stand-in on the field for the whole battle. An answer such as 404 is an answer and is handed on as it is.
export const KEPT='#kept';                                 // marks a picture of the game among the blob: addresses (image-decode.js)
export const PAUSES=[300,900,2500,6000];
const sleep=ms=>new Promise(done=>setTimeout(done,ms));
const gone=r=>!!r&&r.status>=400&&r.status<500&&r.status!==429;   // an answer that will not change (three.js hands it on as e.response)
export async function again(job,pauses=PAUSES){
  for(let n=0;;n++){
    try{return await job();}
    catch(e){if(n>=pauses.length||gone(e?.response))throw e;await sleep(pauses[n]);}
  }
}
// Like fetch(), but the answer is only given once its whole body is here: a transfer can also break off half way.
// The game's own files come from the shelf when they are kept there. low: nobody waits for it yet.
export const fetchAgain=(url,pauses,low)=>again(async()=>{
  const r=await fromShelf(url,low)||await fetch(url);
  if(r.status>=500||r.status===429)throw Error('HTTP '+r.status);
  return r.ok?new Response(await r.arrayBuffer(),{status:r.status,headers:r.headers}):r;
},pauses);
// The same for the picture loaders of three.js. An <img> does not say why it failed, so the server is asked whether the file exists.
export const loadAgain=(loader,url,pauses)=>again(async()=>{
  const r=await fromShelf(url).catch(()=>null);
  if(r?.ok){
    const here=URL.createObjectURL(await r.blob());
    try{return await loader.loadAsync(here+KEPT);}finally{URL.revokeObjectURL(here);}
  }
  try{return await loader.loadAsync(url);}
  catch(e){
    const response=await fetch(url,{method:'HEAD'}).catch(()=>null);
    throw gone(response)?Object.assign(Error('HTTP '+response.status+' '+url),{response}):e;
  }
},pauses);
