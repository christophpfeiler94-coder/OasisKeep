// The photographed goats and children: their files, their poses and the timing that moves them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import { MeshoptDecoder } from 'meshoptimizer';
import { flocks, birdAt, STRIDE } from '../src/poultry.js';
import { herd,herdPose,coats,yard,trough,drinkRate } from '../src/herd.js';
import { chases } from '../src/street-life.js';

await MeshoptDecoder.ready;
const TYPES={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
// the positions of every frame in a packed GLB: compressed buffer views, whole-number coordinates, one node per mesh
function readFrames(glb){
  const n=glb.readUInt32LE(12),doc=JSON.parse(glb.subarray(20,20+n)),bin=glb.subarray(28+n),views=new Map(),out={};
  const view=i=>{
    if(!views.has(i)){
      const v=doc.bufferViews[i],c=v.extensions.EXT_meshopt_compression,at=c.byteOffset??0,bytes=new Uint8Array(c.count*c.byteStride);
      MeshoptDecoder.decodeGltfBuffer(bytes,c.count,c.byteStride,bin.subarray(at,at+c.byteLength),c.mode,c.filter);views.set(i,bytes);
    }
    return views.get(i);
  };
  for(const node of doc.nodes){
    if(node.mesh===undefined)continue;
    assert.ok(!node.children&&!node.rotation&&!node.matrix);
    const mesh=doc.meshes[node.mesh],part=mesh.primitives[0],a=doc.accessors[part.attributes.POSITION],T=TYPES[a.componentType];
    const bytes=view(a.bufferView),stride=doc.bufferViews[a.bufferView].byteStride??3*T.BYTES_PER_ELEMENT,most=a.normalized?2**(8*T.BYTES_PER_ELEMENT-(T.name[0]==='I'?1:0))-1:1,v=[];
    for(let i=0;i<a.count;i++){
      const e=new T(bytes.buffer,(a.byteOffset??0)+i*stride,3);
      v.push([0,1,2].map(k=>e[k]/most*(node.scale?.[k]??1)+(node.translation?.[k]??0)));
    }
    out[mesh.name||node.name]={v,triangles:doc.accessors[part.indices].count/3};
  }
  return out;
}
const frames={},size={};
for(const kind of ['nanny','billy','boy','girl','hen','rooster','dove','eagle']){
  const url=new URL('../assets/models/'+kind+'.js',import.meta.url);
  size[kind]=(await stat(url)).size;
  frames[kind]=readFrames(Buffer.from((await import(url)).default,'base64'));
}
const low=(f,at=()=>true)=>Math.min(...f.v.filter(at).map(p=>p[1]));

test('goats, poultry and children are light enough to stream and carry every pose the game asks for',()=>{
  const need={nanny:['idle','look0','look1','look2','lower0','lower4','graze0','graze1','sip0','sip3'],boy:['idle','walk7','run7','kick7']};
  need.billy=need.nanny;need.girl=need.boy;
  need.hen=['idle','look0','look1','look2','walk7','stoop0','stoop2','peck0','peck1'];need.rooster=[...need.hen,'crow0','crow1'];
  need.dove=need.eagle=['idle','glide0','glide1',...Array.from({length:8},(_,i)=>'flap'+i)];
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

test('hen and rooster peck the ground on flat feet, never jump between poses, and their feet follow the ground',()=>{
  for(const kind of ['hen','rooster']){
    const f=frames[kind],beak=f.idle.v.map((p,i)=>[p[2],i]).sort((a,b)=>b[0]-a[0]).slice(0,12).map(q=>q[1]);
    for(const [name,x] of Object.entries(f))assert.ok(low(x)>-.002&&low(x)<.002,kind+' '+name+' '+low(x));
    const tip=n=>Math.min(...beak.map(i=>f[n].v[i][1]));
    assert.ok(tip('peck0')<.012&&tip('peck1')>.025&&tip('peck1')<.05,`${tip('peck0')} ${tip('peck1')}`);
    // a foot on the ground goes back an eighth of the stride from one key to the next
    const sole=f.walk1.v.map((p,i)=>i).filter(i=>f.walk1.v[i][0]>.005&&f.walk1.v[i][1]<.003&&f.walk2.v[i][1]<.003);
    assert.ok(sole.length>20);
    const back=sole.reduce((n,i)=>n+f.walk1.v[i][2]-f.walk2.v[i][2],0)/sole.length;
    assert.ok(Math.abs(back-STRIDE[kind]/8)<.0012,kind+' '+back);
  }
  for(const flock of flocks)flock.forEach((one,i)=>{
    const set=frames[one.kind];let last=null;
    for(let t=0;t<60;t+=.02){
      const k={};birdAt({},k,one,i,t);
      assert.ok(set[k.from]&&set[k.to],k.from+' '+k.to);assert.ok(k.mix>=0&&k.mix<=1);
      const a=set[k.from].v,b=set[k.to].v,now=[];
      for(let j=0;j<a.length;j+=211)for(let c=0;c<3;c++)now.push(a[j][c]*(1-k.mix)+b[j][c]*k.mix);
      if(last)for(let j=0;j<now.length;j++)assert.ok(Math.abs(now[j]-last[j])<.025,`${one.kind} at ${t.toFixed(2)}: ${k.from} ${k.to}`);
      last=now;
    }
  });
});

test('the birds in the air beat both wings alike, hold the body still and keep their feathers whole',()=>{
  for(const [kind,span] of [['dove',.5],['eagle',1.25]]){
    const set=frames[kind],rest=set.glide0.v,wide=f=>Math.max(...f.v.map(p=>p[0]))-Math.min(...f.v.map(p=>p[0]));
    const tip=(f,g)=>{const far=f.v.filter((_,i)=>g*rest[i][0]>span*.42);return far.reduce((a,p)=>a+p[1],0)/far.length;};
    assert.ok(wide(set.glide0)>span*.85&&wide(set.glide0)<=span*1.02,kind+' '+wide(set.glide0));
    const heights=[];
    for(let i=0;i<8;i++){
      const f=set['flap'+i],l=tip(f,1),r=tip(f,-1);heights.push(l);
      assert.ok(Math.abs(l-r)<span*.05,`${kind} flap${i}: ${l} ${r}`);
      f.v.forEach((p,j)=>{if(Math.abs(rest[j][0])<span*.03)assert.ok(Math.hypot(...p.map((v,k)=>v-rest[j][k]))<span*.09,kind+' body');});
    }
    assert.ok(Math.max(...heights)>span*.15&&Math.min(...heights)<-span*.1,heights.join());
  }
});
