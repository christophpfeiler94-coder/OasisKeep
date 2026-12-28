// What an army has learned in the hands of its soldiers (src/outfits.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { HANDS } from '../assets/models/hands.js';
import { sourceUnit } from '../tools/source-unit.mjs';
import { installForge,toolMesh,gearTag } from '../src/forge.js';
import { readWorkshop } from '../src/workshop.js';
import { addWeapons,bowstring } from '../src/unit-weapons.js';
import { compatible } from '../src/render-poses.js';
import { lookKey,dressed,placeOf,blockOf,installArsenal,dress,burning } from '../src/outfits.js';

const asset=async n=>readWorkshop(await readFile(new URL('../assets/models/'+n+'.bin',import.meta.url)));
installForge(await asset('forge'));
const arsenal=await asset('arsenal');installArsenal(arsenal);

// Keys without the last digit, the armour; full() adds it.
const TOP={archer:'230',horsearcher:'23',crossbowman:'23',spearman:'3213',halberdier:'3213',immortal:'3213',swordsman:'3',camelknight:'3'};
const full=(kind,key,armour=0)=>key+(dressed(kind).at(-1)==='armour'?armour:'');
const HEIGHT={archer:.62,spearman:.62,swordsman:.64};
const V=(p,i)=>new T.Vector3().fromBufferAttribute(p,i);
const turned=(mesh,q,size,o)=>{const g=mesh.clone();g.applyMatrix4(new T.Matrix4().compose(o,q,new T.Vector3(size,size,size)));return g;};
function joined(list){
  let n=0;const at=list.map(g=>{const a=n;n+=g.attributes.position.count;return a;}),out=new T.BufferGeometry(),index=[];
  for(const [k,size] of [['position',3],['normal',3],['uv',2],['_wcol',4]]){const a=new Float32Array(n*size);list.forEach((g,i)=>{if(g.attributes[k])a.set(g.attributes[k].array,at[i]*size);});out.setAttribute(k,new T.BufferAttribute(a,size));}
  list.forEach((g,i)=>{const m=g.index?.array||g.attributes.position.array.keys().filter(k=>k<g.attributes.position.count);for(const v of m)index.push(v+at[i]);});
  out.setIndex(index);return out;
}
// The kinds as the game bakes them, two or three poses each, to the height of the man.
const baked=new Map();
function figure(kind){
  if(!baked.has(kind))baked.set(kind,(async()=>{
    if(kind==='horsearcher'||kind==='camelknight'||kind==='halberdier'){ // baked from a rig in the game: here a body, and the weapon where he might hold it
      const frames={};
      for(const [name,a,size] of [['idle',.3,.6],['walk0',1.1,.6],['attack3',2.4,.6]]){
        const body=new T.SphereGeometry(.2,9,7),q=new T.Quaternion().setFromEuler(new T.Euler(a,.4,-a)),o=new T.Vector3(.1,.5,a/9);
        const cord=()=>bowstring(new T.Vector3(),new T.Vector3(0,.3,0),new T.Vector3(1,0,0));
        frames[name]=joined(kind!=='horsearcher'?[body,turned(kind==='halberdier'?toolMesh('halberd').toNonIndexed():toolMesh('gilded'),q,size,o)]
          :[body,turned(toolMesh('bow'),q,size,o),cord(),cord(),turned(toolMesh('arrow'),q,name==='idle'?1e-4:size,o)]);
      }
      return {height:1,frames};
    }
    const {raw}=await sourceUnit(kind);
    const bodies={idle:raw.idle.clone()};
    if(HANDS[kind])addWeapons(kind,raw,HANDS);
    const made=kind==='immortal'||kind==='crossbowman',height=kind==='immortal'?.66:kind==='crossbowman'?.64:HEIGHT[kind],body=bodies.idle;
    for(const n in raw)raw[n].rotateY(Math.PI/2);
    const box=new T.Box3().setFromBufferAttribute(body.rotateY(Math.PI/2).attributes.position),c=box.getCenter(new T.Vector3()),k=made?height:height/(box.max.y-box.min.y),frames={};
    for(const f of ['idle','walk3','attack4','attack7'])if(raw[f]){const g=frames[f]=raw[f];if(!made)g.translate(-c.x,-box.min.y,-c.z);g.scale(k,k,k);
      if(!g.attributes._wcol)g.setAttribute('_wcol',new T.BufferAttribute(new Float32Array(g.attributes.position.count*4),4));}
    return {height,frames};
  })());
  return baked.get(kind);
}

