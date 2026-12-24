// The peasant's hands. His body was cut down from five million triangles to six thousand, which left the right hand 65 of
// them: a mitten with a spike for a thumb. This script takes both hands off at the wrist in all 95 poses and sews on new
// ones, built joint by joint, which hang loose, hold, close round a tool or lie flat, as each job asks for.
//   git show 098a4e6:assets/models/peasant.js > old.js
//   node tools/peasant/hands.mjs old.js assets/models/peasant.js
// Needs: npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
import { readFileSync,writeFileSync } from 'node:fs';
import { Matrix4,Quaternion,Vector3 } from 'three';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS,EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dequantize,quantize } from '@gltf-transform/functions';
import { MeshoptDecoder,MeshoptEncoder } from 'meshoptimizer';
import { unwrapModel } from '../../src/model-stream.js';
import { HANDS } from '../../assets/models/hands.js';

const [input,output,preview]=process.argv.slice(2);
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z),mix=(a,b,t)=>a+(b-a)*t;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const deg=Math.PI/180;

// ---------- the hand ----------
// Right hand, wrist at the origin: +x to the thumb, +y to the fingers, +z out of the palm. 1 = his height.
const SIZE=.95;
const GRIP={y:.0327,z:.016};                    // where unit-weapons.js lays the haft, along x
const COLS=18;                                  // round the palm: 9 over the back from the little finger, 9 under it
const mids=[-.0170,-.0055,.0062,.0178],webs=[-.0226,-.0112,.0004,.0120,.0234];
const fingers=[                                 // little finger to index: knuckle, bone lengths, half width, splay
  {y:.0385,len:[.0172,.0100,.0092],w:.0047,splay:-9},{y:.0435,len:[.0212,.0132,.0103],w:.0053,splay:-3},
  {y:.0455,len:[.0224,.0142,.0106],w:.0056,splay:1},{y:.0432,len:[.0205,.0125,.0100],w:.0055,splay:6}];
const thumbW=[.0080,.0070,.0066,.0060];
const postures={
  relaxed:{bend:[[30,42,24],[25,38,20],[20,33,17],[14,28,14]],thumb:[[.0225,.0235,.0085],[.0268,.0385,.0135],[.0262,.0512,.0172]],pad:[-.75,-.1,.65]},
  held:{bend:[[52,58,32],[50,56,30],[46,54,28],[40,50,26]],thumb:[[.0225,.0215,.0150],[.0225,.0345,.0245],[.0165,.0455,.0290]],pad:[-.6,.1,-.6]},
  flat:{bend:[[10,12,8],[7,10,6],[5,9,5],[5,9,5]],thumb:[[.0265,.0205,.0045],[.0355,.0340,.0065],[.0395,.0465,.0070]],pad:[-.7,.3,.6]},
};
const cross=(a,b)=>V().crossVectors(a,b);
// Fingers curl joint by joint until they lie against a haft of this radius.
function gripping(radius){
  const y=GRIP.y/SIZE,z=GRIP.z/SIZE,r=radius/SIZE;
  const bend=fingers.map((f,i)=>{
    let at=[f.y,-.0025],sum=0;
    return f.len.map((l,k)=>{
      const thick=r+f.w*(k?1.0:1.06);
      let a=k?8:20;
      for(;a<(k?95:88);a++){
        const t=(sum+a)*deg,end=[at[0]+Math.cos(t)*l,at[1]+Math.sin(t)*l];
        let near=9;
        for(let s=.45;s<=1;s+=.05)near=Math.min(near,Math.hypot(mix(at[0],end[0],s)-y,mix(at[1],end[1],s)-z));
        if(near<thick)break;
      }
      sum+=a;at=[at[0]+Math.cos(sum*deg)*l,at[1]+Math.sin(sum*deg)*l];
      return a;
    });
  });
  // the thumb closes from the other side, next to the index finger
  const ring=(x,angle,more)=>[x,y+Math.cos(angle*deg)*(r+more),z+Math.sin(angle*deg)*(r+more)];
  return {bend,grip:true,thumb:[[.0262,y+Math.cos(152*deg)*(r+.0072),z+Math.sin(152*deg)*(r+.0072)],
    ring(.0278,103,.0068),ring(.0236,58,.0064)]};
}

