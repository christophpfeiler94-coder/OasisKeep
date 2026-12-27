import * as THREE from 'three';
import { texture, int } from 'three/tsl';
import { MAP_W, MAP_H } from './defs.js';
import { textureBudget, textureRequests, TERRAIN_LAYERS } from './render-quality.js';
import { heightLayer } from './height-layer.js';
import { loadAgain } from './fetch-again.js';

const fallback={sand:[204,160,107],grass:[95,101,31],rock:[168,122,80],mud:[126,92,62],
  water:[156,139,112],road:[189,142,90],wadi:[184,135,88],farm:[119,77,43]};
const filepath=(name,suffix)=>new URL('../assets/materials/'+name+suffix+'.webp',import.meta.url).href;
const SIDE=512;
const layers=TERRAIN_LAYERS.length,depth=layers+Math.ceil(layers/4);
function albedo(tx) {
  tx.wrapS=tx.wrapT=THREE.RepeatWrapping;
  tx.colorSpace=THREE.SRGBColorSpace;
  tx.anisotropy=16;
  tx.magFilter=THREE.LinearFilter;
  tx.minFilter=THREE.LinearMipmapLinearFilter;tx.generateMipmaps=true;
  tx.needsUpdate=true;
  return tx;
}
function starter(rgb) {
  return albedo(new THREE.DataTexture(new Uint8Array([...rgb,255]),1,1));
}
function surfaceTexture(pixels,n) {
  const tx=new THREE.DataArrayTexture(pixels,n,n,depth);
  tx.wrapS=tx.wrapT=THREE.RepeatWrapping;
  tx.magFilter=THREE.LinearFilter;tx.minFilter=THREE.LinearMipmapLinearFilter;
  tx.anisotropy=8;tx.generateMipmaps=true;tx.needsUpdate=true;
  return tx;
}

function readSurface(img,canvas) {
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  // Match TextureLoader's bottom-left UV origin for both APIs.
  ctx.setTransform(1,0,0,-1,0,SIDE);
  ctx.clearRect(0,0,SIDE,SIDE);
  ctx.drawImage(img,0,0,SIDE,SIDE);
  return ctx.getImageData(0,0,SIDE,SIDE).data;
}

export function createMaterials() {
  const loader=new THREE.TextureLoader(), textures={}, previews={}, full=new Map();
  const surface=texture(surfaceTexture(Uint8Array.from([
    ...TERRAIN_LAYERS.flatMap(()=>[128,128,214,255]),...new Array((depth-layers)*4).fill(128)]),1));
  const pending=new Map(), misses=new Set();
  const canvas=document.createElement('canvas');canvas.width=canvas.height=SIDE;
  let loaded=false, last=-Infinity, epoch=0, wanted=[], budget=0, root='../assets/terrain/';
  for(const name of TERRAIN_LAYERS) {
    textures[name]=texture(starter(fallback[name]));
    // Maintain one binding per semantic layer even if two neutral tiles match.
    textures[name].mergeable=false;
  }
  let detail=true;
  function setDetail(on){
    detail=on;
    for(const tx of Object.values(previews)){
      const taps=on?16:2;
      if(tx.anisotropy!==taps){tx.anisotropy=taps;tx.needsUpdate=true;}
    }
  }
  async function loadSmall(name) {
    try {
      return albedo(await loadAgain(loader,filepath(name,'-small')));
    } catch {
      // If the host serves JS modules only, the original embedded colour
      // layers are still playable. Never use a prelit caustic image as rock.
      if(name==='water')return starter(fallback.water);
      try {
        const {default:old}=await import(root+'terrain.js');
        return albedo(await loader.loadAsync(old[name]));
      } catch {
        return starter(fallback[name]);
      }
    }
  }
  async function load(baseUrl) {
    root=baseUrl;
    const maps=new Uint8Array(SIDE*SIDE*4*depth);
    maps.fill(128,SIDE*SIDE*4*layers);
    await Promise.all(TERRAIN_LAYERS.map(async (name,i)=>{
      const tx=previews[name]=await loadSmall(name);
      if(!detail)tx.anisotropy=2;
      const old=textures[name].value;textures[name].value=tx;old.dispose();
      const start=i*SIDE*SIDE*4;
      if(!tx.isDataTexture) {
        const tail=(layers+(i>>2))*SIDE*SIDE*4+(i&3);
        heightLayer(readSurface(tx.image,canvas),SIDE,maps,tail,4);
      }
      try{
        const tmp=await loadAgain(loader,filepath(name,'-surface'));
        maps.set(readSurface(tmp.image,canvas),start);tmp.dispose();
      }catch{
        const end=start+SIDE*SIDE*4;
        for(let j=start;j<end;j+=4){maps[j]=128;maps[j+1]=128;maps[j+2]=212;maps[j+3]=255;}
      }
    }));
    const old=surface.value;
    surface.value=surfaceTexture(maps,SIDE);old.dispose();loaded=true;
  }
  function release(name) {
    const tx=full.get(name);
    if(!tx)return;
    textures[name].value=previews[name];full.delete(name);tx.dispose();
  }
  // At most two high resolution decodes at once. Discard out-of-date
  // responses when the camera or the graphics preset has changed.
  function request(name) {
    if(full.has(name) || misses.has(name))return;
    if(pending.has(name))return pending.get(name);
    const task=loadAgain(loader,filepath(name,'')).then(tx=>{
      if(!wanted.includes(name)){tx.dispose();return;}
      textures[name].value=albedo(tx);full.set(name,tx);
    }).catch(()=>{misses.add(name);}).finally(()=>pending.delete(name));
    pending.set(name,task);return task;
  }
  function setWanted(names) {
    wanted=names;
    for(const key of full.keys())if(!wanted.includes(key))release(key);
  }
  async function prefetch(names=TERRAIN_LAYERS) {
    const mark=++epoch;
    setWanted(names.filter(x=>TERRAIN_LAYERS.includes(x)));
    for(let i=0;i<wanted.length && mark===epoch;i+=2)
      await Promise.all(wanted.slice(i,i+2).map(request));
  }
  function stream(cam,pixels,low,ultra,a,b,now) {
    if(!loaded || now-last<.38 && now>=last)return;
    last=now;
    const heights=pixels/(.65*cam.dist);
    budget=textureBudget(heights,low,ultra,budget);
    const next=textureRequests(budget,cam,a,b,MAP_W,MAP_H,wanted);
    if(next.join()!==wanted.join()){
      epoch++;
      setWanted(next);
    }
    for(const name of wanted) {
      if(pending.size>=2)break;
      request(name);
    }
  }
  function props(layer,uv) {
    return surface.sample(uv).depth(typeof layer==='string'?int(TERRAIN_LAYERS.indexOf(layer)):layer);
  }
  function height(layer,uv,dx,dy) {
    const i=int(layer);
    return surface.sample(uv).depth(i.shiftRight(int(2)).add(int(layers)))
      .grad(dx,dy).element(i.bitAnd(int(3)));
  }
  return {textures,load,props,height,stream,prefetch,setDetail,
    get ready(){return loaded;},
    get stats(){return {budget,active:[...full.keys()],queued:[...pending.keys()],missing:[...misses]};}};
}
