import { loadJoinery,joineryResolution,siegeMaterial } from './render-joinery.js';
import { Matrix4,Vector3 } from 'three';
import { inspectGear,snapshot,assemblyStats,hinge } from './engine-parts.js';
import { articulate,engineLevel,rigPlans,gears,pinionTurn } from './engines.js';
import { winch } from './siege-crew.js';
import { loadWorkshop } from './workshop.js';
import { workshopMaterial,tileResolution,reliefResolution } from './render-workshop.js';
import { surfaceResolution } from './render-surfaces.js';
import { incline } from './render-poses.js';

const materials=(far,detailed)=>[false,true].map(rival=>detailed?siegeMaterial(rival,far):
  workshopMaterial({decorated:true,rival,far}));
export function fieldEngine(kind,set){
  const gear=inspectGear(kind,set);
  gear.joinery=!!set[kind+'0'].attributes._edge;
  gear.mat=materials(false,gear.joinery);gear.far=materials(true,gear.joinery);
  gear.counts=assemblyStats(gear);
  const preview=level=>{
    let geo;
    return {get idle(){return geo||=snapshot(gear,level);}};
  };
  return {gear,frames:preview(0),mid:preview(1),lo:preview(2),mat:gear.mat,distant:gear.far,
    resolution:gear.joinery?joineryResolution:surfaceResolution,art:tileResolution,
    relief:gear.joinery?joineryResolution:reliefResolution,
    height:gear.bounds.max.y,nv:1,walk:['idle'],attack:['idle'],work:['idle'],sets:{}};
}
// What the siegeworks have learned, laid over the parts of an engine (tools/arsenal-siege.mjs). Loaded with the first such engine.
let extras=null,asked=false;
const wantExtras=()=>{if(!asked){asked=true;loadWorkshop('siege-gear').then(s=>{extras=s;},e=>console.warn('No upgrades on the engines',e));}return extras;};
export const hewnStone=(gear,level)=>extras&&[extras['shot-b'+level+0],gear.mat[0]]; // the same stone in flight
export const engineLines=['frames','winches','boulders','axles'];
export const mountScale=1.45/1.5;
export function mountedEngine(unit){
  const {gear,resolution,art,relief}=unit;
  // A placement preview is the only consumer of this fixed mesh.
  const at=n=>snapshot(gear,n).scale(mountScale,mountScale,mountScale);
  let geo,mid,lo;
  return {gear,resolution,art,relief,mat:gear.mat[0],distant:gear.far[0],mats:gear.mat,
    get geo(){return geo||=at(0);},get mid(){return mid||=at(1);},get lo(){return lo||=at(2);}};
}

export function enginePool(scene,Inst){
  const batches=new Map(),previous=new WeakMap();
  const base=new Matrix4(),local=new Matrix4(),world=new Matrix4(),S=new Vector3();
  let focal,eye,quality,gear,side,level,ammo,learned=null;
  function submit(id,x,y,z,angle,stretch,reverse){
    if(learned&&extras){
      const [frames,winches,boulders,axles]=learned;
      if(frames)lay(id+'-f'+(extras[id+'-f'+frames+level]?frames:1),x,y,z,angle,stretch,reverse);
      if(winches){
        lay(id+'-w'+winches,x,y,z,angle,stretch,reverse);
        if(id==='winch'){
          const {r,teeth}=gears[winches],a=gears.at[gear.kind];
          lay('pinion-w'+winches,x+Math.cos(a)*r*4/3,winch.y+Math.sin(a)*r*4/3,z+(z<0?.034:-.034),pinionTurn(a,angle,teeth),1,reverse);
        }
      }
      if(axles)lay(id+'-a1',x,y,z,angle,stretch,reverse);
      if(boulders){
        if(id==='shot'&&ammo==='shot'){lay('shot-b'+boulders,x,y,z,angle,stretch,reverse);return;}
        if(id!=='shot')lay(id+'-b'+boulders,x,y,z,angle,stretch,reverse);
      }
    }
    draw(id,x,y,z,angle,stretch,reverse);
  }
  const lay=(id,...pose)=>{if(extras[id+level])draw(id,...pose);};
  function draw(id,x,y,z,angle,stretch,reverse){
    if(id==='shot'){
      if(!ammo)return;
      id=ammo;
    }
    const key=id+level+side;
    let batch=batches.get(key);
    if(!batch){
      batch=new Inst(scene,gear.set[id+level]||extras[id+level],(level===2?gear.far:gear.mat)[side],16,{cast:true,receive:true});
      batches.set(key,batch);
    }
    hinge(local,x,y,z,angle,stretch,reverse);
    const i=batch.next();
    world.multiplyMatrices(base,local).toArray(batch.M,i*16);
  }
  return {
    begin(camera,pixels,compact){
      eye=camera.position;focal=pixels/(2*Math.tan(Math.PI/10));quality=compact;
      for(const I of batches.values())I.begin();
    },
    put(asset,record,owner,x,y,z,dir,scale,pitch,roll,since,cd,spin=0,dock=0,round='shot',lines=null){
      learned=gear=null;if(lines&&asset.joinery&&wantExtras())learned=lines;
      gear=asset;side=owner;ammo=round;
      const distance=Math.hypot(eye.x-x,eye.y-y-gear.bounds.max.y*.5*scale,eye.z-z);
      const px=rigPlans[gear.kind].extent*scale*focal/Math.max(.05,distance);
      level=Math.max(quality?1:0,engineLevel(px,previous.get(record)));
      previous.set(record,level);
      if(gear.joinery&&level===0)loadJoinery(true);
      base.makeRotationY(-dir).scale(S.setScalar(scale)).setPosition(x,y,z);
      incline(base.elements,0,pitch,roll);
      articulate(gear.kind,since,cd,spin,dock,submit);
    },
    end(){for(const I of batches.values())I.end();},
    get batches(){return batches.values();},
    get meshes(){return Array.from(batches.values()).filter(I=>I.n).map(I=>I.mesh);}
  };
}