const HEX=[[-1,.5],[0,1],[1,.5],[1,-.5],[0,-1],[-1,-.5]]; // side, back: the six corners of a finger
function build(posture){
  const P=[],add=(v)=>P.push(v.multiplyScalar(SIZE))-1,rings=[];
  const bones=fingers.map((f,i)=>{
    const [a,b,c]=posture.bend[i],turn=[a,a+b,a+b+c].map(x=>x*deg),s=f.splay*deg*(posture.grip?.25:1-clamp(a/70)*.7);
    const dir=turn.map(t=>V(Math.sin(s),Math.cos(s)*Math.cos(t),Math.cos(s)*Math.sin(t)));
    const back=t=>V(0,Math.sin(t),-Math.cos(t)),at=[V(mids[i],f.y,-.0025)];
    dir.forEach((d,k)=>at.push(at[k].clone().addScaledVector(d,f.len[k])));
    return {f,turn,dir,back,at};
  });
  // palm: four rings from the wrist, and the line of knuckles and webs
  const table=[ // y, middle, half width, height of the middle, back, palm, ball of the thumb, heel
    [-.0120,.0010,.0160,-.0020,.0100,.0092,0,0],[.0040,.0008,.0180,-.0018,.0096,.0084,.0022,.0014],
    [.0180,.0000,.0206,-.0014,.0088,.0052,.0042,.0030],[.0318,.0002,.0226,-.0020,.0082,.0046,.0012,.0024]];
  for(const [y,cx,hw,zc,dh,ph,ball,heel] of table){
    const ring=[];
    for(const under of [0,1])for(let k=0;k<9;k++){
      const j=under?8-k:k,t=(j-4)/4*76*deg,x=cx+hw*Math.sin(t);
      const bulge=ball*Math.exp(-(((x-.0125)/.0085)**2))+heel*Math.exp(-(((x+.0135)/.0085)**2));
      // the metacarpal of the thumb rises on the back of the first web
      ring.push(add(V(x,y+(j===0||j===8?.0005:0),under?zc+ph*Math.cos(t)+bulge:zc-dh*Math.cos(t)*(1-.10*Math.abs(t)))));
    }
    rings.push(ring);
  }
  const knuckles=[];
  for(const under of [0,1])for(let k=0;k<9;k++){
    const j=under?8-k:k,mid=j%2,i=mid?(j-1)/2:0;
    const near=mid?[bones[i]]:[bones[Math.max(0,j/2-1)],bones[Math.min(3,j/2)]];
    const y=near.reduce((s,b)=>s+b.at[0].y,0)/near.length,a=near.reduce((s,b)=>s+b.turn[0],0)/near.length,h=a/2;
    const x=mid?mids[i]:webs[j/2],far=mid?0:(j===0||j===8?-.001:.0035);
    if(!under)knuckles.push(add(V(x,y+far+Math.sin(h)*(mid?.0080:.0052),-.0025-Math.cos(h)*(mid?.0076:.0050))));
    else {
      const open=1-clamp(a/(80*deg)),d=mid?.0062:.0044;
      knuckles.push(add(V(x,y+far+.0062*open-Math.sin(h)*d,-.0025+Math.cos(h)*d)));
    }
  }
  rings.push(knuckles);
  const tubes=[];
  bones.forEach((b,i)=>{
    const base=[2*i,2*i+1,2*i+2,17-(2*i+2),17-(2*i+1),17-2*i].map(j=>knuckles[j]),tube=[base];
    const section=(c,t,width,back,pad,stretch=1)=>{
      const n=b.back(t),d=V(b.dir[0].x,Math.cos(t),Math.sin(t)).normalize(),side=cross(n,d).normalize();
      tube.push(HEX.map(([s,h])=>add(c.clone().addScaledVector(side,s*width).addScaledVector(n,(h>0?h*back:h*pad)*stretch))));
    };
    const w=b.f.w,[t1,t2,t3]=b.turn,on=(k,s)=>b.at[k].clone().addScaledVector(b.dir[k],b.f.len[k]*s);
    section(on(0,.52),t1,w*.97,w*.98,w*1.02);
    section(b.at[1],(t1+t2)/2,w*1.03,w*1.08/Math.cos((t2-t1)/2),w*.86);
    section(b.at[2],(t2+t3)/2,w*.93,w*.93/Math.cos((t3-t2)/2),w*.82);
    section(on(2,.52),t3,w*.90,w*.74,w*.92);
    section(on(2,.90),t3,w*.60,w*.42,w*.60);
    const end=add(on(2,1.04));tube.push([end]);tubes.push(tube);
  });
  { // the thumb grows out of the side of the palm between the wrist and the first web
    const [A,B,C]=posture.thumb.map(p=>V(...p)),root=V(.0150,.0110,.0015);
    const joint=[root,A,B,C],base=[[1,8],[1,9],[2,9],[3,9],[3,8],[2,8]].map(([r,j])=>rings[r][j]),tube=[base];
    const section=(c,d,wide,thick)=>{
      // his thumb pad faces the haft, or the side of the index finger; the nail lies opposite
      const to=posture.grip?V(c.x,GRIP.y/SIZE,GRIP.z/SIZE).sub(c):V(...posture.pad);
      const pad=to.addScaledVector(d,-to.dot(d)).normalize(),side=cross(d,pad).normalize();
      tube.push([180,125,55,0,305,235].map(a=>add(c.clone().addScaledVector(pad,Math.cos(a*deg)*thick*(Math.cos(a*deg)<0?.84:1)).addScaledVector(side,Math.sin(a*deg)*wide))));
    };
    const dir=[0,1,2].map(k=>joint[k+1].clone().sub(joint[k]).normalize()),half=(a,b)=>a.clone().add(b).normalize();
    section(A,half(dir[0],dir[1]),thumbW[0]*.94,thumbW[0]*.94);
    // the ball of the thumb: halfway between the edge of the palm and the joint, so that no part of it dips into the palm
    const swell=[.0012,.0030,.0026,.0004,.0004,.0014],joint1=tube.pop(),heart=base.concat(joint1).reduce((q,i)=>q.add(P[i]),V()).divideScalar(12);
    tube.push(base.map((i,j)=>{
      const m=P[i].clone().lerp(P[joint1[j]],.5),out=m.clone().sub(heart);out.addScaledVector(dir[0],-out.dot(dir[0])).normalize();
      return add(m.divideScalar(SIZE).addScaledVector(out,swell[j]));
    }),joint1);
    section(B,half(dir[1],dir[2]),thumbW[1]*.93,thumbW[1]*.85);
    section(B.clone().lerp(C,.55),dir[2],thumbW[2]*.95,thumbW[2]*.80);
    section(B.clone().lerp(C,.92),dir[2],thumbW[3]*.66,thumbW[3]*.55);
    tube.push([add(C.clone().addScaledVector(dir[2],.0012))]);tubes.push(tube);
  }
  return {P,rings,tubes};
}

// ---------- charts: one strip under the old sheet, 2048 x 256 ----------
const SHEET=2048,STRIP=256,PAD=6,TALL=STRIP-2*PAD;
const palmChart=side=>({x:side==='R'?PAD:PAD+566,w:554,wrap:3}); // three columns of overlap at either end
const palmUV=(side,col,y)=>{const c=palmChart(side),cols=COLS+2*c.wrap;return [c.x+(col+c.wrap)/cols*c.w,SHEET+PAD+clamp((y+.135)/.191)*TALL];};
const tubeUV=(i,col,along)=>{const w=i===4?170:140,x=1140+i*(140+PAD);return [x+PAD+col/6*(w-2*PAD),SHEET+PAD+along*TALL];};

