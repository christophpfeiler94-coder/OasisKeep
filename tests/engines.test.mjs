import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Matrix4,Vector3 } from 'three';
import { assemblyStats,hinge,inspectGear,snapshot } from '../src/engine-parts.js';
import { articulate,rigPlans,armAngle,slingAngle,launchDelay,releasePoint,cord,axle,tip,pointOnArm,
  plank,hoist,swing,drop,ramHinge,engineLevel,wheelRadius } from '../src/engines.js';
import { UNITS,TREBUCHET } from '../src/defs.js';
import { pushBars,pushGrip,pushStation,workStation,winch,crankTurn,gripTarget } from '../src/siege-crew.js';
import { readWorkshop } from '../src/workshop.js';
import { surfaceMetrics } from '../tools/surface-metrics.mjs';

const set=await readWorkshop(await readFile(new URL('../assets/models/engines.bin',import.meta.url)));
const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const distance=(a,b)=>a.distanceTo(b);
function pose(kind,t=-1,cd=8,spin=0,dock=0){
  const parts={};
  articulate(kind,t,cd,spin,dock,(id,...values)=>{
    (parts[id]||=[]).push(hinge(new Matrix4(),...values));
  });
  return parts;
}
const p=(m,x=0,y=0,z=0)=>new Vector3(x,y,z).applyMatrix4(m);

test('all siege components have nondegenerate UVs at three distances',()=>{
  for(const [name,geo] of Object.entries(set)){
    const m=surfaceMetrics(geo,512);
    for(const key of ['invalid','stretched','flat','reversed'])assert.equal(m[key],0,name+' '+key);
    assert.ok(m.median>1000,name);
    const layer=i=>geo.attributes._finish.array[4*geo.index.array[i]];
    for(let i=0;i<geo.index.count;i+=3){
      assert.equal(layer(i),layer(i+1),name);
      assert.equal(layer(i),layer(i+2),name);
    }
  }
  for(const kind of Object.keys(rigPlans)){
    const gear=inspectGear(kind,set),counts=assemblyStats(gear);
    const [near,mid,far]=counts;
    assert.ok(near>2*mid&&mid>far&&far<5000&&near<50000,kind+' '+counts);
    for(let i=0;i<3;i++){
      const geo=snapshot(gear,i);
      assert.equal(geo.index.count/3,counts[i]);
      close(geo.boundingBox.min.y,0,.001);
      assert.ok(geo.boundingBox.getSize(new Vector3()).x<1.6);
    }
  }
  assert.throws(()=>inspectGear('ram',{...set,head1:null}));
});
test('wheels roll with road distance and all hubs stay on the axles',()=>{
  for(const [kind,{track,axles}] of Object.entries(rigPlans)){
    if(!axles)continue;
    for(let step=0;step<64;step++){
      const travel=step*.051;
      const {wheel}=pose(kind,-1,8,-travel/wheelRadius);
      assert.equal(wheel.length,axles.length*2);
      for(const [i,m] of wheel.entries()){
        const c=p(m);
        close(c.x,axles[i>>1]);close(c.y,wheelRadius);close(c.z,(i%2?1:-1)*track);
        close(m.determinant(),1);
        // The bottom of a rolling wheel is stationary against the road.
        const low=new Vector3(c.x,0,c.z).applyMatrix4(m.clone().invert());
        const next=pose(kind,-1,8,-(travel+.00001)/wheelRadius).wheel[i];
        close(low.applyMatrix4(next).x+.00001,c.x);
      }
    }
  }
});
test('ram slings stay on the head and the stroke peaks on the hit',()=>{
  const cd=UNITS.ram.cd;
  for(let i=0;i<=200;i++){
    const t=i/200*cd,{strap,head}=pose('ram',t,cd);
    assert.equal(strap.length,2);
    const c=p(head[0]);
    for(const m of strap){
      const pin=p(m),bottom=p(m,0,-drop);
      close(pin.y,ramHinge);close(distance(pin,bottom),drop);
      close(bottom.x,pin.x+c.x);close(bottom.y,c.y);
    }
    assert.ok(c.y>.34&&c.y<.46&&c.x<=drop*Math.sin(swing(0,cd))+1e-6);
  }
  close(swing(cd,cd),swing(0,cd));
});
test('both tower cables follow the drawbridge continuously to wall height',()=>{
  for(let i=0;i<=100;i++){
    const {bridge,line}=pose('siegetower',-1,8,0,i/100);
    assert.equal(line.length,2);
    for(const [j,m] of line.entries()){
      const z=j?.228:-.228;
      close(distance(p(m),new Vector3(...hoist,z)),0);
      close(distance(p(m,1),p(bridge[0],plank-.057,0,z)),0);
    }
    if(i===100)close(1.3*p(bridge[0],plank,.02).y,1.08,.015);
  }
});
test('field and bastion shots leave the actual cup or sling and travel upwards on release',()=>{
  for(const [kind,cd] of [['catapult',UNITS.catapult.cd],['trebuchet',UNITS.trebuchet.cd],['trebuchet',TREBUCHET.cd]]){
    const t=launchDelay,a=p(pose(kind,t-.000001,cd).shot[0]),b=p(pose(kind,t-.001,cd).shot[0]);
    const [x,y]=releasePoint(kind);
    close(a.x,x,.00005);close(a.y,y,.00005);
    assert.ok(a.x>b.x&&a.y>b.y,kind);
    assert.equal(pose(kind,t,cd).shot,undefined);
    assert.ok(pose(kind,cd*.93,cd).shot);
    if(kind==='catapult')continue;
    for(let i=0;i<=2000;i++){
      const dt=i/2000*cd;
      const arm=armAngle(kind,dt,cd),phi=slingAngle(dt,cd);
      const pin=pointOnArm(axle,tip,0,arm);
      const centre=pointOnArm(pin,0,-cord,phi);
      assert.ok(centre[1]>.11);
      const gap=Math.sin(phi-arm)<0?cord:Math.abs(cord*Math.cos(phi-arm));
      assert.ok(gap>.13,'pouch intersects throwing beam at '+dt);
      const frame=pose(kind,dt,cd);
      close(distance(p(frame.sling[0]),p(frame.arm[0],tip)),0);
      assert.ok(p(frame.weight[0],0,-.331).y>.092);
    }
  }
});
test('engine LOD boundaries have separate approach and retreat thresholds',()=>{
  assert.equal(engineLevel(300,1),0);assert.equal(engineLevel(230,0),0);
  assert.equal(engineLevel(210,0),1);assert.equal(engineLevel(220,1),1);
  assert.equal(engineLevel(50,1),2);assert.equal(engineLevel(70,2),2);
  assert.equal(engineLevel(81,2),1);
});

