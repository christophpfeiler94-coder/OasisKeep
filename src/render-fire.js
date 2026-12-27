// Temperature and soot come from the offline fluid solver. View-aligned
// slices integrate through each volume back to front. Normal depth testing
// lets logs, soldiers and eaves occlude the fire without a depth copy.
import * as T from 'three';
import { Fn, uniform, attribute, varying, texture3D, positionGeometry, vec2, vec3, vec4,
  mix, smoothstep, sin, cos, exp, cameraViewMatrix, cameraWorldMatrix, cameraProjectionMatrix,
  If, Discard } from 'three/tsl';
import { daylight, windForce, windWay } from './light-field.js';
import { BUILDING_H } from './dimensions.js';
import { WIDTH, HEIGHT, ROW, FRAMES, FPS, VOLUME, CAPACITY, plumeBudget, plumeSources, embers, decodePlume } from './combustion.js';
import { fetchAgain } from './fetch-again.js';

const ratio=HEIGHT/WIDTH;
const LAYERS=40,SPARKS=14;
function geometry(count,origin,source){
  const g=new T.InstancedBufferGeometry();
  const v=[],idx=[];
  for(let i=0;i<count;i++){
    const j=i*4;
    v.push(-.5,-.5,i,.5,-.5,i,.5,.5,i,-.5,.5,i);
    idx.push(j,j+1,j+2,j,j+2,j+3);
  }
  g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(v,3));
  g.setAttribute('plumeOrigin',origin);g.setAttribute('plumeSource',source);
  g.instanceCount=0;
  return g;
}
function draw(scene,g,mat,order,name){
  const mesh=new T.Mesh(g,mat);
  mesh.name=name;mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=order;
  mesh.userData.noMirror=true;mesh.userData.vfx=true;scene.add(mesh);
  return mesh;
}
function material(){
  return new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,fog:false});
}
// `dress` (Ultra Fidelity, src/ultra/effects-fire.js) burns another gas in the same volume.
function layers(tex,clock,span,step,dress){
  const volume=texture3D(tex),mat=material();
  const origin=attribute('plumeOrigin','vec4'),config=attribute('plumeSource','vec4');
  const r=origin.w,pg=positionGeometry;
  const plane=vec3(pg.xy,pg.z.add(.5).mul(step).sub(.5)).mul(span);
  const local=cameraWorldMatrix.mul(vec4(plane,0)).xyz.div(vec3(1,ratio,1));
  const centre=origin.xyz.add(vec3(0,r.mul(ratio/2),0));
  const view=cameraViewMatrix.mul(vec4(centre,1)).xyz.add(plane.mul(r));
  mat.vertexNode=cameraProjectionMatrix.mul(vec4(view,1));
  const coord=varying(local.add(.5));
  const data=varying(config);
  const frame=varying(clock.mul(FPS).mul(config.w).add(config.z).mod(FRAMES));
  const sample=(p,f)=>{
    const brick=vec3(0,f.mod(ROW).mul(HEIGHT),f.div(ROW).floor().mul(WIDTH));
    const q=brick.add(.5).add(p.mul(vec3(WIDTH-1,HEIGHT-1,WIDTH-1)));
    return volume.sample(q.div(vec3(...VOLUME))).level(0).rg;
  };
  if(dress){
    dress.gas({mat,clock,span,step,place:()=>({coord,data,sample:p=>{const f=frame.floor();return mix(sample(p,f),sample(p,f.add(1).mod(FRAMES)),frame.fract());}})});
    return mat;
  }
  mat.colorNode=Fn(()=>{
    const rise=coord.y;
    const gust=rise.mul(rise).mul(windForce).mul(.133);
    const p=coord.sub(vec3(gust.mul(windWay.x),0,gust.mul(windWay.y))).toVar();
    const d=p.sub(.5).abs();
    If(d.x.max(d.y).max(d.z).greaterThan(.5),()=>{Discard();});
    // Interpolate within each brick and then in time. Keep a faint,
    // fast-moving curl in the rising hot gas even at close-up scale.
    const phase=clock.mul(8.7).add(data.z);
    const wobble=sin(p.x.mul(41).add(p.z.mul(27)).add(phase).sub(rise.mul(51)))
      .mul(sin(p.z.mul(64).sub(phase.mul(.46)).add(rise.mul(28))));
    p.x.addAssign(wobble.mul(.016).mul(smoothstep(.04,.44,rise)));
    p.assign(p.clamp(0,1));
    const start=frame.floor();
    const gas=mix(sample(p,start),sample(p,start.add(1).mod(FRAMES)),frame.fract()).toVar();
    const heat=gas.x.mul(data.x).mul(wobble.mul(.075).add(.98)).toVar();
    const hot=smoothstep(.17,.8,heat);
    const soot=gas.y.mul(data.y).mul(hot.oneMinus()).mul(data.x);
    const fire=smoothstep(.2,.65,heat).mul(5.4);
    const extinction=fire.add(soot.mul(1.62)).toVar();
    If(extinction.lessThan(.01),()=>{Discard();});
    const edge=vec3(1.76,.095,.006);
    const middle=vec3(3.55,.91,.039);
    const core=vec3(5.8,3.8,1.38);
    const glow=mix(mix(edge,middle,smoothstep(.24,.57,heat)),core,smoothstep(.63,1,heat));
    const smoke=mix(vec3(.026,.023,.025),vec3(.23,.205,.17),daylight)
      .mul(gas.y.mul(-.65).add(1)).add(edge.mul(heat.mul(.27)));
    const colour=mix(smoke,glow,fire.div(extinction));
    const alpha=exp(extinction.mul(step).mul(span.z).negate()).oneMinus();
    return vec4(colour,alpha);
  })();
  return mat;
}

