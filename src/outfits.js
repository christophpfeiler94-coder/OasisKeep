// What an army has learned shows on its soldiers: the bowyer's composite bows, forged heads on arrow and spear, watered blades.
// A posed figure is baked with his weapons in his hands (unit-weapons.js, rider-rig.js), so the first time one is needed his whole
// set of poses is made again: the old weapon is found in each pose by its texture coordinates, its place and turn are read off
// it, and the new one goes into the same grip. The body stays the same, corner for corner.
import * as T from 'three';
import { toolMesh,asGear,gearTag,WATERED,EMBER } from './forge.js';
import { finishes,finishId } from './surface-library.js';
import { loadWorkshop } from './workshop.js';
import { bowstring } from './unit-weapons.js';

const {min,max,abs,hypot}=Math;
export const BOWMEN=new Set(['archer','horsearcher']),SPEARMEN=new Set(['spearman','halberdier','immortal']),SWORDSMEN=new Set(['swordsman','camelknight']);
const LINES={archer:['astronomy','arrows','firearrows'],horsearcher:['astronomy','arrows'],
  spearman:['spearheads','shafts','buttspikes','blades'],halberdier:['spearheads','shafts','buttspikes','blades'],immortal:['spearheads','shafts','buttspikes','blades'],
  swordsman:['blades'],camelknight:['blades']};
export const dressed=kind=>LINES[kind]||null;
// '' for a soldier as he is recruited, else the levels of the lines that show on him, one digit each.
export function lookKey(kind,level){
  const lines=LINES[kind];if(!lines)return '';
  const key=lines.map(k=>min(9,level(k)|0)).join('');
  return /[1-9]/.test(key)?key:'';
}
const levelsOf=(kind,key)=>Object.fromEntries(LINES[kind].map((k,i)=>[k,+key[i]||0]));

// ---------- the armoury ----------
let set=null,job=null;
export const loadArsenal=()=>job||=loadWorkshop('arsenal').then(s=>{set=Object.fromEntries(Object.entries(s).map(([k,g])=>[k,asGear(g)]));}).catch(e=>{job=null;throw e;});
export function installArsenal(s){set=Object.fromEntries(Object.entries(s).map(([k,g])=>[k,asGear(g)]));}
const piece=name=>set[name].clone();
const STEEL=finishId(finishes.steel);
const finishOf=a=>a>=gearTag?Math.floor(a-gearTag)%32:-1;
// The smith's steel by level: as forged, polished, blued with a faint grain, dark watered steel.
const TEMPER=[[.8,.8,.8,.12,0],[1.05,1.06,1.08,-.05,0],[.86,.93,1.02,-.02,1],[.5,.53,.6,.02,1]];
function temper(g,level,worn=false){ // worn: a weapon of the first equipment, whose steel has no finish of its own
  const w=g.attributes._wcol.clone(),[r,gr,b,rough,water]=TEMPER[level];
  for(let i=0;i<w.count;i++){
    const a=w.getW(i),f=finishOf(a);
    if(f!==WATERED&&!(worn&&f===STEEL&&max(w.getX(i),w.getY(i),w.getZ(i))<1.35*min(w.getX(i),w.getY(i),w.getZ(i))))continue;
    const part=a-Math.floor(a);
    w.setXYZW(i,w.getX(i)*r,w.getY(i)*gr,w.getZ(i)*b,gearTag+(water?WATERED:STEEL)+min(.86,max(.14,part+rough*.75)));
  }
  g.setAttribute('_wcol',w);return g;
}
const move=(g,x,y,z)=>{const p=g.attributes.position=g.attributes.position.clone();for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z);return g;};
const sized=(g,x,y=x,z=x)=>{const p=g.attributes.position=g.attributes.position.clone(),n=g.attributes.normal=g.attributes.normal.clone(),v=new T.Vector3();
  for(let i=0;i<p.count;i++){p.setXYZ(i,p.getX(i)*x,p.getY(i)*y,p.getZ(i)*z);v.set(n.getX(i)/x,n.getY(i)/y,n.getZ(i)/z).normalize();n.setXYZ(i,v.x,v.y,v.z);}return g;};
