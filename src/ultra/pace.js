// Nothing new may stop the picture. The engine builds a shader and its pipeline the moment an object is first drawn, and waits for
// both; in a city that is hundreds in one frame when Ultra comes on or a lake is first seen. While this pacer is at work,
// - each frame spends only a few milliseconds on objects that are drawn for the first time in a pass,
// - pipelines are compiled beside the game, and until one is ready the object keeps its old surface (its stand-in), or
//   is left out for a moment if it never had one,
// - a surface that throws the same shadow as its stand-in shares that shadow's shader.
// It works on the renderer's own objects (three.js r187: _objects, _nodes, _pipelines); if those are not there it stays out of the way.
export const BUDGET=6, MOST=4;                 // ms of new objects a frame, pipelines under way at once
export const HIDDEN=16;                        // pipelines at once while a held picture covers the canvas
export const URGENT=10, MOST_URGENT=12;        // the same on top, for what would be missing from the picture without it
const standIns=new WeakMap(),shapes=new WeakSet();
// mat replaces other. same: it leaves the outline alone, so that both throw the same shadow.
export function standIn(mat,other,same=false){standIns.set(mat,other);if(same)shapes.add(mat);}
export const standInOf=mat=>{const m=standIns.get(mat)||mat.userData?.ultraOf;return m?.isMaterial?m:null;};
const sameShape=mat=>shapes.has(mat)||!!mat.userData?.ultraOf;

