import * as T from 'three';
import { texture, positionWorld, vec2, vec3, vec4, float, mix, smoothstep, normalize, cameraViewMatrix } from 'three/tsl';
import { MAP_W, MAP_H } from './defs.js';
import { materialSheet } from './material-sheets.js';
import { lamplight, localLight } from './light-field.js';
import { rainAmount, groundWetness } from './building-detail.js';
import { roofSnow, snowTint } from './render-snow.js';
import { W, H, roadRaster, paintRoads } from './road-map.js';
import { sheet, createRoyal } from './render-royal.js';

// The paved road is one flat piece per tile. Its slabs, joints and wear are in a sheet of its own (tools/road/gen_road.py) that
// covers five by five tiles and is laid over the world askew, so a street of any length and shape crosses ever new stones.
// The sand is not painted: where it lies over the edge or has blown in, the road lets the real ground through between its stones.
const SPAN=5,ASKEW=Math.atan(.4),co=Math.cos(ASKEW),si=Math.sin(ASKEW);
const paint=texture(sheet(new Uint8Array([157,132,103,255]),1,true)),relief=texture(sheet(new Uint8Array([128,128,208,200]),1,false));
paint.mergeable=relief.mergeable=false;
let size=0;
const jobs=new Map(),retry=new Map();
export const roadResolution=()=>size;
async function load(n){
  const at=name=>new URL('../assets/materials/paving'+name+(n<2048?'-small':'')+'.webp',import.meta.url);
  const [colour,shape]=await Promise.all([materialSheet(at(''),n,1,1,false),materialSheet(at('-surface'),n/2,1,1)]);
  if(size>=n)return;
  size=n;
  for(const [node,t] of [[paint,sheet(colour,n,true)],[relief,sheet(shape,n/2,false)]]){const old=node.value;node.value=t;old.dispose();}
}
// The small sheets come with the first models; the full ones when the camera is near a road on a machine that can use them.
export function loadRoad(close=false){
  const n=close?2048:512;
  if(size>=n||(retry.get(n)||0)>performance.now())return;
  if(!jobs.has(n))jobs.set(n,load(n).catch(e=>{
    jobs.delete(n);retry.set(n,performance.now()+30000);console.warn('Using the current road resolution',e);
  }));
  return jobs.get(n);
}

function field(){
  let data=null;
  const flat=new T.DataTexture(new Uint8Array(4),1,1),node=texture(flat);
  node.mergeable=false;
  function lay(tiles){
    if(!data){
      if(!tiles.length)return;
      data=roadRaster();
      const t=new T.DataTexture(data,W,H);
      t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;
      node.value=t;flat.dispose();
    }
    paintRoads(data,tiles);node.value.needsUpdate=true;
  }
  return {node,lay};
}

const SAND=vec3(.50,.315,.145);
function laneMaterial(map){
  const mat=new T.MeshStandardNodeMaterial({transparent:true,depthWrite:false,alphaTest:.004,metalness:0});
  const p=positionWorld.xz,q=vec2(p.x.mul(co).add(p.y.mul(si)),p.y.mul(co).sub(p.x.mul(si))).div(SPAN);
  const f=map.sample(p.div(vec2(MAP_W,MAP_H))),stone=paint.sample(q).rgb,r=relief.sample(q),h=r.a;
  const within=f.r.mul(.75).sub(.25),n=f.b.sub(.5);
  // Sand rises towards the edge in tongues. It fills the joints first, then buries the low stones and last the high ones.
  // A way that leads nowhere is swept by nobody.
  const sand=smoothstep(-.09,.15,within.add(n.mul(.30)).sub(f.a.oneMinus().mul(.05))).oneMinus()
    .max(smoothstep(-.01,.055,within.add(n.mul(.06))).oneMinus().mul(1.3));                 // and no slab is cut off along the edge of its tile
  const over=h.sub(sand.mul(1.12)).add(float(.8).sub(r.b).mul(.7)).add(.03);        // its own grain breaks the rim of the sand
  const shown=smoothstep(-.05,.07,over);
  const dust=smoothstep(.0,.42,over).oneMinus().mul(sand);
  // Feet and wheels keep to the middle: there the tops are rubbed pale and smooth.
  const worn=smoothstep(.16,.44,within.add(n.mul(.16))).mul(smoothstep(.35,.75,h));
  const tone=mix(vec3(.90,.89,.90),vec3(1.09,1.08,1.05),f.g);
  const dry=mix(stone.mul(tone).mul(worn.mul(.24).add(.84)),SAND.mul(h.mul(.3).add(.8)),dust.mul(.62));
  const soaked=rainAmount.mul(.75).max(groundWetness),grain=h.mul(.6).add(n.add(.5).mul(.4)),snow=roofSnow(grain,float(1)).mul(worn.mul(.3).oneMinus()).mul(.8);        // trodden thin
  const colour=snowTint(dry.mul(soaked.mul(.30).oneMinus()),snow,grain);
  mat.colorNode=vec4(colour,1);
  mat.opacityNode=shown;                                                            // buried edges show the ground's own snow
  const lean=r.rg.sub(128/255).mul(2).mul(snow.mul(.75).oneMinus()).mul(dust.mul(.5).oneMinus());
  const slope=vec3(lean.x.mul(co).sub(lean.y.mul(si)),1,lean.x.mul(si).add(lean.y.mul(co)));
  mat.normalNode=normalize(cameraViewMatrix.mul(vec4(slope,0)).xyz);
  mat.roughnessNode=mix(r.b.sub(worn.mul(.13)).sub(soaked.mul(h.oneMinus().mul(.35).add(.22))).clamp(.3,.98),float(.82),snow);
  const {sky,bounce}=localLight();
  mat.emissiveNode=lamplight().add(bounce).mul(colour);
  mat.aoNode=sky.mul(smoothstep(.02,.5,h).mul(.35).add(.65));
  return mat;
}
export const laneGeometry=()=>new T.PlaneGeometry(1,1).rotateX(-Math.PI/2).translate(0,.012,0);

// pools: where the caller keeps all his instanced pieces; the royal roads add theirs when the first one is laid.
export function createRoads(scene,ChunkInst,pools=new Map()){
  const map=field(),royal=createRoyal(scene,ChunkInst,pools,laneGeometry);
  const lane=new ChunkInst(scene,laneGeometry(),laneMaterial(map.node),32,{receive:true,order:-1});
  let tiles=[],seen='';
  pools.set('paving',lane);
  return {
    lane,standing:royal.standing,
    begin(){tiles=[];royal.begin();},
    // level: how far this lord's scholars have come with the royal roads (0 plain paving)
    tile(t,level=0){
      if(level)return royal.tile(t,level);
      lane.put(lane.next(),t.x+.5,0,t.y+.5,0,1,1,1);tiles.push(t);
    },
    sharpen(){if(lane.count)loadRoad(true);royal.sharpen();},
    // Lay the map out again only when a road, or what it leads to, has changed.
    end(){
      royal.end();
      const key=tiles.map(t=>{let k=t.linked?1:0;for(let y=-1;y<2;y++)for(let x=-1;x<2;x++)k=k*2+(t.joined(x,y)?1:0);return t.x+','+t.y+','+k;}).join(' ');
      if(key!==seen){seen=key;map.lay(tiles);}
    },
  };
}
