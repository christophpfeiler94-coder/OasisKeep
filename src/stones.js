import * as THREE from 'three/webgpu';
import { attribute, dot, float, mix, normalMap, normalWorldGeometry, positionWorld, sin, smoothstep, sqrt, texture, uv, vec3, vec4 } from 'three/tsl';
import { rainAmount } from './building-detail.js';
import { roofSnow, snowTint } from './render-snow.js';
import { waves } from './render-water.js';

// The stones of the land: outcrops where quarries go, rock faces, loose boulders, rubble, boulders in the shallows, bare marble and what
// a catapult throws. Photographed stones (Poly Haven, CC0) laid together by tools/stones/build.mjs, three levels of detail each, all on one
// pair of sheets: colour, and relief with roughness. Ultra Fidelity lends the same materials sheets of 3328 px (finerStones).
export const OUTCROPS=['rock0','rock1','rock2','rock3'],STRAYS=['stray0','stray1'],FACES=['cliff0','cliff1'],RUBBLE=['scree0','scree1'],BANKS=['bank0','bank1','bank2'];
export const PEBBLES=['pebble0','pebble1'];
export const LAND_STONES=[...OUTCROPS,...STRAYS,...FACES,...RUBBLE,...BANKS];
const SAND=vec3(.60,.385,.20);
let colour=null,relief=null,plain=null,small=null;
export function scannedRelief(s){
  const x=s.x.mul(2).sub(1),y=s.y.mul(2).sub(1),z=sqrt(float(1).sub(x.mul(x)).sub(y.mul(y)).max(.05));
  return normalMap(vec4(s.xy,z.mul(.5).add(.5),1));
}
// what: 'dry', 'wet' (its foot stands in water) or 'marble'
function stoneMaterial(what,time){
  const m=new THREE.MeshStandardNodeMaterial({metalness:0}),s=relief,p=positionWorld,up=normalWorldGeometry.y;
  m.normalNode=scannedRelief(s);
  const shade=attribute('color','vec3'),open=shade.x,own=shade.y,grey=dot(colour.rgb,vec3(.3,.59,.11));
  const uneven=sin(p.x.mul(5.3).add(sin(p.z.mul(3.7)).mul(1.4))).mul(sin(p.z.mul(4.9).add(sin(p.x.mul(2.9)).mul(1.3)))).mul(.5).add(.5);
  // Beds differ a little from place to place, and one stone from the next.
  const place=sin(p.x.mul(.61).add(sin(p.z.mul(.43)).mul(1.7))).mul(.5).add(.5);
  let paint=colour.rgb.mul(own).mul(mix(vec3(1.05,.99,.92),vec3(.98,1,1.03),place)),rough=s.z;
  if(what==='marble'){
    // White, with the dark grain of the scan left as grey veins; freshly bared, so hardly any sand.
    const vein=smoothstep(.12,.42,grey);
    paint=mix(vec3(.36,.35,.34),vec3(.88,.84,.77),vein).mul(own.mul(.5).add(.5)).mul(grey.mul(.7).add(.74));rough=s.z.mul(.72);
  }
  const lying=smoothstep(.72,.97,up).mul(uneven.mul(.7).add(.2)).mul(what==='marble'?.12:.42);
  const foot=smoothstep(-.01,.085,p.y.add(uneven.mul(-.05))).oneMinus().mul(what==='marble'?.5:.78),dust=what==='wet'?float(0):lying.max(foot);
  paint=mix(paint,SAND.mul(grey.mul(1.5).add(.42)),dust);rough=mix(rough,float(.95),dust);
  // Crevices stay dark in the sun as well: no shadow map is fine enough for them.
  paint=paint.mul(open.mul(.35).add(.65));
  if(what==='wet'){
    const damp=smoothstep(.02,.11,p.y.sub(waves(p.xz,time,0).z.mul(.033)).add(grey.mul(.05))).oneMinus();
    paint=paint.mul(mix(vec3(1),vec3(.40,.44,.43),damp));rough=mix(rough,float(.2),damp);
    m.colorNode=vec4(snowTint(paint,roofSnow(uneven,smoothstep(.04,.28,p.y)).mul(damp.oneMinus()),uneven),1);
  }else m.colorNode=vec4(snowTint(paint,roofSnow(uneven,smoothstep(.03,.25,p.y)),uneven),1);
  m.roughnessNode=rough.sub(rainAmount.mul(.25)).clamp(.18,.98);
  m.aoNode=open;
  m.userData.scanned=true;
  return m;
}
// -> {rock0:{geo,mid,lo,mat},...,marble0..2,shot}: a tile is 1, the ground at y 0
export function landStones(gltf,toFloat,anisotropy,time){
  const parts={};let sheets=null;gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o=>{
    if(!o.isMesh)return;
    const geo=toFloat(o.geometry);geo.applyMatrix4(o.matrixWorld);geo.computeBoundingBox();geo.computeBoundingSphere();
    parts[o.name]=geo;sheets||=o.material;
  });
  for(const n of [...LAND_STONES,...PEBBLES,'shot'])if(!parts[n])throw Error('Missing stone '+n);
  for(const t of [sheets.map,sheets.normalMap])t.anisotropy=anisotropy;
  plain=[sheets.map,sheets.normalMap];colour=texture(plain[0],uv());relief=texture(plain[1],uv());
  const dry=stoneMaterial('dry'),wet=stoneMaterial('wet',time),marble=stoneMaterial('marble'),out={shot:{geo:parts.shot,lo:null,mat:dry}};
  const lay=(name,from,mat)=>{out[name]={geo:parts[from],mid:parts[from+'Mid'],lo:parts[from+'Far'],mat};};
  small=PEBBLES.map(n=>[parts[n],parts[n+'Mid'],parts[n+'Far']]);
  for(const n of LAND_STONES)lay(n,n,BANKS.includes(n)?wet:dry);
  for(const [i,n] of ['rock3','rock1','rock2'].entries())lay('marble'+i,n,marble);
  return out;
}
// For what strews them over the ground (ultra/ground-cover.js): their shapes in three levels, longest side 1, and the shared pictures.
export const pebbleKit=()=>small&&{shapes:small,colour,relief};
// Finer sheets while Ultra Fidelity is on. Returns what puts the plain ones back.
export function finerStones(load){
  if(!plain)return ()=>{};
  let gone=false,fine=null;const at=n=>new URL('../assets/ultra/stones/'+n+'.ktx2',import.meta.url).href;
  Promise.all(['colour','surface'].map(n=>load(at(n)))).then(sheets=>{
    if(gone){for(const t of sheets)t.dispose();return;}
    fine=sheets;for(const [i,t] of sheets.entries()){t.anisotropy=plain[i].anisotropy;t.flipY=plain[i].flipY;t.wrapS=plain[i].wrapS;t.wrapT=plain[i].wrapT;t.colorSpace=plain[i].colorSpace;t.needsUpdate=true;}
    [colour.value,relief.value]=fine;
  }).catch(e=>console.warn('The stones keep their plain pictures',e));
  return ()=>{gone=true;if(!fine)return;[colour.value,relief.value]=plain;for(const t of fine)t.dispose();fine=null;};
}