function sparks(clock){
  const mat=material();mat.blending=T.AdditiveBlending;
  const origin=attribute('plumeOrigin','vec4'),config=attribute('plumeSource','vec4');
  const pg=positionGeometry;
  const seed=pg.z.mul(.618034).add(config.z).fract();
  const phase=clock.mul(seed.mul(.68).add(.91)).add(pg.z.mul(.37)).add(config.z);
  const age=phase.fract(),spin=seed.mul(78.1).add(age.mul(5.7));
  const y=age.mul(seed.mul(.91).add(.6)).add(.16);
  const x=sin(spin).mul(.16).add(windForce.mul(.23).mul(age).mul(windWay.x));
  const z=cos(spin.mul(.73)).mul(.18).add(windForce.mul(.23).mul(age).mul(windWay.y));
  const v=cameraViewMatrix.mul(vec4(origin.xyz.add(vec3(x,y,z).mul(origin.w)),1));
  const size=origin.w.mul(vec2(.012,.036)).mul(seed.mul(.63).add(.47));
  const delta=cameraViewMatrix.mul(vec4(.22,1,.04,0)).xy;
  const offset=delta.mul(pg.y.mul(size.y)).add(vec2(pg.x.mul(size.x),0));
  mat.vertexNode=cameraProjectionMatrix.mul(v.add(vec4(offset,0,0)));
  const fall=smoothstep(0,.15,age).mul(smoothstep(.33,1,age).oneMinus());
  const power=varying(fall.mul(config.x).mul(seed.mul(.65).add(.24)));
  const p=varying(pg.xy);
  mat.colorNode=vec4(3.9,.87,.13,power.mul(smoothstep(.1,.51,p.length()).oneMinus()));
  return mat;
}