function topology(shape,side){
  // corners: {p: index into the points, uv, part, u, v}; the caller mirrors the winding for the left hand
  const tris=[],corners=[],seen=new Map();
  const corner=(p,uv,part,u,v)=>{const k=p+':'+part+':'+u.toFixed(3);if(!seen.has(k)){seen.set(k,corners.length);corners.push({p,uv,part,u,v});}return seen.get(k);};
  const {P,rings,tubes}=shape,yOf=p=>P[p].y;
  const palm=(r,j)=>corner(rings[r][j%COLS],palmUV(side,j,yOf(rings[r][j%COLS])),'palm',j,yOf(rings[r][j%COLS]));
  for(let r=0;r<4;r++)for(let j=0;j<COLS;j++){
    if(j===8&&(r===1||r===2))continue; // the thumb
    const a=palm(r,j),b=palm(r,j+1),c=palm(r+1,j+1),d=palm(r+1,j);
    tris.push([a,b,c],[a,c,d]);
  }
  tubes.forEach((tube,i)=>{
    const run=[0];
    for(let k=1;k<tube.length;k++){
      const mean=ring=>ring.reduce((s,p)=>s.add(P[p]),V()).divideScalar(ring.length);
      run.push(run[k-1]+mean(tube[k]).distanceTo(mean(tube[k-1])));
    }
    const at=(k,j)=>corner(tube[k][j%6],tubeUV(i,j,run[k]/run.at(-1)),'tube'+i,j,run[k]/run.at(-1));
    for(let k=0;k+1<tube.length;k++)for(let j=0;j<6;j++){
      if(tube[k+1].length===1){
        const tip=corner(tube[k+1][0],tubeUV(i,j+.5,1),'tube'+i,j+.5,1);tris.push([at(k,j),at(k,j+1),tip]);continue;
      }
      const a=at(k,j),b=at(k,j+1),c=at(k+1,j+1),d=at(k+1,j);tris.push([a,b,c],[a,c,d]);
    }
    tube.run=run.map(x=>x/run.at(-1));
  });
  return {tris,corners};
}

// ---------- which posture for which job ----------
const jobs={idle:['relaxed','relaxed'],walk:['relaxed','relaxed'],carry:['relaxed','relaxed'],
  chop:[.0128,'relaxed'],mine:[.0118,'relaxed'],bang:[.0118,.0090],craft:[.0112,'held'],harvest:[.0120,'held'],
  pick:['held',.0090],lift:['flat','flat'],smash:[.0150,.0150],dig:[.0125,.0125],fish:[.0112,.0112],milk:['held','held'],rope:[.0110,.0110]};
const aside={bang:{L:-30*deg}}; // the left fist holds the reins of the tongs, which point forward: the wrist gives way outwards
const both=new Set(['smash','dig']); // one haft through both fists: they turn a little to lie along it
const shapes=new Map(),shapeOf=k=>{if(!shapes.has(k))shapes.set(k,build(typeof k==='number'?gripping(k):postures[k]));return shapes.get(k);};

const bone=(h)=>new Matrix4().makeBasis(V(h[9],h[10],h[11]),V(h[12],h[13],h[14]),V(h[15],h[16],h[17])).setPosition(h[0],h[1],h[2]);
const palmOf=h=>V(...[0,1,2].map(k=>h[k]+.85*(h[k+3]-h[k])+.016*h[15+k]));
function frameOf(name,side){
  const h=HANDS.peasant[name][side],m=bone(h),job=name.replace(/\d+$/,'');
  const turn=aside[job]?.[side];
  if(turn){const c=V(0,.85*V(h[3]-h[0],h[4]-h[1],h[5]-h[2]).length(),.016);return m.multiply(new Matrix4().makeTranslation(c.x,c.y,c.z)).multiply(new Matrix4().makeRotationZ(turn)).multiply(new Matrix4().makeTranslation(-c.x,-c.y,-c.z));}
  if(!both.has(job))return m;
  const a=palmOf(HANDS.peasant[name].R),b=palmOf(HANDS.peasant[name].L),d=b.sub(a).normalize(),x=V(h[9],h[10],h[11]);
  if(d.dot(x)<0)d.negate();
  const q=new Quaternion().setFromUnitVectors(x,d),limit=34*deg,angle=2*Math.acos(clamp(q.w));
  if(angle>limit)q.slerp(new Quaternion(),1-limit/angle);
  const c=palmOf(h);
  return new Matrix4().makeTranslation(c.x,c.y,c.z).multiply(new Matrix4().makeRotationFromQuaternion(q)).multiply(new Matrix4().makeTranslation(-c.x,-c.y,-c.z)).multiply(m);
}
// the best rigid motion from points a to points b (Horn), for following the old wrist
function rigid(a,b){
  const ca=V(),cb=V();a.forEach(v=>ca.add(v));b.forEach(v=>cb.add(v));ca.divideScalar(a.length);cb.divideScalar(b.length);
  let q=new Quaternion();
  for(let it=0;it<60;it++){ // small turns until nothing is gained
    const w=V();let l=1e-12;
    a.forEach((v,i)=>{const p=v.clone().sub(ca).applyQuaternion(q),t=b[i].clone().sub(cb);w.add(cross(p,t));l+=p.dot(t)>0?p.dot(t):p.length()*t.length()*.2;});
    w.divideScalar(l);const s=w.length();if(s<1e-7)break;
    q=new Quaternion().setFromAxisAngle(w.divideScalar(s),Math.atan(s)).multiply(q);
  }
  return new Matrix4().makeTranslation(cb.x,cb.y,cb.z).multiply(new Matrix4().makeRotationFromQuaternion(q)).multiply(new Matrix4().makeTranslation(-ca.x,-ca.y,-ca.z));
}

