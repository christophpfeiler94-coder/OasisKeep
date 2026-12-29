// Soldiers and townsfolk in Ultra Fidelity. Each kind gets the surface maps made from its own artwork (tools/ultra): relief,
// roughness and metal at the full size of its paint, and a small map of self-shadow, skin and leather. Weapons and armour
// pieces that carry their own finish keep it. The figures and their poses are the game's own, vertex for vertex;
// what stirs between them is in motion.js.
import * as T from 'three';
import { unitSurface, clothSpan, bodyRelief, surfaceKind, UNIT_KINDS, BEASTS, ALOFT } from '../figure-surface.js';
import { loadCloth } from '../cloth.js';
import { living, weightSheet } from './motion.js';
import { fetchAgain } from '../fetch-again.js';
import { standIn } from './pace.js';

export { UNIT_KINDS, surfaceKind };
const SPARE=40000;                                        // corners of what he may come to wear and carry (outfits.js)
export const PAINT_8K=new Set(['horsearcher','camelknight','warelephant']);   // the largest figures: at the closest zoom 4096 px of paint run out
export function ultraUnits({scene,Inst,model,loadTexture,poses,repaint,renderer}){
  const maps=new Map(),sheets=new Map(),skins=new Map(),worns=new Map(),made=new Set(),asked=new Set();
  let closed=false,busy=0;const queue=[];
  const file=name=>new URL('../../assets/ultra/units/'+name,import.meta.url).href;
  // A sheet of four bytes a corner, with room for the longest pose. Without one the kind is drawn standing, as in High.
  const corners=async(kind,name)=>{
    try{
      const r=await fetchAgain(file(kind.replace('@','-')+name));if(!r.ok)return null;
      return weightSheet(new Uint8Array(await r.arrayBuffer()),Math.max(...Object.values(model(kind).frames).map(g=>g.attributes.position.count))+SPARE);
    }catch{return null;}
  };
  const artwork=async kind=>{
    const pair=await Promise.all([loadTexture(file(kind+'.ktx2')),loadTexture(file(kind+'-mask.ktx2'))]);
    for(const t of pair){t.colorSpace=T.NoColorSpace;t.anisotropy=8;t.needsUpdate=true;}
    if(PAINT_8K.has(kind)&&repaint&&(renderer?.backend?.device?.limits?.maxTextureDimension2D||0)>=8192){
      const paint=await loadTexture(file('colour/'+kind+'.ktx2')).catch(()=>null);            // without it the figure keeps the paint of High
      if(paint){paint.colorSpace=T.SRGBColorSpace;paint.anisotropy=8;paint.needsUpdate=true;pair.push(paint);}
    }
    return pair;
  };
  const next=()=>{
    while(busy<2&&queue.length){
      const kind=queue.shift();busy++;
      Promise.all([artwork(kind),corners(kind,'-motion.bin')]).then(([pair,move])=>{
        if(closed){for(const t of [...pair,move])t?.dispose();return;}
        maps.set(kind,pair);if(move)sheets.set(kind,move);
      },()=>maps.set(kind,null)).finally(()=>{busy--;next();});
    }
  };
  // The kind's own instance for this pose, or null while its maps are still on the way.
  function pick(look,frame,own,level){                  // level: 0 near, 1 the body in between, 2 far
    const kind=look.split('#')[0],from=surfaceKind(kind);if(!from)return null;
    const pair=maps.get(from);
    if(pair===undefined){if(!asked.has(from)){asked.add(from);queue.push(from);next();}return null;}
    if(!pair)return null;
    let set=skins.get(kind);
    if(!set){
      const um=model(kind);if(!um?.mat)return null;
      const span=BEASTS.has(from)?0:clothSpan(um.frames.idle||Object.values(um.frames)[0]);if(span)loadCloth();
      skins.set(kind,set={um,mat:um.mat.map(m=>unitSurface(pair[2]?repaint(m,pair[2]):m,pair[0],pair[1],ALOFT.has(kind),span)),at:[new Map(),new Map(),new Map()]});
      const sheet=!kind.endsWith('@rider')&&sheets.get(from);if(sheet){const node=living(kind,sheet);for(const m of set.mat)m.positionNode=node;}
      set.mat.forEach((m,i)=>standIn(m,um.mat[i],!m.positionNode));
    }
    let worn=set;
    if(look!==kind&&!(worn=worns.get(look))){const um=model(look);if(!um?.frames)return null;worns.set(look,worn={um,at:[new Map(),new Map(),new Map()]});}
    if(level===1&&!worn.um.mid?.[frame])level=0;
    const store=worn.at[level],geom=[worn.um.frames,worn.um.mid,worn.um.lo][level]?.[frame];if(!geom)return null;
    let two=store.get(frame);if(!two)store.set(frame,two=[null,null]);
    if(!two[own]){two[own]=new Inst(scene,geom,set.mat[own],16,{cast:true,receive:true});made.add(two[own]);}
    return two[own];
  }
  function drop(look){
    const worn=worns.get(look);if(!worn)return;worns.delete(look);
    for(const store of worn.at)for(const two of store.values())for(const I of two)if(I){made.delete(I);poses.drop(I);}
  }
  function dispose(){
    closed=true;
    for(const I of made){
      for(const b of I.transitions?.values()||[])if(b){poses.active.delete(b);scene.remove(b.mesh);b.mesh.geometry.dispose();b.mesh.dispose();b.mat.dispose();}
      scene.remove(I.mesh);I.mesh.dispose();
    }
    made.clear();
    for(const s of skins.values())for(const m of s.mat)m.dispose();
    for(const pair of maps.values())for(const t of pair||[])t.dispose();
    for(const t of sheets.values())t.dispose();
    skins.clear();worns.clear();maps.clear();sheets.clear();
  }
  return {pick,drop,each(cb){for(const I of made)cb(I);},dispose,get pending(){return busy+queue.length;},relief:bodyRelief};
}
