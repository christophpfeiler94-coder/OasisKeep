// The pre-existing unit shader reserves _wcol.a=0 for skin and 1..5
// for vertex swatches. Authored gear carries a material ID and roughness
// in the same channel, avoiding a new vertex stream in every pose.
import { BufferAttribute,BufferGeometry } from 'three';
import { loadWorkshop } from './workshop.js';
import { shovelMesh } from './shovel.js';

const required=['gilded','hammered','damascus','gilded_spear','bow','shield','arrow',
  'halberd','engineerHammer','staff','axe','hammer','knife','rod','sledge',
  'sickle','rope','basket','bucket','tray','cuirass'];
export const gearTag=8;
// Finishes without a layer of their own in the surface library (armour.js).
export const WATERED=25,EMBER=26;
export function asGear(geo){
  const {_paint:paint,_finish:material,position,normal,uv}=geo.attributes;
  const w=new BufferAttribute(new Float32Array(paint.count*4),4);
  for(let i=0;i<paint.count;i++){
    const layer=Math.round(material.getX(i)*255);
    const scale=.605+.395*material.getW(i);
    const tag=gearTag+layer+.125+.75*material.getY(i);
    w.setXYZW(i,paint.getX(i)*scale,paint.getY(i)*scale,paint.getZ(i)*scale,tag);
  }
  const g=new BufferGeometry();
  g.setIndex(geo.index);
  g.setAttribute('position',position);
  g.setAttribute('normal',normal);
  g.setAttribute('uv',uv);
  g.setAttribute('_wcol',w);
  return g;
}

let catalogue=null,job;
export function installForge(set){
  const prepared={};
  for(const name of required){
    if(!set[name])throw Error('Missing equipment '+name);
    prepared[name]=asGear(set[name]);
  }
  catalogue={prepared,set};
}
export function loadForge(){
  return job||=loadWorkshop('forge').then(installForge)
    .catch(error=>console.warn('Using the original equipment',error));
}
export function toolMesh(name){return name==='shovel'?shovelMesh():catalogue?.prepared[name]?.clone();}
export function forgeMeshes(){return catalogue?.set;}
