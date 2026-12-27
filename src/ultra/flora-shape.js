// The plants of Ultra Fidelity as meshes. Trunks, roots and dates are the game's own; crowns of date fronds and the scrub are
// built here, on the same trunk tops and to the same outline, so a palm still says "palm" from the highest camera.
// _rig as in render-grove.js: part, sway, flutter, phase. _crown: how open to the sky, age (0 dead .. 1 new), along the leaf.
import * as T from 'three';
import { decodeGrove, GROVE, isBush } from '../grove.js';
import { FROND, SPRIG, FEATHER, rng } from './flora-leaf.js';
import { fetchAgain } from '../fetch-again.js';

const {sin,cos,PI,min,max,hypot}=Math,TAU=PI*2;
export const PART={wood:0,boot:1,leaf:2,card:3,fruit:4,spray:5,single:6,dry:7,stem:8};
// The trees of tools/blender-grove.py: foot, size, bend, seed, height and fronds of each palm in a clump.
const HEADS={palm:[[0,0,1,.083,821,1.63,46]],palm2:[[0,0,1.057,.325,107,1.853,42]],
  palmcluster:[[0,0,1.02,.148,41,1.61,40],[-.286,-.147,.72,.24,53,1.33,30]],datepalm:[[0,0,.91,0,887,1.49,34]]};