const tinted=(g,r,gr,b)=>{const w=g.attributes._wcol=g.attributes._wcol.clone();for(let i=0;i<w.count;i++)w.setXYZ(i,w.getX(i)*r,w.getY(i)*gr,w.getZ(i)*b);return g;};
function join(list){
  let n=0,m=0;for(const g of list){n+=g.attributes.position.count;m+=g.index.count;}
  const out=new T.BufferGeometry(),index=new Uint32Array(m);
  for(const [name,size] of [['position',3],['normal',3],['uv',2],['_wcol',4]]){
    const a=new Float32Array(n*size);let o=0;for(const g of list){const b=g.attributes[name];for(let i=0;i<b.count*size;i++)a[o++]=b.array[i];}
    out.setAttribute(name,new T.BufferAttribute(a,size));
  }
  let at=0,o=0;for(const g of list){for(const i of g.index.array)index[o++]=i+at;at+=g.attributes.position.count;}
  out.setIndex(new T.BufferAttribute(index,1));return out;
}

// ---------- the old weapon in a pose ----------
// Where the corners of a mesh begin in a figure, found by the texture coordinates it kept.
export function blockOf(uv,mesh,from=0){
  const m=mesh.attributes.uv,n=m.count,same=(i,k)=>abs(uv.getX(i+k)-m.getX(k))+abs(uv.getY(i+k)-m.getY(k))<1e-4;
  for(let i=from;i+n<=uv.count;i++){
    let k=0;while(k<n&&same(i,k))k++;
    if(k===n)return i;
  }
  return -1;
}
// The turn, size and place that carry a mesh to its corners in the figure (least squares, then made rigid).
export function placeOf(p,at,mesh){
  const q=mesh.attributes.position,n=q.count,a=new Float64Array(3),b=new Float64Array(3);
  for(let i=0;i<n;i++)for(let k=0;k<3;k++){a[k]+=q.array[i*3+k]/n;b[k]+=p.array[(at+i)*3+k]/n;}
  const S=new T.Matrix3().set(0,0,0,0,0,0,0,0,0),C=S.clone(),s=S.elements,c=C.elements;
  for(let i=0;i<n;i++)for(let r=0;r<3;r++)for(let k=0;k<3;k++){
    const x=q.array[i*3+k]-a[k];s[k*3+r]+=(q.array[i*3+r]-a[r])*x;c[k*3+r]+=(p.array[(at+i)*3+r]-b[r])*x;
  }
  const A=C.multiply(S.invert()),e=A.elements;
  const y=new T.Vector3(e[3],e[4],e[5]),x=new T.Vector3(e[0],e[1],e[2]),size=y.length();
  if(!(size>1e-7))return null;
  y.divideScalar(size);x.addScaledVector(y,-x.dot(y)).normalize();
  const z=new T.Vector3().crossVectors(x,y),o=new T.Vector3(...b).sub(new T.Vector3(...a).applyMatrix3(A));
  return {x,y,z,o,size};
}
const at=(f,x,y,z)=>f.o.clone().addScaledVector(f.x,x).addScaledVector(f.y,y).addScaledVector(f.z,z);
// A mesh written into the new figure in that place, bent on the way if asked.
function lay(out,from,g,f,size=f.size,bend=null){
  const p=g.attributes.position.array,n=g.attributes.normal.array,{x,y,z,o}=f,P=out.p,N=out.n,v=[0,0,0];
  for(let i=0,k=from*3;i<p.length;i+=3,k+=3){
    v[0]=p[i];v[1]=p[i+1];v[2]=p[i+2];if(bend)bend(v);
    const a=v[0]*size,b=v[1]*size,c=v[2]*size,d=n[i],e=n[i+1],h=n[i+2];
    P[k]=o.x+x.x*a+y.x*b+z.x*c;P[k+1]=o.y+x.y*a+y.y*b+z.y*c;P[k+2]=o.z+x.z*a+y.z*b+z.z*c;
    N[k]=x.x*d+y.x*e+z.x*h;N[k+1]=x.y*d+y.y*e+z.y*h;N[k+2]=x.z*d+y.z*e+z.z*h;
  }
}