// ---------- read the old model ----------
await MeshoptDecoder.ready;await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const doc=await io.readBinary(new Uint8Array(Buffer.from(unwrapModel(readFileSync(input,'utf8')),'base64')));
await doc.transform(dequantize());
const root=doc.getRoot(),frames={};
for(const node of root.listNodes()){
  const mesh=node.getMesh();if(!mesh)continue;
  const prim=mesh.listPrimitives()[0],m=new Matrix4().fromArray(node.getWorldMatrix());
  const pos=[...prim.getAttribute('POSITION').getArray()],nor=[...prim.getAttribute('NORMAL').getArray()],v=V();
  for(let i=0;i<pos.length;i+=3){v.fromArray(pos,i).applyMatrix4(m).toArray(pos,i);v.fromArray(nor,i).normalize().toArray(nor,i);}
  frames[node.getName()]={node,prim,pos,nor};
}
const names=Object.keys(frames),idle=frames.idle,count=idle.pos.length/3;
const index=[...idle.prim.getIndices().getArray()],uv=[...idle.prim.getAttribute('TEXCOORD_0').getArray()];
const image=root.listTextures()[0],art=await sharp(Buffer.from(image.getImage())).removeAlpha().raw().toBuffer({resolveWithObject:true});
if(art.info.width!==SHEET||art.info.height!==SHEET)throw Error('These hands are on already: start from the old model');

// ---------- take the old hands off ----------
const point=(f,i)=>V().fromArray(f.pos,i*3),welded=new Map(),id=[];
for(let i=0;i<count;i++){const k=[0,1,2].map(d=>Math.round(idle.pos[i*3+d]*20000)).join();if(!welded.has(k))welded.set(k,i);id.push(welded.get(k));}
const touching=new Map();
for(let t=0;t<index.length;t+=3)for(let a=0;a<3;a++)for(let b=0;b<3;b++)if(a!==b){
  const u=id[index[t+a]],w=id[index[t+b]];if(!touching.has(u))touching.set(u,new Set());touching.get(u).add(w);
}
const sides={},CUT=-.045;
for(const side of ['R','L']){
  const into=bone(HANDS.peasant.idle[side]).invert(),local=Array.from({length:count},(_,i)=>point(idle,i).applyMatrix4(into));
  // the hand keeps its place against the wrist in every pose; cloth beside it does not
  const drift=i=>names.reduce((s,n)=>s+point(frames[n],i).applyMatrix4(bone(HANDS.peasant[n][side]).invert()).distanceTo(local[i]),0)/names.length;
  let seed=-1,best=9;
  for(let i=0;i<count;i++)if(local[i].y>.025&&local[i].y<.05&&Math.abs(local[i].x)<.03&&Math.abs(local[i].z)<.03){const d=drift(i);if(d<best){best=d;seed=id[i];}}
  const hand=new Set([seed]),todo=[seed];
  while(todo.length)for(const w of touching.get(todo.pop()))if(!hand.has(w)&&local[w].y>CUT&&Math.abs(local[w].x)<.06&&Math.abs(local[w].z)<.05){hand.add(w);todo.push(w);}
  sides[side]={side,local,hand};
}
const off=t=>['R','L'].find(s=>[0,1,2].some(k=>sides[s].hand.has(id[index[t+k]])));
const kept=[],gone={R:[],L:[]};
for(let t=0;t<index.length;t+=3){const s=off(t);(s?gone[s]:kept).push([index[t],index[t+1],index[t+2]]);}
for(const s of Object.values(sides)){ // the open ring left at the wrist, in order
  const next=new Map(),mine=new Set(gone[s.side].flat().map(i=>id[i])),open=new Map();
  for(const t of kept)for(let k=0;k<3;k++)open.set(id[t[k]]+'>'+id[t[(k+1)%3]],[t[k],t[(k+1)%3]]);
  for(const [key,[a,b]] of open)if(!open.has(id[b]+'>'+id[a])&&mine.has(id[a])&&mine.has(id[b]))next.set(id[a],[a,b]);
  let ring=[];
  for(const start of next.keys()){const r=[];let at=start;while(next.has(at)&&!r.some(e=>id[e]===at)){const [a,b]=next.get(at);r.push(a);at=id[b];}if(at===start&&r.length>ring.length)ring=r;}
  s.ring=ring;
  console.log(s.side,'old hand',gone[s.side].length,'triangles, open ring of',ring.length,'at',ring.map(i=>s.local[i].y.toFixed(3)).join(' '),'of',next.size);
}

