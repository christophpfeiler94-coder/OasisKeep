import test from 'node:test';
import assert from 'node:assert/strict';
import { ConeGeometry,CylinderGeometry,SphereGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { capGeometry,plumeGeometry } from '../src/insignia.js';
import { helmetProfile } from '../src/helmet-fit.js';
import { headgear } from '../src/regalia.js';
import { turbans,wound,seamAt } from '../src/turban.js';
import { crown } from '../src/sockets.js';

// a plain round helmet, its tip at y=.6, with a spear standing beside the head
const helmet=()=>{
  const cap=new SphereGeometry(.06,24,16).translate(0,.54,0),spear=new CylinderGeometry(.004,.004,.7,6).translate(-.04,.35,-.12);
  const man=mergeGeometries([cap,spear]);man.userData.crownWidth=.07;return man;
};
function sound(g,name,most=2200){
  const n=g.attributes.position.count;
  for(const part of ['position','normal','uv','_paint','_finish'])
    assert.ok(g.attributes[part].count===n&&g.attributes[part].array.every(Number.isFinite),name+' '+part);
  const N=g.attributes.normal;for(let i=0;i<n;i++)assert.ok(Math.abs(Math.hypot(N.getX(i),N.getY(i),N.getZ(i))-1)<.01,name+' normal '+i);
  const f=g.attributes._finish,uv=g.attributes.uv;
  for(let i=0;i<n;i++)if(f.getX(i)*255>127.5)assert.ok(uv.getX(i)>=0&&uv.getX(i)<=1&&uv.getY(i)>=0&&uv.getY(i)<=1,name+' leaves the photographed sheet');
  assert.ok(Math.max(...g.index.array)<n);assert.ok(g.index.count/3<most,name+' '+g.index.count/3);
}
test('the helmet is measured in every direction, without the spear beside it',()=>{
  const fit=helmetProfile(helmet());
  for(const depth of [.02,.04,.06])for(let a=0;a<6.2;a+=.4){
    const want=Math.sqrt(.06**2-(.06-depth)**2);
    assert.ok(Math.abs(fit.radius(a,depth)-want)<.003,`${a} ${depth}: ${fit.radius(a,depth)} for ${want}`);
  }
  assert.ok(fit.neck<.004);
});
test('every mark of experience is a clean, light mesh that hugs the helmet',()=>{
  const fit=helmetProfile(helmet());
  for(const level of [1,2,3]){
    const cap=capGeometry(level,fit),p=cap.attributes.position;sound(cap,'cap '+level);
    for(let i=0;i<p.count;i++){
      const depth=-p.getY(i);if(depth<.008)continue;         // the stem stands free above it
      const off=Math.hypot(p.getX(i),p.getZ(i))-fit.radius(Math.atan2(p.getZ(i),p.getX(i)),depth);
      assert.ok(off>-.002&&off<.008,`cap ${level} stands ${off} off the steel`);
    }
    if(level>1)sound(plumeGeometry(level),'plume '+level);
  }
});
test('the dynasties\' headgear is wound outside the helmet',()=>{
  const fit=helmetProfile(helmet());
  for(const house of ['samanid','seljuk','timurid']){
    const {solid,hair}=headgear(house,fit),p=solid.attributes.position;sound(solid,house,2600);if(hair)sound(hair,house+' loose end');
    for(let i=0;i<p.count;i++){
      const depth=-p.getY(i),r=Math.hypot(p.getX(i),p.getZ(i));
      assert.ok(depth<.085&&r<.105,house+' is out of proportion');
      if(depth>.02&&depth<.06)assert.ok(r>fit.radius(Math.atan2(p.getZ(i),p.getX(i)),depth)-.004,house+' sinks into the steel');
    }
  }
});
test('the windings of a turban cover it whole and meet at the nape',()=>{
  for(const turban of Object.values(turbans)){
    for(let q=0;q<=1;q+=.02){
      const a=wound(turban,seamAt(0),q),b=wound(turban,seamAt(1),q);
      assert.ok(a.on===b.on&&Math.abs(a.h-b.h)<1e-6);
      for(let u=0;u<1;u+=.05){const {h,on}=wound(turban,seamAt(u),q);assert.ok(h>0&&h<=1.05&&turban.windings[on]);}
    }
    assert.ok(new Set(Array.from({length:60},(_,i)=>wound(turban,seamAt(i/60),.5).on)).size>1,'cloths must cross');
  }
});
test('a fitting sinks onto a spiked helmet and ignores a spear on the back',()=>{
  const cap=new CylinderGeometry(.05,.05,.1,16).translate(0,.55,0);
  assert.ok(crown(cap).taper<.01);
  const spike=new ConeGeometry(.05,.16,16,8).translate(0,.52,0);
  const {at,taper}=crown(spike);
  assert.ok(Math.abs(at.y-.6)<1e-6&&taper>.05&&taper<=.1);
  const spear=new CylinderGeometry(.004,.004,.7,6).translate(-.04,.35,-.1),man=mergeGeometries([cap,spear]);
  man.userData.crownWidth=.07;
  assert.ok(Math.abs(crown(man).at.z)<1e-6&&Math.abs(crown(man).at.y-.6)<1e-6);
});