// Cast down onto the rendered courses, including the partially built
// mesh's draw range. Reuse the result until a LOD or construction change.
export function fireSurface(records) {
  const cache=new WeakMap(),caster=new T.Raycaster();
  caster.ray.direction.set(0,-1,0);
  return function roof(building,x,z,slot){
    const mesh=records?.get(building.id)?.mesh;
    if(!mesh)return .02;
    let entry=cache.get(mesh);
    if(entry?.geometry!==mesh.geometry){
      entry={geometry:mesh.geometry,heights:[]};cache.set(mesh,entry);
    }
    if(entry.heights[slot]==null){
      caster.ray.origin.set(x,14,z);
      mesh.updateWorldMatrix(true,false);
      const hit=caster.intersectObject(mesh,false)[0];
      entry.heights[slot]=Math.max(.018,(hit?.point.y||0)-.107);
    }
    return Math.min(entry.heights[slot],Math.max(.018,(mesh.userData.rise??1e3)-.107)); // no higher than the masons have built
  };
}
export function createFire(scene,ground,records){
  const roof=fireSurface(records);
  const origin=new T.InstancedBufferAttribute(new Float32Array(CAPACITY*4),4).setUsage(T.DynamicDrawUsage);
  const source=new T.InstancedBufferAttribute(new Float32Array(CAPACITY*4),4).setUsage(T.DynamicDrawUsage);
  const clock=uniform(0),span=uniform(new T.Vector3()),step=uniform(1/LAYERS);
  const active=new Set(),eye=new T.Vector3(),meshes=[];
  let loading,ready=false,air,coals,kindled=embers(),dress=null,worn=null,burning=[];
  // A renderer reset can reuse the same state object. Drop fading fires
  // with the other effects and keep the volume texture loaded.
  function clear(){
    kindled=embers();active.clear();
    for(const mesh of meshes)mesh.visible=false;
  }
  let volume=null;
  // Another gas and other embers for the same fires, or null for the fire of High Fidelity again.
  function clothe(){
    if(!ready||worn?.dress===dress||!worn&&!dress)return;
    if(worn){air.material=worn.air;coals.material=worn.coals;coals.geometry=worn.geometry;for(const x of worn.made)x.dispose();worn=null;}
    if(!dress)return;
    const gas=layers(volume,clock,span,step,dress),glow=material(),bed=geometry(dress.sparks,origin,source);
    dress.coals({mat:glow,clock});
    worn={dress,air:air.material,coals:coals.material,geometry:coals.geometry,made:[gas,glow,bed]};
    air.material=gas;coals.material=glow;coals.geometry=bed;
  }
  function load(){
    return loading??=(async()=>{
      try{
        const res=await fetchAgain(new URL('../assets/vfx/embers.bin',import.meta.url));
        if(!res.ok)throw Error('Missing fire volume.');
        const bytes=await decodePlume(await res.arrayBuffer());
        const tex=new T.Data3DTexture(bytes,...VOLUME);
        tex.format=T.RGFormat;tex.minFilter=tex.magFilter=T.LinearFilter;
        tex.needsUpdate=true;
        volume=tex;
        air=draw(scene,geometry(LAYERS,origin,source),layers(tex,clock,span,step),4,'Flame and soot');
        coals=draw(scene,geometry(SPARKS,origin,source),sparks(clock),5,'Flying embers');
        meshes.push(air,coals);ready=true;clothe();
      }catch(error){console.warn('Using simple fire effects.',error);}
      return ready;
    })();
  }
  function frame(s,camera,t,profile,height){
    const budget=plumeBudget(profile,height);
    active.clear();
    for(const mesh of meshes)mesh.visible=false;
    burning=[];
    if(!budget)return [];
    const projection=camera.projectionMatrix.elements;
    function project(x,y,z,width){
      eye.set(x,y+ratio*.5*width,z).applyMatrix4(camera.matrixWorldInverse);
      const depth=-eye.z;
      if(depth<-.98*width||Math.abs(eye.x)>depth/projection[0]+width*1.35||
        Math.abs(eye.y)>depth/projection[5]+width*1.35)return;
      const pixels=width*height*.5*projection[5]/Math.max(depth,.15);
      if(pixels>=budget.min)return {depth,pixels};
    }
    const list=kindled(plumeSources(s,BUILDING_H,ground,project,budget.sources),s,t,project);
    if(!list.length)return [];
    if(!ready){load();return [];}
    clock.value=t;
    const m=camera.matrixWorld.elements;
    function extent(i){
      return Math.abs(m[i])*1.34+Math.abs(m[i+1])*ratio+Math.abs(m[i+2])*1.14;
    }
    span.value.set(extent(0),extent(4),extent(8));
    step.value=1/budget.slices;
    air.geometry.setDrawRange(0,budget.slices*6);
    for(let i=0;i<list.length;i++){
      const p=list[i],seed=(p.seed*.61803398875)%1;
      if(p.building)p.y=roof(p.building,p.x,p.z,p.slot);
      if(p.shown)p.shown.y=p.y;
      active.add(p.id);
      origin.setXYZW(i,p.x,p.y,p.z,p.width);
      source.setXYZW(i,p.amount,p.smoke,seed*FRAMES,.93+seed*.24);
    }
    origin.needsUpdate=source.needsUpdate=true;
    for(const mesh of meshes){
      mesh.geometry.instanceCount=list.length;
      mesh.visible=true;
    }
    return burning=list;
  }
  return {active,frame,load,clear,meshes,dress(d){dress=d;clothe();},get burning(){return burning;},get ready(){return ready;}};
}
