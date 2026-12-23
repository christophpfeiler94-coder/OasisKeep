// The photographed goats and children: their files, their poses and the timing that moves them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile,stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import { herd,herdPose,coats,yard,trough,drinkRate } from '../src/herd.js';
import { chases } from '../src/street-life.js';

await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const frames={},size={};
for(const kind of ['nanny','billy','boy','girl']){
  const url=new URL('../assets/models/'+kind+'.js',import.meta.url);
  size[kind]=(await stat(url)).size;
  const doc=await io.readBinary(Buffer.from((await import(url)).default,'base64'));await doc.transform(dequantize());
  frames[kind]={};
  for(const node of doc.getRoot().listNodes()){
    const mesh=node.getMesh();if(!mesh)continue;
    const p=mesh.listPrimitives()[0],m=node.getWorldMatrix(),a=p.getAttribute('POSITION'),v=[];
    for(let i=0,e=[];i<a.getCount();i++){a.getElement(i,e);v.push([m[0]*e[0]+m[12],m[5]*e[1]+m[13],m[10]*e[2]+m[14]]);}
    frames[kind][mesh.getName()||node.getName()]={v,triangles:p.getIndices().getCount()/3};
  }
}
const low=(f,at=()=>true)=>Math.min(...f.v.filter(at).map(p=>p[1]));

test('goats and children are light enough to stream and carry every pose the game asks for',()=>{
  const need={nanny:['idle','look0','look1','look2','lower0','lower4','graze0','graze1','sip0','sip3'],boy:['idle','walk7','run7','kick7']};
  need.billy=need.nanny;need.girl=need.boy;
  for(const kind in frames){
    assert.ok(size[kind]<2.4e6,kind+' '+size[kind]);
    const all=Object.values(frames[kind]),n=all[0].v.length;
    for(const f of all){assert.ok(f.triangles<=9000);assert.equal(f.v.length,n);}
    for(const name of need[kind])assert.ok(frames[kind][name],kind+' '+name);
  }
});

test('hooves stay on the yard, the grazers reach the grass and the drinker the water',()=>{
  const water=trough[1]-yard,rim=.171,edge=trough[2]-trough[4]/2-herd[0].z;
  for(const kind of ['nanny','billy'])for(const [name,f] of Object.entries(frames[kind]))
    assert.ok(low(f)>-.004&&low(f)<.002,kind+' '+name+' '+low(f));
  for(const kind of ['nanny','billy'])assert.ok(low(frames[kind].lower4,p=>p[2]>.24)<.035);
  assert.equal(coats[0][0],'nanny');assert.ok(herd[0].drink&&herd[0].size===1);
  const muzzle=low(frames.nanny.sip2,p=>p[2]>.3),over=low(frames.nanny.sip2,p=>p[2]>edge-.01&&p[2]<edge+.025);
  assert.ok(muzzle<water&&muzzle>water-.012,'muzzle '+muzzle);
  assert.ok(over>rim,'rim '+over);
});

test('the herd never jumps between poses, and the drinker is down while the trough ripples',()=>{
  for(let g=0;g<herd.length;g++){
    const set=frames[coats[g][0]];let last=null,down=0,looked=0;
    for(let i=0;i<2400;i++){
      const k=herdPose({},g,i*.025);
      assert.ok(set[k.from]&&set[k.to],k.from+' '+k.to);assert.ok(k.mix>=0&&k.mix<=1);
      const a=set[k.from].v,b=set[k.to].v,now=[];
      for(let j=0;j<a.length;j+=211)for(let c=0;c<3;c++)now.push(a[j][c]*(1-k.mix)+b[j][c]*k.mix);
      if(last)for(let j=0;j<now.length;j++)assert.ok(Math.abs(now[j]-last[j])<.05,`goat ${g} at ${i*.025}: ${k.from} ${k.to}`);
      last=now;
      if(/graze|lower4|sip2|sip3/.test(k.from))down++;
      if(/look/.test(k.from+k.to))looked++;
      if(herd[g].drink&&Math.cos(i*.025*drinkRate)>.2)assert.ok(/sip/.test(k.from)&&/sip/.test(k.to));
    }
    assert.ok(down>700&&looked>200,`goat ${g} ${down} ${looked}`);
  }
});

test('children stand 1 tall, keep their feet down and swing a foot through the ball',()=>{
  for(const kind of ['boy','girl']){
    const f=frames[kind];
    assert.ok(Math.abs(Math.max(...f.idle.v.map(p=>p[1]))-1)<.01);
    for(const [name,x] of Object.entries(f))assert.ok(low(x)>-.002&&low(x)<.06,kind+' '+name+' '+low(x));
    const toe=n=>Math.max(...f['kick'+n].v.filter(p=>p[1]<.35).map(p=>p[2]));
    assert.ok(toe(3)>toe(0)+.12&&toe(3)>toe(7)+.12);
  }
  assert.deepEqual([0,3,4,10,11,20].map(chases),[0,0,1,1,2,2]);
});