// ---------- sew the new ones on ----------
const flip=side=>side==='L'?new Matrix4().makeScale(-1,1,1):new Matrix4();
const used=[...new Set(kept.flat())].sort((a,b)=>a-b),slot=new Map(used.map((v,i)=>[v,i]));
const tris=kept.map(t=>t.map(i=>slot.get(i))),sheetUV=[];
for(const i of used)sheetUV.push(uv[i*2],uv[i*2+1]*SHEET/(SHEET+STRIP));
const extra=[];                                    // every new corner: side, and a point of the hand or of the ring
for(const s of Object.values(sides)){
  const shape=shapeOf('relaxed'),{tris:T,corners}=topology(shape,s.side),start=used.length+extra.length,left=s.side==='L';
  const push=(c,o)=>{extra.push({side:s.side,...c,...o});sheetUV.push(c.uv[0]/SHEET,c.uv[1]/(SHEET+STRIP));return used.length+extra.length-1;};
  corners.forEach(c=>push(c,{}));
  s.faces=[];
  const face=t=>{const q=left?t:[t[0],t[2],t[1]];tris.push(q);s.faces.push(q);};
  T.forEach(t=>face(t.map(i=>i+start)));
  // the sleeve of skin between his forearm and the first ring of the new hand
  const mirrored=s.ring.map(i=>{const p=s.local[i].clone();if(left)p.x=-p.x;return p;}),first=shape.rings[0].map(p=>shape.P[p]);
  const middle=first.reduce((a,p)=>a.add(p),V()).divideScalar(COLS),axis=mirrored.reduce((a,p)=>a.add(p),V()).divideScalar(mirrored.length);
  const angle=(p,c)=>Math.atan2(p.z-c.z,p.x-c.x),columns=first.map(p=>angle(p,middle)),steps=[0];
  const wrap=a=>a-2*Math.PI*Math.round(a/(2*Math.PI));
  for(let j=1;j<=COLS;j++)steps.push(steps[j-1]+wrap(columns[j%COLS]-columns[j-1]));
  const sign=Math.sign(steps[COLS]);
  const column=p=>{let a=wrap(angle(p,axis)-columns[0])*sign;if(a<0)a+=2*Math.PI;let j=0;while(j<COLS-1&&steps[j+1]*sign<a)j++;return j+clamp((a-steps[j]*sign)/((steps[j+1]-steps[j])*sign));};
  let ring=s.ring.map((i,k)=>({i,col:column(mirrored[k]),y:mirrored[k].y}));
  const ahead=ring.reduce((n,r,k)=>{let d=ring[(k+1)%ring.length].col-r.col;d-=COLS*Math.round(d/COLS);return n+d;},0);
  if(ahead<0)ring.reverse();
  const from=ring.reduce((b,r,k)=>r.col<ring[b].col?k:b,0);ring=[...ring.slice(from),...ring.slice(0,from)];
  let last=-99;for(const r of ring){while(r.col<last-9)r.col+=COLS;last=Math.max(last,r.col);}
  // half way up the sleeve a ring takes half of every turn of the wrist
  const collar=first.map((p,j)=>{
    const out=mirrored.map((q,i)=>[Math.abs(wrap(angle(q,axis)-columns[j])),i]).sort((a,b)=>a[0]-b[0]),q=mirrored[out[0][1]];
    const wide=clamp(Math.hypot(q.x-axis.x,q.z-axis.z)/Math.hypot(p.x-middle.x,p.z-middle.z),.9,1.35);
    return V(mix(middle.x,axis.x,.4)+(p.x-middle.x)*mix(1,wide,.4),-.031*SIZE,mix(middle.z,axis.z,.4)+(p.z-middle.z)*mix(1,wide,.4));
  });
  const mid=j=>{const key='m'+j;s[key]??=push({uv:palmUV(s.side,j,collar[0].y),part:'palm',u:j,v:collar[0].y},{collar:collar[j%COLS],ring:j%COLS});return s[key];};
  const wrist=j=>{const key='w'+j;s[key]??=push({uv:palmUV(s.side,j,first[j%COLS].y),part:'palm',u:j,v:first[j%COLS].y,p:shape.rings[0][j%COLS]},{});return s[key];};
  for(let j=0;j<COLS;j++){face([mid(j),mid(j+1),wrist(j+1)]);face([mid(j),wrist(j+1),wrist(j)]);}
  const outer=(k)=>{const r=ring[k%ring.length],col=r.col+(k>=ring.length?COLS:0),key='o'+k;s[key]??=push({uv:palmUV(s.side,col,r.y),part:'palm',u:col,v:r.y},{old:r.i});return [s[key],col];};
  const inner=mid;
  let k=0,j=0;
  while(k<ring.length||j<COLS){
    const [a,ca]=outer(k),b=inner(j),na=k<ring.length?outer(k+1)[1]:1e9,nb=j<COLS?j+1:1e9;
    if(Math.abs((na+j)/2-(ca+na)/2)<Math.abs((nb+ca)/2-(j+nb)/2)&&k<ring.length||j>=COLS){face([a,outer(k+1)[0],b]);k++;}
    else {face([a,inner(j+1),b]);j++;}
    if(k>ring.length+2||j>COLS+2)throw Error('The wrist does not close');
  }
}
// Loose hands hang beside the robe. Where fingers would sink into it, the hand swings out at the wrist.
const away={R:{},L:{}};
for(const side of ['R','L']){
  const arm=armOf(side),s=sides[side],body=kept.filter(t=>!t.some(i=>arm.has(id[i])));
  for(const [name,f] of Object.entries(frames)){
    const job=name.replace(/\d+$/,''),kind=jobs[job]?.[side==='R'?0:1];away[side][name]=0;
    if(typeof kind==='number')continue;
    const into=bone(HANDS.peasant[name][side]).invert(),flat=body.map(t=>t.map(i=>point(f,i).applyMatrix4(into)))
      .filter(q=>q.some(p=>p.y>-.01&&p.y<.12&&Math.abs(p.x)<.08&&Math.abs(p.z)<.08));
    for(const raw of shapeOf(kind).P){
      if(raw.y<.02)continue;
      const p=raw.clone();if(side==='L')p.x=-p.x;
      for(const [a,b,c] of flat){ // where the cloth lies above this point of the hand
        const D=(b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y);if(Math.abs(D)<1e-9)continue;
        const v=((p.x-a.x)*(c.y-a.y)-(c.x-a.x)*(p.y-a.y))/D,w=((b.x-a.x)*(p.y-a.y)-(p.x-a.x)*(b.y-a.y))/D;
        if(v<0||w<0||v+w>1||D>0)continue;        // only cloth which faces the palm
        const z=a.z+(b.z-a.z)*v+(c.z-a.z)*w,deep=p.z+.0025-z;
        if(deep>0&&deep<.05)away[side][name]=Math.max(away[side][name],Math.atan2(deep,Math.max(.03,p.y)));
      }
    }
    away[side][name]=Math.min(away[side][name],28*deg);
  }
  const calm={...away[side]};
  for(const name of names){const m=/^(\D+)(\d+)$/.exec(name);if(!m)continue;const n=names.filter(k=>k.replace(/\d+$/,'')===m[1]).length,at=d=>calm[m[1]+((+m[2]+d+n)%n)]??0;away[side][name]=Math.max(calm[name]*.8,(at(-1)+2*at(0)+at(1))/4);}
  console.log(side,'swung out by',Object.entries(away[side]).filter(([,a])=>a>.02).map(([k,a])=>k+':'+Math.round(a/deg)).join(' '));
}
const total=used.length+extra.length,group=new Map();
const weldOf=extra.map((e,i)=>{const k=e.old!==undefined?'k'+id[e.old]:e.collar?e.side+'c'+e.ring:e.side+e.p;if(!group.has(k))group.set(k,[]);group.get(k).push(i);return k;});
const spread={};
for(const [name,f] of Object.entries(frames)){
  const job=name.replace(/\d+$/,''),pos=[],nor=[],place={},follow={};
  if(!jobs[job])throw Error('No posture for '+job);
  for(const side of ['R','L']){
    place[side]=frameOf(name,side).multiply(new Matrix4().makeRotationX(-away[side][name]));
    // his forearm runs into the new wrist: its end follows the hand, fading out towards the elbow
    const s=sides[side],rim=[...s.hand].filter(i=>s.local[i].y<.045&&s.local[i].y>-.015),old=rigid(rim.map(i=>point(idle,i)),rim.map(i=>point(f,i))).multiply(bone(HANDS.peasant.idle[side]));
    follow[side]=place[side].clone().multiply(old.invert());
  }
  const moved=new Map();
  const at=i=>{
    if(moved.has(i))return moved.get(i);
    const p=point(f,i),q=p.clone();
    for(const side of ['R','L']){
      const l=sides[side].local[i];if(l.y<-.125||l.y>0||Math.hypot(l.x,l.z+.002)>.045)continue;
      const arm=sides[side].arm??=armOf(side);if(!arm.has(id[i]))continue;
      q.lerp(p.clone().applyMatrix4(follow[side]),smooth(-.125,-.05,l.y)*.8);
    }
    moved.set(i,q);return q;
  };
  for(const i of used){pos.push(...at(i).toArray());nor.push(f.nor[i*3],f.nor[i*3+1],f.nor[i*3+2]);}
  const arms={};
  for(const side of ['R','L']){
    const rest=bone(HANDS.peasant.idle[side]),fore=rigid(sides[side].ring.map(i=>point(idle,i)),sides[side].ring.map(at)).multiply(rest);
    arms[side]=[fore,new Quaternion().setFromRotationMatrix(fore).slerp(new Quaternion().setFromRotationMatrix(place[side]),.5)];
  }
  for(const e of extra){
    if(e.old!==undefined){pos.push(...at(e.old).toArray());continue;}
    if(e.collar){
      const [fore,turn]=arms[e.side],c=V(0,e.collar.y,-.002),o=e.collar.clone().sub(c);if(e.side==='L')o.x=-o.x;
      pos.push(...c.clone().applyMatrix4(fore).lerp(c.clone().applyMatrix4(place[e.side]),.5).add(o.applyQuaternion(turn)).toArray());continue;
    }
    const shape=shapeOf(jobs[job][e.side==='R'?0:1]);
    pos.push(...shape.P[e.p].clone().applyMatrix4(flip(e.side)).applyMatrix4(place[e.side]).toArray());
  }
  // smooth normals over the new skin, shared across its chart seams
  const sum=new Map();
  for(const side of ['R','L'])for(const t of sides[side].faces){
    const q=t.map(i=>V().fromArray(pos,i*3));
    for(let k=0;k<3;k++){
      const a=q[(k+1)%3].clone().sub(q[k]),b=q[(k+2)%3].clone().sub(q[k]),n=cross(a,b);if(n.lengthSq()<1e-20)continue;
      const key=weldOf[t[k]-used.length];if(!sum.has(key))sum.set(key,V());sum.get(key).addScaledVector(n.normalize(),a.angleTo(b));
    }
  }
  extra.forEach((e,i)=>{
    const n=(sum.get(weldOf[i])||V(0,1,0)).clone().normalize();
    if(e.old!==undefined)n.lerp(V().fromArray(f.nor,e.old*3),.6).normalize();
    nor.push(...n.toArray());
  });
  f.newPos=pos;f.newNor=nor;
  for(const side of ['R','L'])spread[side]=Math.max(spread[side]||0,follow[side].clone().multiply(place[side].clone()).elements.slice(12,15).reduce((s,x,k)=>s+(x-place[side].elements[12+k])**2,0)**.5);
}
function armOf(side){ // the forearm: connected skin and sleeve above the wrist, not the robe it hangs beside
  const s=sides[side],arm=new Set(s.ring.map(i=>id[i])),todo=[...arm];
  while(todo.length)for(const w of touching.get(todo.pop())){const l=s.local[w];if(!arm.has(w)&&!s.hand.has(w)&&l.y>-.14&&l.y<.03&&Math.hypot(l.x,l.z)<.05){arm.add(w);todo.push(w);}}
  return arm;
}
console.log('largest shift of a wrist against the old pose',JSON.stringify(spread));

