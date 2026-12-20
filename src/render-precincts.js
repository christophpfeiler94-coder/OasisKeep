import * as T from 'three';
import { herd,collar } from './herd.js';
import { precincts } from './precincts.js';
import { civicWater,troughWater } from './render-fountain.js';
import { loadWorkshop } from './workshop.js';
import { workshopItem,workshopMaterial } from './render-workshop.js';

// Reuse workshop paints, water and orchard assets across buildings.
// Each custom building is streamed independently. No idle landmark
// downloads are required to load a skirmish.
export async function buildPrecinct(type,props,clock){
  const set=await loadWorkshop(type),plan=precincts[type],parts=[];
  const flags={decorated:plan.decorated!==false};
  const item=workshopItem(type,set,flags);
  const {geo,mid,lo}=item;
  const height=geo.boundingBox.max.y;
  const extent=Math.max(...geo.boundingBox.getSize(new T.Vector3()).toArray());
  const mat=[item.mat,workshopMaterial({...flags,rival:true})];
  const farMat=[item.distant,workshopMaterial({...flags,rival:true,far:true})];
  if(plan.livestock){
    // At long range the heads are part of the one static herd draw.
    const add=(node,pivot,extra={})=>{
      const lods=[0,1,2].map(n=>set[node+n]);
      parts.push({node,pivot,geo:lods[0],lods,mat,farMat,resolution:item.resolution,...extra});
    };
    add('herd',new T.Vector3());
    herd.forEach((animal,index)=>add('head'+index,new T.Vector3(...collar(animal)),
      {motion:'graze',index,size:animal.size,combinedFar:true}));
  }
  if(plan.basin){
    const [x,y,z,w,d]=plan.basin;
    const pool=new T.PlaneGeometry(w,d).rotateX(-Math.PI/2);
    const water=plan.livestock?troughWater(clock):civicWater(clock,false);
    parts.push({node:'pool',motion:plan.livestock?'drink':null,pivot:new T.Vector3(x,y,z),geo:pool,mat:[water,water],shadow:false});
  }
  for(const [x,z,size,yaw,kind='acacia',y=.252] of plan.trees||[]){
    const plant=props[kind];
    if(!plant?.grove)continue;
    const {geo,mid,lo,mat,refine,resolution,distant}=plant;
    parts.push({node:kind,geo,mat:[mat,mat],pivot:new T.Vector3(x,y,z),yaw,size,
      lods:[geo,mid,lo],refine,resolution,farMat:[distant,distant]});
  }
  return {...item,mat,farMat,lods:[geo,mid,lo],height,extent,platform:plan.platform||0,parts};
}