test('a recruit shows nothing; each line that shows has its digit',()=>{
  assert.equal(lookKey('archer',()=>0),'');assert.equal(lookKey('peasant',()=>3),'');
  assert.equal(lookKey('archer',l=>({astronomy:2,firearrows:1}[l])),full('archer','201'));
  assert.equal(lookKey('crossbowman',l=>l==='arrows'?3:undefined),full('crossbowman','03'));
  assert.equal(lookKey('immortal',l=>l==='shafts'?2:0),full('immortal','0200'));
  assert.equal(lookKey('swordsman',l=>l==='roads'?3:0),'');
  for(const kind in TOP)assert.equal(dressed(kind).length,full(kind,TOP[kind]).length,kind);
  for(const kind of ['peasant','ram','hakim','warelephant'])assert.equal(dressed(kind),null);
  assert.equal(burning('archer','001'),true);assert.equal(burning('archer','230'),false);assert.equal(burning('horsearcher','23'),false);
});

test('a weapon is found again in a figure, with its turn, size and place',()=>{
  for(const name of ['bow','arrow','gilded','halberd'])for(const size of [1,.55,1e-4]){
    const mesh=toolMesh(name),q=new T.Quaternion().setFromEuler(new T.Euler(.7,-1.9,2.6)),o=new T.Vector3(.31,.72,-.18);
    const body=new T.SphereGeometry(.2,9,7),held=turned(mesh,q,size,o),all=joined([body,held]),from=body.attributes.position.count;
    const b=blockOf(all.attributes.uv,mesh);assert.equal(b,from,name);
    assert.equal(blockOf(all.attributes.uv,mesh,from+1),-1);assert.equal(blockOf(body.attributes.uv,mesh),-1);
    for(const f of [placeOf(all.attributes.position,b,mesh),placeOf(all.attributes.position,Array.from({length:mesh.attributes.position.count},(_,i)=>b+i),mesh)]){
      assert.ok(Math.abs(f.size/size-1)<(size<.01?.02:1e-3),`${name} ${size}: ${f.size}`);
      assert.ok(f.o.distanceTo(o)<1e-4,name+' place');
      for(const [axis,v] of [['x',[1,0,0]],['y',[0,1,0]],['z',[0,0,1]]])assert.ok(f[axis].distanceTo(new T.Vector3(...v).applyQuaternion(q))<(size<.01?.05:2e-3),`${name} ${size} ${axis}`);
    }
  }
});