// ---------- paint them ----------
const W=SHEET,H=SHEET+STRIP,sheet=Buffer.alloc(W*H*3);art.data.copy(sheet);
const texel=(u,v)=>{const x=clamp(Math.round(u*SHEET-.5),0,SHEET-1),y=clamp(Math.round(v*SHEET-.5),0,SHEET-1),o=(y*SHEET+x)*3;return [art.data[o],art.data[o+1],art.data[o+2]];};
const nearest=(p,list)=>{ // the old skin at this place
  let best=1e9,col=null;
  for(const t of list){
    const [a,b,c]=t.q,ab=b.clone().sub(a),ac=c.clone().sub(a),ap=p.clone().sub(a),d1=ab.dot(ab),d2=ab.dot(ac),d3=ac.dot(ac),e1=ap.dot(ab),e2=ap.dot(ac),D=d1*d3-d2*d2;
    let v=clamp((d3*e1-d2*e2)/D),w=clamp((d1*e2-d2*e1)/D);if(v+w>1){const s=v+w;v/=s;w/=s;}
    const d=a.clone().addScaledVector(ab,v).addScaledVector(ac,w).distanceToSquared(p);
    if(d<best){best=d;const u=1-v-w;col=texel(u*uv[t.i[0]*2]+v*uv[t.i[1]*2]+w*uv[t.i[2]*2],u*uv[t.i[0]*2+1]+v*uv[t.i[1]*2+1]+w*uv[t.i[2]*2+1]);}
  }
  return col;
};
let seedN=7;const table=Float32Array.from({length:4096},()=>(seedN=(Math.imul(seedN,1664525)+1013904223)>>>0)/4294967296);
const lattice=(x,y)=>table[(Math.imul(x,73)^Math.imul(y,179))&4095];
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=smooth(0,1,x-i),g=smooth(0,1,y-j);return mix(mix(lattice(i,j),lattice(i+1,j),f),mix(lattice(i,j+1),lattice(i+1,j+1),f),g)-.5;};
const near={};
for(const side of ['R','L']){
  const s=sides[side];
  const about=[...gone[side],...kept.filter(t=>t.every(i=>armOf(side).has(id[i])))];
  near[side]=about.map(i=>({i,q:i.map(k=>point(idle,k))}));
  const found=[]; // his own complexion: the lit part of the forearm
  for(const t of gone[side])for(let k=0;k<40;k++){
    let a=lattice(k,t[0]),b=lattice(t[1],k);if(a+b>1){a=1-a;b=1-b;}
    const at=k=>uv[t[0]*2+k]*(1-a-b)+uv[t[1]*2+k]*a+uv[t[2]*2+k]*b,c=texel(at(0),at(1));
    if(c[0]>c[2]*1.35)found.push(c);
  }
  found.sort((a,b)=>a[0]+a[1]+a[2]-b[0]-b[1]-b[2]);
  const lit=found.slice(found.length*.45|0,found.length*.78|0);
  s.skin=[0,1,2].map(k=>lit.reduce((q,c)=>q+c[k],0)/lit.length);console.log(side,'skin',s.skin.map(Math.round).join(' '));
}
const skin=sides.R.skin.map((v,k)=>(v+sides.L.skin[k])/2);
const bell=(x,w)=>Math.exp(-(x*x)/(w*w));
const run=shapeOf('relaxed').tubes.map(t=>t.run);
function complexion(e,x,y){
  const m=[1,1,1],tint=(k,c)=>{for(let i=0;i<3;i++)m[i]*=mix(1,c[i],clamp(k));};
  const n=noise(x/21,y/21)*.10+noise(x/8,y/8)*.07+noise(x/2.6,y/2.6)*.07;
  if(e.part==='palm'){
    const u=((e.u%COLS)+COLS)%COLS,back=u<=8,across=back?u:17-u,v=e.v/SIZE;
    const top=smooth(-.4,.5,Math.cos((u-4)/9*Math.PI));
    tint((1-top)*smooth(-.012,.012,v),[1.13,1.07,1.05]);
    if(back){
      for(const k of [1,3,5,7]){
        const line=bell(across-(4+(k-4)*mix(.55,1,smooth(0,.044,v))),.33)*smooth(.004,.016,v)*(1-smooth(.036,.043,v));
        tint(line*.55,[1.09,1.07,1.05]);                               // sinews
        tint(bell(across-k,.8)*bell(v-.0465,.0062),[1.05,.91,.87]);    // knuckles
        for(const d of [-.0022,0,.0022])tint(bell(across-k,.7)*bell(v-.0465-d+.0006*Math.sin(x*.7),.00042)*.8,[.74,.66,.62]);
      }
      for(const k of [2,4,6])tint(bell(across-k,.55)*smooth(.036,.050,v),[.76,.67,.63]); // between the knuckles
      tint(bell(across-3.4-noise(1,y/16)*2.2,.16)*smooth(.002,.012,v)*(1-smooth(.034,.042,v))*.5,[.86,.90,.92]); // a vein
    } else {
      const heart=.0365-.0010*(across-2)**2*.35,head=.0270-.0012*across*.6,life=Math.abs(v-.017)<.02?across-(5.2+((v-.012)/.0125)**2*.9):9;
      tint(bell(v-heart,.0007)*smooth(-.5,1,across)*(1-smooth(5.5,7,across)),[.74,.62,.58]);
      tint(bell(v-head,.0007)*smooth(.5,2,across),[.76,.64,.60]);
      tint(bell(life,.16)*smooth(.002,.008,v)*(1-smooth(.026,.032,v)),[.74,.62,.58]);
      tint(bell(across-3.6,2)*bell(v-.022,.012)*.5,[.88,.80,.78]);
      for(const k of [2,4,6])tint(bell(across-k,.5)*smooth(.040,.052,v),[.78,.68,.64]);
    }
    tint(bell(v+.0035,.0009)*(1-top)*.6,[.76,.66,.62]);                // the crease of the wrist
  } else {
    const i=+e.part[4],thumb=i===4,r=run[i],nail=thumb?0:1,round=(a,b)=>{const d=Math.abs(a-b)%6;return Math.min(d,6-d);};
    const back=bell(round(e.u,nail),1.25),v=e.v,joint=thumb?[r[2],r[3]]:[r[2],r[3]];
    tint((1-back)*.8,[1.10,1.02,1.0]);
    if(!thumb)tint(Math.max(bell(round(e.u,2.5),.75),bell(round(e.u,5.5),.75))*(1-smooth(.30,.95,v)*.75),[.78,.70,.66]); // shade between the fingers
    joint.forEach((at,k)=>{
      tint(back*bell(v-at,.055),[1.04,.92,.88]);
      for(const d of [-.022,0,.022])tint(back*bell(v-at-d+.004*Math.sin(x*.55+k),.0060)*(k?.35:.55),[.76,.68,.64]);
      tint((1-back)*bell(v-at,.012)*.6,[.74,.62,.58]);
    });
    if(!thumb)tint((1-back)*bell(v-r[0]-.05,.012)*.5,[.74,.62,.58]);
    tint((1-back)*smooth(r[r.length-3]-.05,r[r.length-3]+.06,v)*.7,[1.08,.95,.93]);
    // the nail: a pale plate with a darker bed round it and a free edge
    const c=r[r.length-3]+.015,a=(v-c)/.105,b=round(e.u,nail)/(thumb?.95:.92),q=Math.pow(Math.abs(a),2.6)+Math.pow(b,2.6);
    tint(bell(Math.pow(q,1/2.6)-1.03,.12),[.76,.62,.57]);
    if(q<1){tint(1,[1.13,1.10,1.13]);tint(smooth(.62,.86,a),[1.10,1.14,1.18]);tint(bell(a+.86,.34),[1.05,1.07,1.09]);tint(bell(b-.35,.18)*.6,[1.10,1.12,1.14]);}
  }
  return m.map((c,k)=>c*(1+n*[1,1.1,1.1][k]));
}
const covered=new Uint8Array(W*STRIP),before=i=>{
  const e=extra[i-used.length];if(e.old!==undefined)return point(idle,e.old);
  const p=(e.collar||shapeOf('relaxed').P[e.p]).clone();if(e.side==='L')p.x=-p.x;
  return p.applyMatrix4(bone(HANDS.peasant.idle[e.side]));
};
for(const side of ['R','L'])for(const t of sides[side].faces){
  const c=t.map(i=>extra[i-used.length]),q=t.map(before),[A,B,C]=c.map(e=>e.uv);
  if(side==='L'&&c[0].part!=='palm')continue; // both hands share the fingers' charts
  const D=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]);if(Math.abs(D)<1e-6)continue;
  const lo=[0,1].map(k=>Math.floor(Math.min(A[k],B[k],C[k])-1.5)),hi=[0,1].map(k=>Math.ceil(Math.max(A[k],B[k],C[k])+1.5));
  for(let y=Math.max(SHEET,lo[1]);y<=Math.min(H-1,hi[1]);y++)for(let x=Math.max(0,lo[0]);x<=Math.min(W-1,hi[0]);x++){
    const X=x+.5-A[0],Y=y+.5-A[1];let v=(X*(C[1]-A[1])-(C[0]-A[0])*Y)/D,w=((B[0]-A[0])*Y-X*(B[1]-A[1]))/D;
    const inside=v>=-1e-4&&w>=-1e-4&&v+w<=1.0001,o=(y-SHEET)*W+x;
    if(!inside&&(covered[o]||v<-.4||w<-.4||v+w>1.4))continue;
    if(inside&&covered[o]===2)continue;
    const u=1-v-w,e={part:c[0].part,u:u*c[0].u+v*c[1].u+w*c[2].u,v:u*c[0].v+v*c[1].v+w*c[2].v};
    const s=e.part==='palm'?sides[side].skin:skin,k=complexion(e,x,y);let col=s.map((z,i)=>z*k[i]);
    if(e.part==='palm'){
      if(e.v>-.012)col=col.map((z,i)=>z*mix(1,skin[i]/s[i],smooth(-.01,.04,e.v))); // both palms run into the same fingers
      const back=1-smooth(-.016,.004,e.v/SIZE);
      if(back>0){const old=nearest(q[0].clone().multiplyScalar(u).addScaledVector(q[1],v).addScaledVector(q[2],w),near[side]);if(old&&old[0]>70)col=col.map((z,i)=>mix(z,old[i],back));}
    }
    covered[o]=inside?2:1;for(let i=0;i<3;i++)sheet[(y*W+x)*3+i]=clamp(Math.round(col[i]),0,255);
  }
}
for(let pass=0;pass<24;pass++){ // let the colours run out over the gaps, for the mip chain
  const fill=[];
  for(let y=0;y<STRIP;y++)for(let x=0;x<W;x++){
    if(covered[y*W+x])continue;
    let n=0;const c=[0,0,0];
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=W||Y>=STRIP||!covered[Y*W+X])continue;n++;for(let k=0;k<3;k++)c[k]+=sheet[((Y+SHEET)*W+X)*3+k];}
    if(n)fill.push([y*W+x,c.map(v=>v/n)]);
  }
  for(const [o,c] of fill){covered[o]=1;for(let k=0;k<3;k++)sheet[(SHEET*W+o)*3+k]=c[k];}
}
for(let o=0;o<W*STRIP;o++)if(!covered[o])for(let k=0;k<3;k++)sheet[(SHEET*W+o)*3+k]=skin[k];
const picture=sharp(sheet,{raw:{width:W,height:H,channels:3}});
if(preview)await picture.clone().extract({left:0,top:SHEET,width:W,height:STRIP}).png().toFile(preview);
image.setImage(new Uint8Array(await picture.webp({quality:93,effort:6,smartSubsample:true}).toBuffer())).setMimeType('image/webp');

