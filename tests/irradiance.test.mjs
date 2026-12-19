import test from 'node:test';
import assert from 'node:assert/strict';
import { bakeTransport, solveProbes, surfaces } from '../src/irradiance.js';
import { rotateSky, temperature } from '../src/sky-probe.js';
import { MAP_W as W, MAP_H as H, TERRAIN } from '../src/defs.js';
import hdr from '../assets/materials/sky-sh.js';

const sample=(sh,x,y,z,c)=>[.282095,.488603*y,.488603*z,.488603*x,1.092548*x*y,1.092548*y*z,
  .315392*(3*z*z-1),1.092548*x*z,.546274*(x*x-y*y)].reduce((v,b,i)=>v+b*sh[3*i+c],0);
test('day and night spherical harmonics rotate with the horizon and preserve energy',()=>{
  for(const sh of [hdr.day,hdr.night])for(const a of [-1.22,0,.7,1.43,3.8]){
    const rot=rotateSky(sh,a),s=Math.sin(a),c=Math.cos(a);
    for(const [x,y,z] of [[0,0,1],[0,1,0],[.6,0,.8],[.8,.6,0]])for(let k=0;k<3;k++){
      assert.ok(Math.abs(sample(rot,x,y,z,k)-sample(sh,x*c-z*s,y,z*c+x*s,k))<1e-6);
      assert.equal(rot[k],sh[k]);
    }
  }
  assert.ok(temperature(2400)[0]>temperature(2400)[2]);
  assert.ok(temperature(8300)[0]<temperature(8300)[2]);
  for(const k of [1800,2300,3700,5100,6700,12500,30000])assert.ok(temperature(k).every(v=>v>=0&&v<=1));
});

test('irradiance shares bounce colour and keeps occlusion independent of sun direction',()=>{
  const state={map:{terrain:new Uint8Array(W*H)},buildings:new Map()};
  const building={x:65,y:55,w:2,h:17,type:'reservoir',hp:100,maxHp:100};
  state.buildings.set(1,building);
  state.map.terrain.fill(TERRAIN.FERTILE,20*W,30*W);
  const surface=surfaces(state,{reservoir:3.4}),cache=bakeTransport(surface);
  const a=solveProbes(cache,[1,.65,0],1),b=solveProbes(cache,[-1,.65,0],1),extra=solveProbes(cache,[-1,.65,0],3);
  const wall=4*(W*63+65),base=wall-4,flat=base-128;
  assert.equal(a.length,4*W*H*4);
  assert.ok(cache.bent[base]<126,'open sky points away from the parapet');
  assert.ok(a[base+3]<a[flat+3]);
  assert.ok(a[wall+3]<a[base+3]);
  assert.ok(a[base]<b[base],'rotation changes the indirect light beside the wall');
  assert.equal(a[base+3],b[base+3]);
  assert.ok(a[base+2]/a[base]>a[flat+2]/a[flat],'blue glaze tints the adjacent ground');
  assert.ok(extra[flat]>b[flat]&&extra[flat]<b[flat]*1.3);
  assert.ok(extra[4*(25*W+25)+1]>extra[4*(25*W+25)],'green bounce over irrigated ground');
  assert.ok(a[base+3+3*4*W*H]>a[base+3],'roof level sees more sky');
});

import { cloudNoise,hazeSettings } from '../src/clouds.js';
test('cloud cover is repeatable, tileable and responds to weather and the frame budget',()=>{
  const n=512,a=cloudNoise(n),b=cloudNoise(n);
  assert.deepEqual(a,b);
  let edge=0,inner=0;
  for(let i=0;i<n;i++){
    edge+=Math.abs(a[i*n]-a[i*n+n-1])+Math.abs(a[i]-a[i+n*(n-1)]);
    inner+=Math.abs(a[i*n+15]-a[i*n+16])+Math.abs(a[i+n*33]-a[i+n*34]);
  }
  assert.ok(edge<1.6*inner);
  const desert=hazeSettings(1,0,0,0,true,true),rain=hazeSettings(1,0,1,0,true,true);
  assert.ok(rain.density>desert.density && rain.strength>desert.strength && rain.coverage<desert.coverage);
  assert.equal(hazeSettings(1,0,0,0,false,true).clouds,0);
  assert.equal(hazeSettings(1,1,0,1,true,false).strength,0);
});