test('every piece that is asked for lies in the armoury, whole and of a sane size',async()=>{
  const source=await readFile(new URL('../src/outfits.js',import.meta.url),'utf8'),wanted=new Set();
  for(const [,name,more] of source.matchAll(/piece\('([a-z0-9]+)'(\+)?/g))if(more){const own=Object.keys(arsenal).filter(k=>k.replace(/\d$/,'')===name);assert.ok(own.length,name);own.forEach(k=>wanted.add(k));}else wanted.add(name);
  for(const n of ['bow1','bow2','prod1','prod2','arrow1','arrow2','arrow3','bolt1','bolt2','bolt3','sabre1','sabre2','sabre3','spear0','spear1','spear2','spear3','axe1','axe2','axe3'])wanted.add(n);
  for(const n of wanted)assert.ok(arsenal[n],n+' is missing');
  for(const [name,g] of Object.entries(arsenal)){
    const box=g.boundingBox,size=box.getSize(new T.Vector3()),long=Math.max(...size.toArray());
    assert.ok(long>.005&&long<1.5,`${name} ${long}`);assert.ok(g.index.count/3<12000,name);
    for(const key of ['position','normal','uv'])assert.ok(g.attributes[key].array.every(Number.isFinite),name+' '+key);
    const p=g.attributes.position,n=g.attributes.normal,ix=g.index.array;let bad=0,area=0;
    for(let i=0;i<ix.length;i+=3){
      const a=V(p,ix[i]),c=V(p,ix[i+1]).sub(a).cross(V(p,ix[i+2]).sub(a)),m=V(n,ix[i]).add(V(n,ix[i+1])).add(V(n,ix[i+2])),s=c.length();
      area+=s;if(c.dot(m)<0)bad+=s;
    }
    assert.ok(bad<.01*area,`${name}: ${(100*bad/area).toFixed(1)}% faces inwards`);
  }
});

const SHOWN={archer:['100','010','001','200',TOP.archer],horsearcher:['10',TOP.horsearcher],crossbowman:['10','01','20',TOP.crossbowman],spearman:['0001','1000','0100','0010',TOP.spearman],
  halberdier:['0001','1000',TOP.halberdier],immortal:['0100','1000',TOP.immortal],swordsman:['1','2',TOP.swordsman],camelknight:['1',TOP.camelknight]};
for(const kind in SHOWN)test(`${kind}: the body stays, corner for corner, and all poses fit together`,async()=>{
  const um=await figure(kind);
  const real=um.height<1,keys=SHOWN[kind].map(k=>full(kind,k));
  if(real&&keys[0].length>TOP[kind].length)keys.push(full(kind,TOP[kind].replace(/./g,'0'),1),full(kind,TOP[kind],3));
  for(const key of keys){
    const look=await dress(kind,key,um);assert.ok(look,`${kind} ${key}: his weapon was not found`);
    assert.equal(look.body,um);assert.deepEqual(Object.keys(look.frames).sort(),Object.keys(um.frames).filter(f=>!f.includes('~')).sort());
    const {idle}=look.frames;let kept=null;
    for(const [name,g] of Object.entries(look.frames)){
      const at=`${kind} ${key} ${name}`,old=um.frames[name],p=g.attributes.position,o=old.attributes.position;
      assert.equal(p.count,idle.attributes.position.count,at);assert.ok(compatible(idle,g),at);assert.equal(g.index,idle.index);
      for(const k of ['position','normal'])assert.ok(g.attributes[k].array.every(Number.isFinite),at+' '+k);
      assert.ok(g.index.array.every(i=>i<p.count),at);
      // the corners that stayed come first and in their order; what was cut out is the old weapon only
      let i=0,j=0;const list=[];
      while(i<p.count&&j<o.count){if(p.getX(i)===o.getX(j)&&p.getY(i)===o.getY(j)&&p.getZ(i)===o.getZ(j)&&g.attributes.uv.getX(i)===old.attributes.uv.getX(j)&&g.attributes.uv.getY(i)===old.attributes.uv.getY(j)){list.push(j);i++;}j++;}
      kept??=list;assert.ok(i>.25*o.count||um.height===1&&i>=80,`${at}: only ${i} of ${o.count} corners kept`);
      // a corner of the new piece may by chance lie where one of the old lay, so the end of the list may differ by a few
      const both=Math.min(list.length,kept.length);assert.ok(Math.abs(list.length-kept.length)<16&&list.every((v,k)=>k>=both||v===kept[k]),at+': other corners than at rest');
      const w=g.attributes._wcol;let worn=0;for(let k=i;k<p.count;k++)if(w.getW(k)>=gearTag)worn++;assert.ok(worn>0,at+' has nothing new');
      const box=new T.Box3();for(let k=i;k<p.count;k++)box.expandByPoint(V(p,k));
      const long=box.getSize(new T.Vector3()).length();assert.ok(long<2.6*um.height,`${at}: ${long}`);
      assert.ok(box.getCenter(new T.Vector3()).distanceTo(old.boundingSphere?.center||V(o,0))<1.6*um.height,at+' is not in his hands');
    }
  }
});

test('a figure without the weapon is left as it is',async()=>{
  const g=new T.SphereGeometry(.2,9,7);
  for(const kind in TOP)assert.equal(await dress(kind,full(kind,TOP[kind]),{height:1,frames:{idle:g}}),null,kind);
});