// ---------- write ----------
const buffer=root.listBuffers()[0],Index=total<65536?Uint16Array:Uint32Array;
const shared={index:doc.createAccessor().setType('SCALAR').setArray(Index.from(tris.flat())).setBuffer(buffer),
  uv:doc.createAccessor().setType('VEC2').setArray(Float32Array.from(sheetUV)).setBuffer(buffer)};
for(const f of Object.values(frames)){
  f.node.setTranslation([0,0,0]).setRotation([0,0,0,1]).setScale([1,1,1]);
  f.prim.setIndices(shared.index).setAttribute('TEXCOORD_0',shared.uv)
    .setAttribute('POSITION',doc.createAccessor().setType('VEC3').setArray(Float32Array.from(f.newPos)).setBuffer(buffer))
    .setAttribute('NORMAL',doc.createAccessor().setType('VEC3').setArray(Float32Array.from(f.newNor)).setBuffer(buffer));
}
for(const a of root.listAccessors())if(!a.listParents().some(p=>p.propertyType==='Primitive'))a.dispose();
await doc.transform(quantize({quantizePosition:14,quantizeNormal:8,quantizeTexcoord:14,quantizationVolume:'scene',pattern:/^(POSITION|NORMAL|TEXCOORD_0)$/}));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
const bytes=await io.writeBinary(doc);
writeFileSync(output,"export default '"+Buffer.from(bytes).toString('base64')+"';\n");
console.log('triangles',index.length/3,'->',tris.length,'vertices',count,'->',total,'bytes',bytes.length);