// ---------- bows ----------
// tip: where the string is tied; knee: where it lies against the limb while the bow is at rest; rest: the string behind the grip.
const BOWS=[{tip:[.307,-.057],knee:[.262,-.059],rest:-.059,flex:0,cord:[.56,.388,.166]},
  {tip:[.321,-.0585],knee:[.278,-.0785],rest:-.08,flex:.045,cord:[.62,.47,.27],serving:[.1,.06,.03]},
  {tip:[.3745,-.0425],knee:[.306,-.085],rest:-.0875,flex:.055,cord:[.66,.56,.4],serving:[.27,.008,.028]}];
const CORD=7,LOOP=6;
function cordMesh(bow){ // both halves: rings from tip to nock, the last ones wrapped for the fingers
  const pos=[],uv=[],w=[],index=[],tag=gearTag+finishId(finishes.rope)+.7;
  for(let s=0;s<2;s++)for(let r=0;r<CORD;r++)for(let j=0;j<=LOOP;j++){
    const n=pos.length/3;pos.push(0,0,0);uv.push(j/LOOP*.12,r*.45);w.push(...(r>CORD-3&&bow.serving||bow.cord),tag);
    if(r&&j)index.push(n-LOOP-2,n-LOOP-1,n-1,n-LOOP-1,n,n-1);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(pos.slice(),3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('_wcol',new T.Float32BufferAttribute(w,4));g.setIndex(index);return g;
}
function layCord(out,from,ends,side,size){
  let k=from*3;
  for(const [tip,knee,nock] of ends){
    // At rest the string lies on the knee of the limb; drawn, it runs clear of it.
    const down=nock.clone().sub(tip),t=min(.9,knee.clone().sub(tip).dot(down)/down.lengthSq()),clear=tip.clone().addScaledVector(down,t),mid=knee.on(clear)?knee:clear;
    const serve=mid.clone().sub(nock).setLength(min(.055*size,mid.distanceTo(nock)*.5)).add(nock);
    const path=[tip,mid,mid.clone().lerp(serve,.5),serve,serve,nock,nock];
    for(let r=0;r<CORD;r++){
      const dir=(r<2?mid.clone().sub(tip):nock.clone().sub(mid)).normalize(),u=side.clone().addScaledVector(dir,-side.dot(dir)).normalize(),w=dir.clone().cross(u);
      const wide=(r>3?.0034:.0021)*size,c=path[r];
      for(let j=0;j<=LOOP;j++){
        const a=j/LOOP*Math.PI*2,x=Math.cos(a),y=Math.sin(a);
        for(const v of ['x','y','z']){const n=u[v]*x+w[v]*y;out.p[k]=c[v]+n*wide;out.n[k++]=n;}
      }
    }
  }
}
function bowPlan(kind,L){
  const spec=BOWS[L.astronomy],own=!L.astronomy,bow=own?null:piece('bow'+L.astronomy),line=own?null:cordMesh(spec);
  const old=toolMesh('bow'),oldArrow=toolMesh('arrow'),cord=bowstring(new T.Vector3(),new T.Vector3(0,.3,0),new T.Vector3(1,0,0));
  let arrow=L.arrows?piece('arrow'+L.arrows):L.firearrows?oldArrow.clone():null;
  if(arrow&&L.firearrows)arrow=join([arrow,piece('tow')]);
  const N=cord.attributes.position.count,add=[bow,line,arrow].filter(Boolean),L0=own?0:max(...bow.attributes.position.array.filter((_,i)=>i%3===1));
  return {add,find(uv){
    const b=blockOf(uv,old),a=blockOf(uv,oldArrow);if(b<0||a<0)return null;
    const strings=kind==='archer'?b+old.attributes.position.count:a-2*N;
    return {b,a,cut:[...(own?[]:[[b,old.attributes.position.count],[strings,2*N]]),...(arrow?[[a,oldArrow.attributes.position.count]]:[])]};
  },dress(p,spot,out,from){
    const f=placeOf(p,spot.b,old),shot=placeOf(p,spot.a,oldArrow),size=f.size,full=kind==='archer'?size:size*.55/.725,part=shot?min(1,shot.size/full):0;
    let nock=shot?shot.o:at(f,0,0,-.059*size);
    if(!own){
      const drawn=min(1,max(0,(-nock.clone().sub(f.o).dot(f.z)/size-.1)/.24)),k=1.8;
      if(part<.1)nock=at(f,0,0,spec.rest*size);
      const bend=v=>{const e=min(1.1,abs(v[1])/L0)**k*drawn;v[2]-=spec.flex*e;v[1]*=1-.085*e;};
      lay(out,from,bow,f,size,drawn?bend:null);from+=bow.attributes.position.count;
      const point=(y,z,s)=>{const v=[0,y*s,z];bend(v);return at(f,0,v[1]*size,v[2]*size);};
      layCord(out,from,[-1,1].map(s=>{const knee=point(spec.knee[0],spec.knee[1],s);knee.on=clear=>clear.clone().sub(knee).dot(f.z)>0;return [point(spec.tip[0],spec.tip[1],s),knee,nock];}),f.x,size);
      from+=line.attributes.position.count;
    }
    if(arrow){
      const g=shot&&part>=.1?shot:{...f,y:f.z,z:f.y.clone().negate(),size:1e-4};
      lay(out,from,arrow,{...g,o:nock},part>=.1?g.size:1e-4*size);
    }
  }};
}

// ---------- blades ----------
function bladePlan(kind,L){
  const add=[temper(piece('sabre'+L.blades),L.blades)],olds=(kind==='swordsman'?['gilded','hammered','damascus']:['gilded']).map(toolMesh);
  return {add,find(uv){for(const old of olds){const b=blockOf(uv,old);if(b>=0)return {b,old,cut:[[b,old.attributes.position.count]]};}return null;},
    dress(p,spot,out,from){lay(out,from,add[0],placeOf(p,spot.b,spot.old));}};
}

// ---------- spears and halberds, in heads of the man who carries them ----------
const HEAD=[.166,.182,.22,.274];
function poleMesh(L,foot,tip,thick,halberd){
  const list=[],heads=L.spearheads||(halberd||L.blades?1:0),edge=L.blades,head=HEAD[heads];
  tip+=.095*L.shafts+(heads>1?(heads-1)*.018:0);
  const base=tip-head*thick,start=foot+(L.buttspikes?.105*thick:0),wood=[[1.35,1.45,1.5],[1,1,1],[.72,.66,.62]][L.shafts];
  const shaft=sized(tinted(piece('shaft'),...wood),thick,base-start+.012,thick),uv=shaft.attributes.uv=shaft.attributes.uv.clone();
  for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)*(base-start));
  list.push(move(shaft,0,start,0));
  const put=(g,y)=>list.push(move(thick===1?g:sized(g,thick),0,y,0));
  put(temper(piece('spear'+heads),edge),base);
  put(L.buttspikes?piece('buttspike'):piece('cap'),start);
  if(halberd)put(temper(piece('axe'+(edge||1)),edge),base-(.115+[.03,.034,.05,.072][heads])*thick);
  // whipping in the colours of the lord where the hands go, one more band for every better shaft
  for(let i=0;i<L.shafts;i++)put(piece('bands'),halberd?mix(start,base,.62-.36*i):mix(start,base,.74-.52*i));
  return join(list);
}
const mix=(a,b,t)=>a+(b-a)*t;
function polePlan(kind,L,um){
  const old=toolMesh(kind==='halberdier'?'halberd':'gilded_spear'),mesh=kind==='halberdier'?old.toNonIndexed():old;
  const box=new T.Box3().setFromBufferAttribute(mesh.attributes.position);
  let add=null;
  const make=size=>poleMesh(L,box.min.y*size,box.max.y*size,1,kind==='halberdier');
  // Only the smith has been at work: the spear stays, its steel is his.
  if(!L.spearheads&&!L.shafts&&!L.buttspikes&&kind==='spearman')add=temper(old.clone(),L.blades,true);
  const own=!!add,H=um.height;
  return {get add(){return [add];},find(uv,p){
    const b=blockOf(uv,mesh);if(b<0)return null;
    if(!add)add=make(placeOf(p,b,mesh).size/H);
    return {b,cut:[[b,mesh.attributes.position.count]]};
  },dress(p,spot,out,from){const f=placeOf(p,spot.b,mesh);lay(out,from,add,f,own?f.size:H);}};
}

