// Studio setup for the army and recruitment panels. Frame each pose by its
// projected silhouette, then crop the long shafts of polearms above the head.
import * as T from 'three';
import { loadJoinery } from '../src/render-joinery.js';
import { loadForge } from '../src/forge.js';
import { armour } from '../src/armour.js';
import { loadWorkshop } from '../src/workshop.js';
import { loadInlay } from '../src/render-workshop.js';
import { loadSurfaces } from '../src/render-surfaces.js';
import { fieldEngine } from '../src/render-engines.js';
import { rigPlans } from '../src/engines.js';
import { UNITS } from '../src/defs.js';
import { GLTFLoader, MeshoptDecoder, ktx2Loader, UNIT_SPECS, units, parseModule, prepareUnit, slaveModel } from '../src/render-assets.js';

const shots={
  peasant:['harvest@sickle1',-.52],slave:['walk0',-.48],engineer:['attack2',-.24],
  archer:['nocked',1.25],crossbowman:['idle',.35],prospector:['idle',.35], spearman:['attack2',.44],swordsman:['attack2',.44],
  dervish:['idle',-.27],hakim:['attack1',.74],halberdier:['idle',-.5],immortal:['attack3',.5],drummer:['work3',.42],
  horsearcher:['attack3',.65],camelknight:['walk1',1.05],warelephant:['walk3',1.05],sandworm:['rise3',1.2,1.16],
  ram:['idle',1.04],catapult:['idle',1.11],siegetower:['idle',.91],trebuchet:['idle',1.05],
};
// only: load and draw just these units
export async function studio(only=Object.keys(UNITS)) {
  const renderer=new T.WebGPURenderer({forceWebGL:true,antialias:true,alpha:true});
  await renderer.init();
  const base='../assets/models/';
  const decoder=await ktx2Loader(renderer,base);
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(decoder);
  const [kit]=await Promise.all([loadWorkshop('engines'),loadInlay(true),loadSurfaces(true),loadForge(),loadJoinery(true)]);
  for(const name of only) {
    if(Object.hasOwn(rigPlans,name))units[name]=fieldEngine(name,kit);
    else if(name==='slave')units.slave=slaveModel();
    else await parseModule(loader,base+UNIT_SPECS[name].file+'.js',glb=>prepareUnit(name,glb),name);
    if(!units[name])throw Error('Missing model '+name);
  }
  decoder.dispose();
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,24);
  const key=new T.DirectionalLight(0xffefd8,2.38), rim=new T.DirectionalLight(0xffd998,2.1);
  const fill=new T.HemisphereLight(0xfff8ea,0xd7b585,1.66);
  scene.add(key,key.target,rim,rim.target,fill);
  key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.0002;key.shadow.normalBias=.001;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  renderer.setClearColor(0,0);
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';
  function draw(name,override={}) {
    const [frame,yaw,margin=1.06]=shots[name],src=units[name];
    const geo=src.frames[override.frame||frame] || src.frames.idle;
    const def=UNITS[name];
    const elevation=override.elevation??(def.siege?.32:.12);
    const aspect=def.siege?1:.75;
    canvas.height=320;canvas.width=canvas.height*aspect;
    renderer.setSize(2*canvas.width,2*canvas.height);
    const eye=new T.Vector3(Math.cos(override.yaw??yaw),elevation,Math.sin(override.yaw??yaw)).normalize();
    const right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),eye).normalize();
    const up=new T.Vector3().crossVectors(eye,right);
    const body=geo.attributes.position,p=new T.Vector3();
    const bb=new T.Box2();
    for(let i=0;i<body.count;i++){
      p.fromBufferAttribute(body,i);
      if(!def.mounted && !def.siege && p.y>src.height*1.12)continue;
      if(def.worm && p.y<0)continue; // the rest of it is still in the ground
      bb.expandByPoint(new T.Vector2(p.dot(right),p.dot(up)));
    }
    const ctr=bb.getCenter(new T.Vector2()),center=new T.Vector3().addScaledVector(right,ctr.x).addScaledVector(up,ctr.y);
    const size=bb.getSize(new T.Vector2()),height=Math.max(size.y,size.x/aspect)*(override.margin||margin);
    const h=height/2,w=h*aspect;
    Object.assign(camera,{top:h,bottom:-h,left:-w,right:w});
    camera.position.copy(center).addScaledVector(eye,6);camera.lookAt(center);camera.updateProjectionMatrix();
    key.position.copy(center).addScaledVector(eye,2).addScaledVector(up,3).addScaledVector(right,-1.7);
    rim.position.copy(center).addScaledVector(eye,-2).addScaledVector(up,1).addScaledVector(right,1.4);
    for(const light of [key,rim])light.target.position.copy(center);
    Object.assign(key.shadow.camera,{top:height,bottom:-height,left:-height,right:height,near:.01,far:10});
    key.shadow.camera.updateProjectionMatrix();
    const mesh=new T.Mesh(geo,armour(src.mat[0]));mesh.castShadow=mesh.receiveShadow=true;
    scene.add(mesh);renderer.render(scene,camera);
    ctx.drawImage(renderer.domElement,0,0,canvas.width,canvas.height);
    scene.remove(mesh);
    return canvas.toDataURL('image/webp',.94);
  }
  return {draw,frames:Object.fromEntries(only.map(k=>[k,Object.keys(units[k].frames)]))};
}