export function createPacer(renderer,scene,eye=null){
  const objects=renderer._objects,nodes=renderer._nodes,pipelines=renderer._pipelines;
  if(!objects?.getChainMap||!nodes?.updateForRender||!pipelines?.isReady||!renderer._getShadowNodes||!renderer.backend?.isWebGPUBackend)return null;
  const direct=renderer._renderObjectDirect,shadowNodes=renderer._getShadowNodes,own=Object.hasOwn(renderer,'_getShadowNodes');
  const short=[null,null,null,null],long=[null,null,null,null,null];
  let left=BUDGET,flight=0,waiting=0,last=0,gone=0,lost=0,exact=false,covered=false,on=false,watch=null;
  // A surface the engine has no shader for yet is made in one piece, 5 to 20 ms. dear: what one took lately. After the first in a frame,
  // the next has to fit in, or it waits. The lake has none made while the view itself still lacks something.
  let dear=8,fresh=0;
  const absent=new Set();                     // left out of the last picture altogether
  // The render object as it stands, without making one or taking one apart.
  function peek(object,material,lights,pass){
    const source=renderer._currentSourceMaterial,key=source?long:short;
    key[0]=object;key[1]=material;key[2]=renderer._currentRenderContext;key[3]=lights;if(source)key[4]=source;
    const found=objects.getChainMap(pass).get(key);
    key.fill(null);return found;
  }
  // What the engine has a shader for already costs little and may run over: a batch that grew must not miss a frame.
  // An object given up half way has no share in the common buffers yet. The engine would give one back when it is thrown away,
  // and free a buffer that others still use; so it is only struck off the list.
  const halfMade=new WeakSet();
  function giveUp(r,pass){
    if(halfMade.has(r))return;
    halfMade.add(r);const free=r.onDispose;
    r.onDispose=()=>{if(renderer._bindings.get(r).initialized)free();else{objects.getChainMap(pass).delete(r.getChainArray());objects._renderObjects.delete(r);}};
  }
  function build(object,material,camera,lights,group,clip,pass,urgent){
    const mirror=eye&&camera!==eye&&!renderer._currentSourceMaterial,floor=urgent?-URGENT:mirror&&!covered?BUDGET/2:0;   // the lake is drawn first, but matters least
    if(flight>=(covered?HIDDEN:urgent?MOST_URGENT:MOST)||left<floor-BUDGET)return false;
    const t=performance.now(),jobs=[];let isNew=false;
    try{
      const r=objects.get(object,material,scene,camera,lights,renderer._currentRenderContext,clip,pass);
      isNew=nodes.nodeBuilderCache?.get(r.initialCacheKey)===undefined;
      if(isNew&&(left<=floor||!covered&&(fresh&&left-floor<dear||mirror&&(lost||fresh)))){isNew=false;giveUp(r,pass);return false;}
      r.drawRange=object.geometry.drawRange;r.group=group;
      nodes.updateBefore(r);renderer._geometries.updateForRender(r);nodes.updateForRender(r);renderer._bindings.updateForRender(r);
      pipelines.getForRender(r,jobs);nodes.updateAfter(r);
      if(jobs.length){flight++;Promise.all(jobs).finally(()=>{flight--;});}
      return pipelines.isReady(r);
    }finally{const d=performance.now()-t;left-=d;if(isNew){fresh++;dear+=(d-dear)*.2;}}
  }
  const stale=(r,m)=>r.version!==m.version||r.needsUpdate||r.needsGeometryUpdate||r.sourceMaterialVersion!==(renderer._currentSourceMaterial?.version??0);
  // Draws it if that can be done without waiting. Something that has been drawn before and changed is brought up to date at once,
  // or it would blink; only under a held picture can that wait too.
  function attempt(object,material,camera,lights,group,clip,pass,urgent=false){
    const r=peek(object,material,lights,pass),begun=r&&pipelines.get(r).pipeline!==undefined;
    // Asking what changed takes longer than the rest, so only where the answer matters.
    const old=begun&&(covered||!pipelines.isReady(r))&&stale(r,material);
    const ready=begun&&!(covered&&old)?old||pipelines.isReady(r):(!begun||old)&&build(object,material,camera,lights,group,clip,pass,urgent);
    if(ready)direct.call(renderer,object,material,scene,camera,lights,group,clip,pass);
    return ready;
  }
  const ready=(object,material,lights,pass)=>{const r=peek(object,material,lights,pass);return !!r&&pipelines.get(r).pipeline!==undefined&&pipelines.isReady(r);};
  function draw(object,material,at,camera,lights,group,clip,pass){
    if(exact||at!==scene||renderer._currentRenderBundle!==null||object.name==='Background.mesh')return direct.call(renderer,object,material,at,camera,lights,group,clip,pass);
    const source=renderer._currentSourceMaterial,other=standInOf(source||material),seen=!covered&&!source&&camera===eye;
    if(attempt(object,material,camera,lights,group,clip,pass,seen&&!other))return;
    waiting++;watch?.(object,material,camera,pass,flight,left);
    // Behind a held picture: what would be a hole in the view if it were lifted now.
    if(covered){if(!source&&camera===eye&&!(other&&ready(object,other,lights,pass))){gone++;absent.add(object);}return;}
    if(!source){if(!(other&&attempt(object,other,camera,lights,group,clip,pass,seen))&&camera===eye){gone++;absent.add(object);}return;}
    if(!other)return;
    // In the shadow pass the engine lends the parts of the surface to one common material.
    const kept=[material.colorNode,material.depthNode,material.positionNode],n=renderer._getShadowNodes(other);
    material.colorNode=n.colorNode;material.depthNode=n.depthNode;material.positionNode=n.positionNode;renderer._currentSourceMaterial=other;
    try{attempt(object,material,camera,lights,group,clip,pass);}
    finally{[material.colorNode,material.depthNode,material.positionNode]=kept;renderer._currentSourceMaterial=source;}
  }
  return {
    start(){if(on)return;on=true;renderer._renderObjectDirect=draw;
      renderer._getShadowNodes=m=>{const o=sameShape(m)&&standInOf(m);return o?renderer._getShadowNodes(o):shadowNodes.call(renderer,m);};},
    stop(){if(!on)return;on=false;delete renderer._renderObjectDirect;if(own)renderer._getShadowNodes=shadowNodes;else delete renderer._getShadowNodes;},
    // Before a frame. still: a photograph waits for everything. hidden: a held picture lies over the canvas, so more may be done at once.
    frame(still=false,hidden=false){absent.clear();exact=still;covered=hidden;last=waiting;waiting=0;fresh=0;lost=gone;gone=0;left=hidden?BUDGET*4:BUDGET;},
    get waiting(){return Math.max(last,waiting)+flight;},get missing(){return lost;},lacks:object=>absent.has(object),get on(){return on;},set watch(f){watch=f;}};
}

// The last picture stays on the screen while the next way of drawing is made ready behind it, then fades.
export function holdPicture(canvas){
  if(typeof document==='undefined'||!canvas.isConnected)return null;
  const still=document.createElement('canvas');still.width=canvas.width;still.height=canvas.height;
  still.getContext('2d').drawImage(canvas,0,0);
  const box=canvas.getBoundingClientRect(),look=getComputedStyle(canvas);
  Object.assign(still.style,{position:'fixed',left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px',zIndex:look.zIndex,pointerEvents:'none',transition:'opacity .3s'});
  still.setAttribute('aria-hidden','true');canvas.after(still);
  return ()=>{still.style.opacity='0';setTimeout(()=>still.remove(),350);};
}
