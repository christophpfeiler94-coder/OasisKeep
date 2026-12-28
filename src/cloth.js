// Woven cloth for the figures: a wool twill for what is dyed, plain linen for the rest, both scanned (tools/foot/cloth.py). A layer
// holds the relief of the threads in x and y, their roughness, and their light and dark. Even until the sheet is here.
import * as T from 'three';
import { texture, int } from 'three/tsl';
import { materialSheet } from './material-sheets.js';
export const WOOL=0,LINEN=1;
export const TILE=.62;                                    // metres a repeat covers: the scans show .27, but at that size no thread would be seen
const N=512;
function sheet(bytes,n){
  const t=new T.DataArrayTexture(bytes,n,n,2);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;
  return t;
}
const cloth=texture(sheet(new Uint8Array(8).fill(128),1)),users=new Set();
export function threads(layer,at){const node=texture(cloth.value,at).depth(int(layer));users.add(node);return node;}
let asked=null;
export const loadCloth=()=>asked||=materialSheet(new URL('../assets/materials/cloth-surface.webp',import.meta.url),N,2,1).then(b=>{
  const t=sheet(b,N);cloth.value=t;for(const n of users)n.value=t;
},e=>{asked=null;console.warn('Cloth without threads',e);});