const plan=(kind,L,um)=>BOWMEN.has(kind)?bowPlan(kind,L):SWORDSMEN.has(kind)?bladePlan(kind,L):polePlan(kind,L,um);
let breath=0;
const breathe=async()=>{if(performance.now()-breath>7){await new Promise(r=>setTimeout(r,0));breath=performance.now();}};

// The unit's set of poses with what he has learned in his hands, or null if his weapon is not to be found.
export async function dress(kind,key,um){
  if(!set)await loadArsenal();
  const L=levelsOf(kind,key),work=plan(kind,L,um),frames={},done=new Map();let shared=null;
  breath=performance.now();
  const names=Object.keys(um.frames).filter(f=>!f.includes('~'));                    // one pattern of blade for all who learned it
  for(const name of names){
    const g=um.frames[name];if(done.has(g)){frames[name]=done.get(g);continue;}
    const {position:p,normal:n,uv,_wcol:w}=g.attributes;
    const spot=work.find(uv,p);if(!spot)return null;
    const cut=spot.cut.sort((a,b)=>a[0]-b[0]),kept=p.count-cut.reduce((s,c)=>s+c[1],0);
    const add=work.add,total=kept+add.reduce((s,a)=>s+a.attributes.position.count,0);
    const runs=[];let last=0;for(const [a,c] of cut){if(a>last)runs.push([last,a]);last=a+c;}if(last<p.count)runs.push([last,p.count]);
    if(!shared||shared.total!==total){
      const map=new Int32Array(p.count).fill(-1),U=new Float32Array(total*2),W=new Float32Array(total*4),index=[];let o=0;
      for(const [a,b] of runs){U.set(uv.array.subarray(a*2,b*2),o*2);if(w)W.set(w.array.subarray(a*4,b*4),o*4);for(let i=a;i<b;i++)map[i]=o++;}
      const ix=g.index.array;for(let i=0;i<ix.length;i+=3)if(map[ix[i]]>=0&&map[ix[i+1]]>=0&&map[ix[i+2]]>=0)index.push(map[ix[i]],map[ix[i+1]],map[ix[i+2]]);
      for(const a of add){U.set(a.attributes.uv.array,o*2);W.set(a.attributes._wcol.array,o*4);for(const i of a.index.array)index.push(i+o);o+=a.attributes.position.count;}
      shared={total,uv:new T.BufferAttribute(U,2),w:new T.BufferAttribute(W,4),index:new T.BufferAttribute(total<65536?Uint16Array.from(index):Uint32Array.from(index),1)};
    }
    const out={p:new Float32Array(total*3),n:new Float32Array(total*3)};let o=0;
    for(const [a,b] of runs){out.p.set(p.array.subarray(a*3,b*3),o*3);out.n.set(n.array.subarray(a*3,b*3),o*3);o+=b-a;}
    work.dress(p,spot,out,kept);
    const h=new T.BufferGeometry();
    h.setAttribute('position',new T.BufferAttribute(out.p,3));h.setAttribute('normal',new T.BufferAttribute(out.n,3));
    h.setAttribute('uv',shared.uv);h.setAttribute('_wcol',shared.w);h.setIndex(shared.index);
    h.userData={...g.userData};h.computeBoundingSphere();done.set(g,h);frames[name]=h;
    await breathe();
  }
  return {...um,nv:1,frames,lo:null,body:um};
}
export const burning=(kind,key)=>kind==='archer'&&key[2]==='1';