const smooth=(a,b,v)=>{const t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
export function trunkTop([x,y,size,bend,seed,height]){       // y up
  return [x+size*cos(seed*1.93)*bend,size*(height-.041),-(y+size*sin(seed*1.93)*bend)];
}
class Mesh{
  constructor(){this.pos=[];this.nor=[];this.uv=[];this.tint=[];this.rig=[];this.crown=[];this.idx=[];}
  get n(){return this.pos.length/3;}
  add(p,n,u,v,tone,leaf,part,sway,flutter,phase,open,age,along){
    const l=hypot(...n)||1;
    this.pos.push(...p);this.nor.push(n[0]/l,n[1]/l,n[2]/l);this.uv.push(u,v);this.tint.push(min(255,tone*127),min(255,leaf*127),127);
    this.rig.push(part,min(255,sway*255),min(255,flutter*255),phase*255);this.crown.push(open*255,age*255,along*255,0);return this.n-1;
  }
}
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mixed=(a,b,k)=>{const l=hypot(...a)||1,m=hypot(...b)||1;return a.map((v,i)=>v/l*(1-k)+b[i]/m*k);};

// One crown. All three distances share the fronds' places, curves, ages and colours.
function crown(m,head,lod){
  const [, ,size,,seed,,count]=head,top=trunkTop(head),STEPS=[9,7,3][lod],heart=add(top,[0,.1*size,0]);
  for(let k=0;k<count;k++){
    if(lod===2&&k%2)continue;
    const r=rng(seed*213+k*7919);r();r();
    const tier=(k+.5)/count,a=k*2.39996323+seed+(r()-.5)*.34,out=[cos(a),0,sin(a)],side=[-sin(a),0,cos(a)];
    const reach=size*(.98+.2*sin(PI*min(1,tier*1.1)))*(.86+r()*.24)*(tier>.9?.8:1),phase=r(),bow=(r()-.5)*.34;
    let rise=-.62+2.02*tier**.62+(r()-.5)*.16;const fall=(1.62-.62*tier)*(.82+r()*.36);
    // where the frond runs: it leaves the trunk at its own angle and bends under its weight
    const path=[add(add(top,out,size*.035),[0,(tier-.72)*.2*size,0])],aim=[];
    for(let i=0;i<=24;i++){const q=max(-1.42,rise-fall*(i/24)**1.45);aim.push([out[0]*cos(q)+side[0]*bow*i/24,sin(q),out[2]*cos(q)+side[2]*bow*i/24]);path.push(add(path[i],aim[i],reach/24));}
    const at=t=>{const f=min(23.999,t*24),i=f|0;return add(path[i],add(path[i+1],path[i],-1),f-i);},dir=t=>aim[min(24,t*24|0)];
    const age=min(1,max(0,tier+(r()-.5)*.1)),tone=.78+r()*.42,open=t=>(.3+.7*smooth(.02,.62,t))*(.42+.58*smooth(-.05,.5,tier));
    const sway=t=>.05+.9*t**1.5,round=p=>add(p,heart,-1);
    const lift=q=>{const d=dir(q),u=cross(side,d);return u[1]<0?u.map(v=>-v):u;};
    if(lod<2){                                                 // the stem, broad where it was cut from the trunk
      let last=-1;const S=lod?4:8;
      for(let i=0;i<=S;i++){const t=i/S,p=at(t),w=size*(.0165*(1-t)**1.6+.0035+.014*(1-smooth(0,.12,t))),u=lift(t),row=m.n;
        for(const [x,y] of [[-1,0],[0,.8],[1,0]])m.add(add(add(p,side,x*w),u,y*w),mixed(add(side.map(v=>v*x),u),[0,1,0],.3),0,t,tone,.12,PART.leaf,sway(t),0,phase,open(t),age,0);
        if(last>=0)for(const j of [0,1])m.idx.push(last+j,row+j,last+j+1,last+j+1,row+j,row+j+1);last=row;}
    }
    if(!lod){
      const pairs=44;
      for(let i=0;i<pairs;i++)for(const s of [-1,1]){
        const t=.11+.875*(i+r()*.8)/pairs;if(r()<(tier<.12?.22:.03))continue;
        const p=at(t),d=dir(t),u=lift(t),slope=1.1-.72*t+(r()-.5)*.22,vee=.28+(i%3-1)*.2+(r()-.5)*.16;   // leaflets stand in several ranks
        const len=size*.262*(.34+.66*sin(PI*min(1,t*.86+.13))**.75)*(.82+r()*.3)*(r()<.05?.5:1);
        const ax=add(add(d.map(v=>v*cos(slope)),side,s*sin(slope)*cos(vee)),u,sin(slope)*sin(vee));
        const w=cross(ax,u),wl=hypot(...w)||1,half=size*.0088*(1-.3*t)*(.8+r()*.4),drop=len*(.1+.22*r())*(1.25-tier);
        const mid=add(add(p,ax,len*.42),[0,.02*len,0]),tip=add(add(p,ax,len),[0,-drop,0]);
        const flat=cross(w,ax),n=mixed(flat[1]<0?flat.map(v=>-v):flat,round(mid),.42),tn=tone*(.74+r()*.5),o=open(t);
        const b0=m.add(p,n,.5,0,tn*.8,1,PART.leaf,sway(t),0,phase,o*.8,age,.05);
        const b1=m.add(add(mid,w,half/wl),add(n,w,.35/wl),0,.42,tn,1,PART.leaf,sway(t),.5,phase,o,age,.45);
        const b2=m.add(add(mid,w,-half/wl),add(n,w,-.35/wl),1,.42,tn,1,PART.leaf,sway(t),.5,phase,o,age,.45);
        const b3=m.add(tip,n,.5,1,tn*1.1,1,PART.leaf,min(1,sway(t)+.05),1,phase,min(1,o*1.12),age,1);
        m.idx.push(b0,b1,b2,b1,b3,b2);
      }
      continue;
    }
    // From further off a frond is its painted chart, folded along the stem.
    let last=-1;const wide=size*(lod===2?.31:.275);
    for(let i=0;i<=STEPS;i++){
      const t=i/STEPS,p=at(t),u=lift(t),row=m.n,fold=.2+.1*tier-.34*(1-tier)*t;
      for(const s of [-1,0,1]){
        const q=s?add(add(p,side,s*wide),u,fold*wide):p,n=mixed(add(u,side,s*-.4),round(q),.45);
        m.add(q,n,FROND[0]+Math.abs(s)*(FROND[2]-FROND[0])*.996+.001,.002+t*.996,tone,1,PART.card,sway(t),Math.abs(s)*.8,phase,min(1,open(t)*(s?1.05:.9)),age,.5*Math.abs(s)+.3);
      }
      if(last>=0)for(const j of [0,1])m.idx.push(last+j,row+j,last+j+1,last+j+1,row+j,row+j+1);last=row;
    }
  }
}
// Desert scrub: grey twigs from one root, small narrow leaves in tufts. Further off the painted sprig stands in.
function scrub(m,seed,spread,lod,bare){
  const r=rng(seed*97+5),stems=[24,13,7][lod],tall=.31;
  for(let j=0;j<stems;j++){
    const a=j*2.39996323+seed,tilt=.2+.95*Math.sqrt((j+.5)/stems),out=[cos(a),0,sin(a)],side=[-sin(a),0,cos(a)],phase=r(),tone=.76+r()*.44,age=r();
    const end=[out[0]*spread*tilt,tall*(1.12-.62*tilt)*(.82+r()*.4),out[2]*spread*tilt],foot=[out[0]*.02,-.02,out[2]*.02],curl=(r()-.5)*.09;
    const at=t=>[foot[0]+(end[0]-foot[0])*t+side[0]*curl*sin(t*PI),foot[1]+(end[1]-foot[1])*t**.8,foot[2]+(end[2]-foot[2])*t+side[2]*curl*sin(t*PI)];
    const shade=p=>.34+.66*smooth(.02,tall*.95,hypot(p[0]*.8,p[1],p[2]*.8)),ball=p=>[p[0],p[1]*.7+.12,p[2]];
    if(!lod){
      let last=-1;
      for(let i=0;i<=4;i++){const t=i/4,p=at(t),w=.0062*(1-.8*t),row=m.n;
        for(const [x,y,z] of [[-1,0,-.5],[0,0,1],[1,0,-.5]])m.add([p[0]+x*w,p[1]+y*w,p[2]+z*w],[x,.4,z],0,t,tone,0,PART.leaf,t*.4,0,phase,shade(p),age,0);
        if(last>=0)for(let q=0;q<3;q++){const b=(q+1)%3;m.idx.push(last+q,row+q,last+b,last+b,row+q,row+b);}last=row;}
      const twigs=bare?5:7;
      for(let i=0;i<twigs;i++){
        const t=.3+.7*(i+r()*.6)/twigs,p=at(t),b=a+(i%2?1:-1)*(.5+r()*.9),up=.35+r()*.8,len=(.05+.07*r())*(1.25-.5*t),d=[cos(b)*cos(up),sin(up),sin(b)*cos(up)],leaves=bare?3:11;
        const q=add(p,d,len),w=.0022,x=m.add([p[0]+w,p[1],p[2]],ball(p),0,0,tone,0,PART.leaf,t*.4,0,phase,shade(p),age,0);
        m.add([p[0]-w,p[1],p[2]],ball(p),0,0,tone,0,PART.leaf,t*.4,0,phase,shade(p),age,0);m.add(q,ball(q),0,1,tone,0,PART.leaf,t*.5,.3,phase,shade(q),age,0);m.idx.push(x,x+1,x+2);
        for(let k=0;k<leaves;k++){
          const s=add(p,d,len*(.15+.9*(k+r()*.5)/leaves)),g=k*2.4+j,e=.1+r()*.9,l=.026*(.7+r()*.7),v=[cos(g)*cos(e),sin(e),sin(g)*cos(e)],h=[-sin(g),0,cos(g)],n=mixed([v[0]*-.4,1,v[2]*-.4],ball(s),.6),tn=tone*(.75+r()*.5),o=shade(s),mid=add(s,v,l*.5);
          const b0=m.add(s,n,.5,0,tn*.8,1,PART.leaf,t*.45,.1,phase,o*.85,age,.1);m.add(add(mid,h,l*.17),n,0,.5,tn,1,PART.leaf,t*.45,.6,phase,o,age,.5);m.add(add(mid,h,-l*.17),n,1,.5,tn,1,PART.leaf,t*.45,.6,phase,o,age,.5);m.add(add(s,v,l),n,.5,1,tn*1.12,1,PART.leaf,t*.45,1,phase,o,age,1);
          m.idx.push(b0,b0+1,b0+2,b0+1,b0+3,b0+2);
        }
      }
      continue;
    }
    const p=foot,top=end.map((v,i)=>i===1?v+.05:v*1.12),w=(lod===2?.17:.135)*(1+spread),row=m.n;
    for(const [u,v] of [[0,0],[1,0],[0,.5],[1,.5],[0,1],[1,1]]){
      const c=add(p.map((x,i)=>x+(top[i]-x)*v),[0,sin(v*PI)*.04,0]),q=add(c,side,(u-.5)*2*w);
      m.add(q,ball(q),SPRIG[0]+(SPRIG[2]-SPRIG[0])*(.01+.98*u),SPRIG[1]+(SPRIG[3]-SPRIG[1])*(.005+.985*v),tone,bare?.45:1,PART.card,v*.42,v*.5,phase,shade(q),age,v);
    }
    for(const b of [row,row+2])m.idx.push(b,b+2,b+1,b+1,b+2,b+3);
  }
}
const SCRUB={shrub:[4,.27,0],shrub2:[47,.36,1],scrubpatch:[712,.36,0]};

// Old parts that stay: bark, boots, dates, and the limbs of the acacia with its leaves moved onto the feathered chart.
function keep(m,part,name,heads){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(part.pos,3));g.setIndex(new T.BufferAttribute(part.index,1));g.computeVertexNormals();
  const nor=g.attributes.normal.array,n=part.pos.length/3,map=new Int32Array(n).fill(-1),tops=(heads||[]).map(trunkTop);
  const {rig,pos,uv,tint,index}=part,use=j=>{const k=rig[j*4];if(name==='acacia')return k<PART.spray;return heads?!(k===PART.leaf||k===PART.card||k===PART.boot&&rig[j*4+1]>0):true;};
  for(let j=0;j<n;j++){
    if(!use(j))continue;
    const k=rig[j*4],p=[pos[j*3],pos[j*3+1],pos[j*3+2]];let N=[nor[j*3],nor[j*3+1],nor[j*3+2]],open=1,age=.5,u=uv[j*2],v=uv[j*2+1],K=k,along=rig[j*4+2]/255;
    if(heads){let d=9;for(const t of tops)d=min(d,hypot(p[0]-t[0],(p[1]-t[1])*1.1,p[2]-t[2]));open=k===PART.fruit||k===PART.stem?.72:.42+.58*smooth(.05,.75,d);}
    else if(name==='acacia'){
      open=.4+.6*smooth(1.35,.5,p[1]);
    }else{                                                     // cypress
      const h=smooth(.1,2.3,p[1]);open=(k===PART.leaf&&rig[j*4+2]===0?.3:.45+.55*smooth(.05,.24*(1.15-h)+.02,hypot(p[0],p[2])));N=mixed(N,[p[0]*3,.35,p[2]*3],.5);age=(j*.618)%1;
    }
    map[j]=m.n;m.pos.push(...p);const l=hypot(...N)||1;m.nor.push(N[0]/l,N[1]/l,N[2]/l);m.uv.push(u,v);
    m.tint.push(tint[j*3],tint[j*3+1],tint[j*3+2]);
    m.rig.push(K,rig[j*4+1],rig[j*4+2],rig[j*4+3]);m.crown.push(open*255,age*255,along*255,name==='cypress'||K<2||K===PART.fruit||K===PART.stem?255:0);
  }
  for(let i=0;i<index.length;i+=3){const a=map[index[i]],b=map[index[i+1]],c=map[index[i+2]];if(a>=0&&b>=0&&c>=0)m.idx.push(a,b,c);}
  g.dispose();
}
// The feathery roof of an acacia: every painted spray of the old tree becomes a handful of small ones, lying flat in layers.
function canopy(m,part,lod){
  const {rig,pos,tint}=part,size=[9,4,4][lod],small=[.185,.24,.38][lod],each=[5,3,1][lod],r=rng(551);
  for(let j=0;j<rig.length/4;j++){
    if(rig[j*4]!==PART.spray)continue;
    const at=q=>[pos[q*3],pos[q*3+1],pos[q*3+2]],foot=at(lod?j:j+1),tip=at(j+size-1),phase=rig[j*4+3]/255,sway=rig[j*4+1]/255,tone0=tint[j*3+1]/127;
    for(let i=0;i<each;i++){
      const k=each>1?.15+.85*(i+r()*.7)/each:0,a=r()*TAU,up=-.12+r()*.62,wide=small*(.75+r()*.5),spread=each>1?.045:0;
      const p=[0,1,2].map(d=>foot[d]+(tip[d]-foot[d])*k+(r()-.5)*spread*(d===1?.7:2)),d=[cos(a)*cos(up),sin(up),sin(a)*cos(up)],s=[-sin(a),(r()-.5)*.5,cos(a)],row=m.n,tone=tone0*(.72+r()*.5),age=r();
      for(const [u,v] of [[0,0],[1,0],[0,1],[1,1]]){
        const q=add(add(p,d,wide*(v-.25)),s,wide*(u-.5)),ball=[q[0]*.8,(q[1]-1.05)*2.2+.35,q[2]*.8];
        const open=.34+.66*smooth(.15,1.15,hypot(q[0]*.62,max(0,q[1]-1.05)*1.35,q[2]*.62));
        m.add(q,mixed([d[0]*-up,1,d[2]*-up],ball,.5),FEATHER[0]+(FEATHER[2]-FEATHER[0])*(.01+.98*u),FEATHER[1]+(FEATHER[3]-FEATHER[1])*(.01+.98*v),tone,1,PART.card,sway,.2+.7*v,phase,open,age,v);
      }
      m.idx.push(row,row+2,row+1,row+1,row+2,row+3);
    }
    j+=size-1;
  }
}
export function plantMesh(name,lod,part){
  const m=new Mesh(),heads=HEADS[name];
  if(SCRUB[name])scrub(m,...SCRUB[name].slice(0,2),lod,SCRUB[name][2]);
  else{keep(m,part,name,heads);for(const h of heads||[])crown(m,h,lod);if(name==='acacia')canopy(m,part,lod);}
  return m;
}
export function plantGeometry(m){
  const g=new T.BufferGeometry(),u8=(a,n)=>new T.BufferAttribute(new Uint8Array(a),n,true);
  g.setAttribute('position',new T.Float32BufferAttribute(m.pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(m.nor,3));g.setAttribute('uv',new T.Float32BufferAttribute(m.uv,2));
  g.setAttribute('_tint',new T.BufferAttribute(new Uint8Array(m.tint.flatMap((v,i)=>i%3===2?[v,255]:[v])),4,true));g.setAttribute('_rig',u8(m.rig,4));g.setAttribute('_crown',u8(m.crown,4));
  g.setAttribute('_grove',new T.InstancedBufferAttribute(new Float32Array([0,1,0,0]),4));
  g.setIndex(new T.BufferAttribute(m.n>65535?new Uint32Array(m.idx):new Uint16Array(m.idx),1));
  g.computeBoundingBox();g.computeBoundingSphere();g.boundingSphere.radius+=.16;return g;
}
export async function loadParts(){
  const res=await fetchAgain(new URL('../../assets/models/grove.bin',import.meta.url));if(!res.ok)throw Error('Missing grove mesh');
  return decodeGrove(await res.arrayBuffer());
}
export { GROVE, isBush };