test('crew stations meet both push bars and every turning crank through reload',()=>{
  for(const [kind,bars] of Object.entries(pushBars)){
    const g=set[kind+'0'],a=g.attributes.position;
    for(let i=0;i<bars.length*2;i++){
      const {x,z}=pushStation(kind,i,{});
      for(const sign of [-1,1]){
        let closest=Infinity;
        const centre=new Vector3(x+pushGrip.forward,pushGrip.height,z+sign*pushGrip.span);
        const q=new Vector3();
        for(let j=0;j<a.count;j++)closest=Math.min(closest,centre.distanceTo(q.fromBufferAttribute(a,j)));
        assert.ok(closest<.03,kind+' '+i);
      }
    }
  }
  for(const [kind,cd] of [['catapult',UNITS.catapult.cd],['trebuchet',UNITS.trebuchet.cd],['trebuchet',TREBUCHET.cd]]){
    for(let i=0;i<=200;i++){
      const t=cd*i/200,cycle=crankTurn(t,cd),rig=pose(kind,t,cd);
      const f=cycle*12,j=Math.floor(f),palm=new Vector3(...gripTarget(j/12))
        .lerp(new Vector3(...gripTarget((j+1)/12)),f-j);
      for(let k=0;k<2;k++){
        const {x,z,dir}=workStation(kind,k,{});
        const grip=palm.clone().applyAxisAngle(new Vector3(0,1,0),-dir).add(new Vector3(x,0,z));
        const handle=p(rig.winch[1-k],winch.r,0,winch.pin);
        assert.ok(distance(grip,handle)<.0026);
      }
    }
  }
});
