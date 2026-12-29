// Lamellar Armour I to III on the soldiers (outfits.js). I: dark iron scales on leather edging. II: polished steel edged with
// brass, with bracers. III: blued bands with golden rims, lacing in the colour of his lord and a mirror plate on the chest.
// Nothing here is cut to a pattern of its own. The body is measured as it stands at rest, by rays from inside it, and each part is
// carried in every pose by the corners of the body that lie under it. The coat of arms stays open to view between two halves.
import * as T from 'three';
import { gearTag } from './forge.js';
import { finishes,finishId } from './surface-library.js';

const {sin,cos,min,max,abs,hypot,PI,round,floor}=Math;
const mix=(a,b,t)=>a+(b-a)*t,clamp=(x,a,b)=>min(b,max(a,x)),step=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>add(a,b,-1),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l];};
const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];

// ---------- the men ----------
// Shoulder, elbow and wrist of the right (+z) and the left arm as they stand, +x ahead. These only say where to look: what is
// fitted is measured on the body. chest: height and radius of the mirror plate. plates: how much further
// off a shoulder guard sits on a man who has plates there already. coat: belt (lower, upper edge), armpit, collar, hem.
const MEN={
  archer:{R:[[-.012,.486,.083],[-.043,.392,.118],[-.004,.29,.13]],L:[[-.02,.486,-.083],[-.062,.409,-.093],[.04,.365,-.109]],chest:[.432,.03],
    coat:{belt:[.341,.361],pit:.408,top:.468,hem:.262}},
  spearman:{R:[[-.02,.486,.083],[-.037,.409,.118],[.062,.378,.136]],L:[[-.012,.486,-.083],[-.03,.385,-.11],[.015,.305,-.118]],chest:[.432,.03],
    coat:{belt:[.345,.365],pit:.408,top:.468,hem:.262}},
  crossbowman:{R:[[-.02,.475,.085],[-.01,.4,.118],[.07,.362,.07]],L:[[-.02,.475,-.08],[.035,.428,-.09],[.115,.445,-.02]],chest:[.445,.027],sleeves:true},
  swordsman:{R:[[-.016,.489,.069],[-.05,.412,.133],[-.002,.321,.12]],L:[[-.016,.489,-.075],[.037,.423,-.137],[.009,.317,-.095]],chest:[.435,.029],plates:.0045},
  halberdier:{R:[[-.028,.497,.067],[-.052,.424,.138],[.062,.428,.141]],L:[[-.028,.497,-.079],[-.023,.393,-.124],[.012,.282,-.141]],chest:[.432,.028],plates:.0045},
  immortal:{R:[[-.005,.505,.08],[-.015,.43,.12],[.04,.415,.15]],L:[[0,.505,-.075],[0,.44,-.13],[.07,.41,-.11]],chest:[.45,.03],sleeves:true},
  horsearcher:{R:[[-.036,.795,.08],[-.02,.7,.097],[.06,.662,.07]],L:[[-.036,.795,-.08],[-.022,.703,-.105],[.06,.68,-.101]],chest:[.765,.027]},
  camelknight:{R:[[-.114,.9,.088],[-.108,.795,.115],[-.024,.763,.086]],L:[[-.114,.9,-.088],[-.108,.8,-.1],[-.03,.775,-.07]],chest:[.862,.028]},
};
export const ARMOURED=new Set(Object.keys(MEN));

// ---------- metals and leathers ----------
const lin=h=>[16,8,0].map(k=>{const s=(h>>k&255)/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;});
const stuff=(hex,finish,rough,tile)=>({c:lin(hex),tag:gearTag+finishId(finishes[finish])+.125+.75*rough,tile});
const lords=(rough,tile)=>({...stuff(0x1b4f86,'brocade',rough,tile),tag:gearTag+32+finishId(finishes.brocade)+.125+.75*rough}); // the colour of his lord: painted blue, a rival's turns red (armour.js)
const gold=stuff(0xf1bd62,'steel',.285,.13),brass=stuff(0xc9974a,'steel',.36,.13);
const LEVELS=[null,
  {plate:stuff(0x56504b,'steel',.44,.09),rim:stuff(0x7a4326,'leather',.6,.07),lace:stuff(0x2e1c12,'leather',.7,.05),boss:stuff(0x7a736b,'steel',.35,.1),strap:stuff(0x56301c,'leather',.62,.07)},
  {plate:stuff(0xa9aeb2,'steel',.27,.12),rim:brass,lace:stuff(0x5b3319,'leather',.66,.05),boss:stuff(0xe4e4e2,'steel',.25,.1),strap:stuff(0x5b321c,'leather',.6,.07)},
  {plate:stuff(0x46535f,'steel',.27,.16),rim:gold,lace:lords(.5,.04),boss:gold,strap:lords(.55,.05),mirror:stuff(0xc9cbca,'steel',.24,.11),field:stuff(0x23303f,'steel',.3,.11)}];

// ---------- measuring a body ----------
// Turn and shift that carry a cloud of corners from rest to a pose (Horn's quaternion, by iteration).
function carry(rest,p,ids,w){
  let W=0;const a=[0,0,0],b=[0,0,0];
  for(let n=0;n<ids.length;n++){const i=ids[n]*3,k=w[n];W+=k;for(let c=0;c<3;c++){a[c]+=rest[i+c]*k;b[c]+=p[i+c]*k;}}
  for(let c=0;c<3;c++){a[c]/=W;b[c]/=W;}
  const m=new Float64Array(9);
  for(let n=0;n<ids.length;n++){const i=ids[n]*3,k=w[n];for(let r=0;r<3;r++)for(let c=0;c<3;c++)m[r*3+c]+=k*(rest[i+r]-a[r])*(p[i+c]-b[c]);}
  const [xx,xy,xz,yx,yy,yz,zx,zy,zz]=m,s=(hypot(...m)||1e-12)*2;
  const N=[[xx+yy+zz+s,yz-zy,zx-xz,xy-yx],[yz-zy,xx-yy-zz+s,xy+yx,zx+xz],[zx-xz,xy+yx,yy-xx-zz+s,yz+zy],[xy-yx,zx+xz,yz+zy,zz-xx-yy+s]];
  let q=[1,.01,.01,.01];
  for(let k=0;k<48;k++){const v=N.map(r=>r[0]*q[0]+r[1]*q[1]+r[2]*q[2]+r[3]*q[3]),l=hypot(...v);q=v.map(x=>x/l);}
  const [e,x,y,z]=q,R=[1-2*(y*y+z*z),2*(x*y-e*z),2*(x*z+e*y),2*(x*y+e*z),1-2*(x*x+z*z),2*(y*z-e*x),2*(x*z-e*y),2*(y*z+e*x),1-2*(x*x+y*y)];
  return [...R,b[0]-R[0]*a[0]-R[1]*a[1]-R[2]*a[2],b[1]-R[3]*a[0]-R[4]*a[1]-R[5]*a[2],b[2]-R[6]*a[0]-R[7]*a[1]-R[8]*a[2]];
}
const off=(R,rest,p,i)=>{i*=3;const x=rest[i],y=rest[i+1],z=rest[i+2];return hypot(R[0]*x+R[1]*y+R[2]*z+R[9]-p[i],R[3]*x+R[4]*y+R[5]*z+R[10]-p[i+1],R[6]*x+R[7]*y+R[8]*z+R[11]-p[i+2]);};
function toLine(p,a,b){const d=sub(b,a),t=dot(sub(p,a),d)/dot(d,d),c=add(a,d,clamp(t,0,1));return [hypot(...sub(p,c)),t];}

const fits=new WeakMap();
function* measure(kind,um){
  let f=fits.get(um);if(f)return f;
  const man=MEN[kind],g=um.frames.idle,rest=g.attributes.position.array,w=g.attributes._wcol,n=rest.length/3;
  const poses=[...new Set(Object.entries(um.frames).filter(([k])=>!k.includes('~')).map(e=>e[1]))].map(g=>g.attributes.position.array).filter(p=>p.length===rest.length);
  const at=i=>[rest[i*3],rest[i*3+1],rest[i*3+2]],body=i=>!w||w.getW(i)<.5;
  const [low,high]=[man.coat?man.coat.hem-.035:min(man.R[1][1],man.L[1][1])-.12,man.R[0][1]+.05],mid=(man.R[0][0]+man.L[0][0])/2;
  const near=[];for(let i=0;i<n;i++){const y=rest[i*3+1];if(y>low&&y<high&&abs(rest[i*3+2])<.2&&abs(rest[i*3]-mid)<.16&&body(i))near.push(i);}
  // A bone: the corners round it, without those that go another way in some pose.
  const bone=function*(ids){
    let keep=ids;const W=()=>new Float32Array(keep.length).fill(1);
    for(let k=0;k<3&&keep.length>12;k++){
      const worst=new Float32Array(keep.length),one=W();
      for(const p of poses){const R=carry(rest,p,keep,one);keep.forEach((i,q)=>{worst[q]=max(worst[q],off(R,rest,p,i));});yield;}
      const cut=[...worst].sort((a,b)=>a-b)[floor(keep.length*.75)];keep=keep.filter((_,q)=>worst[q]<=cut);
    }
    return {ids:keep,w:W()};
  };
  const bones=[],put=b=>bones.push(b)-1,arms={};
  for(const s of ['R','L']){
    const [a,b,c]=man[s],along=(p,q,t0,t1,r)=>near.filter(i=>{const [d,t]=toLine(at(i),p,q);return d<r&&t>t0&&t<t1;});
    const side=s==='R'?1:-1;
    arms[s]={upper:put(yield* bone(along(a,b,.3,.92,.04).filter(i=>rest[i*3+2]*side>a[2]*side-.012))),fore:put(yield* bone(along(b,c,.18,.9,.036)))};
  }
  const chestY=man.chest[0],trunk=near.filter(i=>{const [x,y,z]=at(i);return abs(z)<.052&&abs(y-chestY)<.05&&abs(x-mid)<.085;});
  const chest=put(yield* bone(trunk));
  // Which corners belong to an arm? Those near it that follow it better than they follow the chest.
  const pull=new Uint8Array(n),turns=[];
  for(const b of bones){const t=[];for(const p of poses){t.push(carry(rest,p,b.ids,b.w));yield;}turns.push(t);}
  let count=0;for(const i of near)for(const s of ['R','L']){
    if(!(++count&63))yield;
    const [a,b,c]=man[s];if(min(toLine(at(i),a,b)[0],toLine(at(i),b,c)[0])>.055)continue;
    const miss=k=>{let e=0;poses.forEach((p,q)=>{e+=off(turns[k][q],rest,p,i);});return e;};
    if(min(miss(arms[s].upper),miss(arms[s].fore))<miss(chest)*.9)pull[i]=s==='R'?1:2;
  }
  const ix=g.index?g.index.array:null,m=ix?ix.length:n,seen=new Uint8Array(n);for(const i of near)seen[i]=1;
  // The clothes are the pieces that reach across the body; quiver, purse and straps are pieces of their own and hang over the armour.
  const root=new Int32Array(n).map((_,i)=>i),top=i=>{while(root[i]!==i)i=root[i]=root[root[i]];return i;},spots=new Map();
  for(const i of near){const k=at(i).map(v=>round(v*2e4)).join();if(spots.has(k))root[top(i)]=top(spots.get(k));else spots.set(k,i);}
  for(let k=0;k<m;k+=3){const [a,b,c]=[0,1,2].map(q=>ix?ix[k+q]:k+q);if(seen[a]&&seen[b]&&seen[c]){root[top(a)]=top(b);root[top(b)]=top(c);}}
  const reach=new Map();for(const i of near){const t=top(i),z=rest[i*3+2],r=reach.get(t);if(r){r[0]=min(r[0],z);r[1]=max(r[1],z);}else reach.set(t,[z,z]);}
  const cloth=i=>{const r=reach.get(top(i));return r[1]-r[0]>.15;};
  // The skin under the armour: triangles of the trunk, of either arm, and of the clothes on the trunk alone.
  const skins=[[],[],[],[]];
  for(let k=0;k<m;k+=3){
    if(!(k%3072))yield;
    const t=[0,1,2].map(q=>ix?ix[k+q]:k+q);if(!seen[t[0]]||!seen[t[1]]||!seen[t[2]])continue;
    const [a,b,c]=t.map(at),e=sub(b,a),h=sub(c,a),N=cross(e,h),mine=t.map(i=>pull[i]);
    const tri=[a,e,h,N,[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3],max(hypot(...e),hypot(...h))];
    for(const s of [0,1,2])if(s?mine.filter(v=>v===s).length>1:mine.includes(0))skins[s].push(tri);
    if(mine.includes(0)&&cloth(t[0]))skins[3].push(tri);
  }
  // From o along d, how far it is to the outermost skin that faces outwards: a tabard over a tunic. 0 if there is none within reach.
  // On an arm nothing counts that lies far outside the first skin met: that would be the coat.
  const cast=(s,o,d,reach=.14,layer=.012)=>{
    let best=0,first=reach;
    for(const [a,e,h,N,c,size] of skins[s]){
      if(dot(N,d)<=0)continue;
      const q=sub(c,o),t0=dot(q,d);if(t0+size<best||t0-size>reach||dot(q,q)-t0*t0>size*size)continue;
      const den=dot(N,d),t=dot(sub(a,o),N)/den;if(t<.008||t>reach||t<=best)continue;
      const x=add(add(o,d,t),a,-1),r=cross(x,h),l=dot(N,N),u=dot(r,N)/l,v=dot(cross(e,x),N)/l;
      if(u>=-.01&&v>=-.01&&u+v<=1.01){best=t;first=min(first,t);}
    }
    return (s===1||s===2)&&best>first+layer?first:best;
  };
  f={man,rest,poses,bones,put,arms,chest,pull,near,at,cast,cloth,mid};fits.set(um,f);return f;
}
// Radii read by rays on a grid, holes filled from their neighbours and lumps such as a purse cut off, then made even.
function even(R,rows,cols,wrap,passes=2,limit=1.14){
  const at=(i,j)=>R[i*cols+(wrap?(j+cols)%cols:clamp(j,0,cols-1))];
  for(let k=0;k<12&&R.includes(0);k++){const S=R.slice();for(let i=0;i<rows;i++)for(let j=0;j<cols;j++)if(!at(i,j)){let s=0,n=0;for(const [a,b] of [[0,1],[0,-1],[1,0],[-1,0]])if(i+a>=0&&i+a<rows){const v=at(i+a,j+b);if(v){s+=v;n++;}}if(n)S[i*cols+j]=s/n;}R=S;}
  {const S=R.slice();for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const v=[];for(let b=-3;b<=3;b++)v.push(at(i,j+b));for(const a of [-1,1])if(i+a>=0&&i+a<rows)v.push(at(i+a,j));v.sort((a,b)=>a-b);S[i*cols+j]=min(at(i,j),v[v.length>>1]*limit);}R=S;}
  for(let k=0;k<passes;k++){const S=R.slice();for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const up=i?at(i-1,j):at(i,j),dn=i<rows-1?at(i+1,j):at(i,j),a=(at(i,j)*2+at(i,j-1)+at(i,j+1)+(up+dn)*.5)/5;S[i*cols+j]=mix(a,max(a,at(i,j)),.7);}R=S;}
  return R;
}

// ---------- making metal ----------
class Smith{
  constructor(){this.p=[];this.n=[];this.t=[];this.c=[];this.i=[];this.b=[];this.w=[];this.rand=(s=>()=>(s=s*16807%2147483647)/2147483647)(7919);}
  get size(){return this.p.length/3;}
  corner(p,n,u,v,m,shade,hold){
    this.p.push(...p);this.n.push(...unit(n));this.t.push(u/m.tile,v/m.tile);this.c.push(m.c[0]*shade,m.c[1]*shade,m.c[2]*shade,m.tag);
    for(let k=0;k<4;k++){const h=hold[k];this.b.push(h?h[0]:0);this.w.push(h?h[1]:0);}
    return this.size-1;
  }
  // A net of points over a surface. s(u,v) → {p,n,x: along u,y: along v,hold}. lift(a,b) → height and lean of the metal there.
  net(s,us,vs,m,lift,{shade=1,fade=null,at=[0,0]}={}){
    const rows=vs.length,cols=us.length,first=this.size;let flip=null;
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const q=s(us[j],vs[i]),[h,lx=0,ly=0]=lift(j/(cols-1),i/(rows-1),us[j],vs[i]);
      this.corner(add(q.p,q.n,h),add(add(q.n,q.x,lx),q.y,ly),at[0]+q.s,at[1]+q.t,m,shade*(fade?fade(j/(cols-1),i/(rows-1)):1),q.hold);
      if(flip===null)flip=dot(cross(q.x,q.y),q.n)<0;
    }
    for(let i=1;i<rows;i++)for(let j=1;j<cols;j++){const d=first+i*cols+j,a=d-cols-1,b=d-cols,c=d-1;this.i.push(...(flip?[a,d,b,a,c,d]:[a,b,d,a,d,c]));}
  }
  // A border: a rounded strip along a path on the surface. path: [u,v] pairs; wide in true lengths.
  hem(s,path,wide,high,m,shade=1){
    const pts=path.map(([u,v])=>s(u,v)),first=this.size,prof=[[-1,-.2,-.9],[0,1,0],[1,-.2,.9]];let run=0;
    pts.forEach((q,i)=>{
      const a=pts[max(0,i-1)].p,b=pts[min(pts.length-1,i+1)].p,d=unit(sub(b,a)),x=unit(cross(q.n,d));if(i)run+=hypot(...sub(q.p,pts[i-1].p));
      for(const [k,h,l] of prof)this.corner(add(add(q.p,x,k*wide/2),q.n,q.up+h*high),add(q.n,x,l),k*wide/2,run,m,shade,q.hold);
    });
    for(let i=1;i<pts.length;i++)for(let j=1;j<3;j++){const d=first+i*3+j,a=d-4,b=d-3,c=d-1;this.i.push(a,b,d,a,d,c);}
  }
  boss(q,r,h,m,sides=6){
    const c=this.corner(add(q.p,q.n,q.up+h),q.n,0,0,m,1.05,q.hold),f=this.size;
    for(let k=0;k<sides;k++){const a=k/sides*PI*2,d=add(q.x.map(v=>v*cos(a)),q.y,sin(a));this.corner(add(add(q.p,d,r),q.n,q.up),add(q.n,d,1.1),r*cos(a),r*sin(a),m,.95,q.hold);}
    const out=dot(cross(q.x,q.y),q.n)>0;for(let k=0;k<sides;k++){const a=f+k,b=f+(k+1)%sides;this.i.push(c,...(out?[a,b]:[b,a]));}
  }
  done(){
    // every face turned the way its corners look
    const {p,n,i:x}=this;
    for(let t=0;t<x.length;t+=3){
      const at=q=>[p[x[t+q]*3],p[x[t+q]*3+1],p[x[t+q]*3+2]],nn=[0,0,0];for(let q=0;q<3;q++)for(let c=0;c<3;c++)nn[c]+=n[x[t+q]*3+c];
      if(dot(cross(sub(at(1),at(0)),sub(at(2),at(0))),nn)<0)[x[t+1],x[t+2]]=[x[t+2],x[t+1]];
    }
    const g=new T.BufferGeometry(),f=(a,n)=>new T.BufferAttribute(new Float32Array(a),n);
    g.setAttribute('position',f(this.p,3));g.setAttribute('normal',f(this.n,3));g.setAttribute('uv',f(this.t,2));g.setAttribute('_wcol',f(this.c,4));g.setIndex(this.i);
    return g;
  }
}
// A row of scales, each a little domed, the lower edge standing off over the row beneath. from/to in u, top/foot in v.
function scales(k,s,from,to,top,foot,count,L,{bands=false,over=.0042,under=.0012,scallop=0}={}){
  const w=(to-from)/count;
  for(let j=0;j<count;j++){
    const a=from+w*j,shade=mix(.84,1.1,k.rand()),lean=(k.rand()-.5)*.1,vs=[top,mix(top,foot,.5),foot],us=bands?[a,a+w*.5,a+w]:[a-w*.05,a+w*.5,a+w*1.07];
    const at=[k.rand(),k.rand()];
    k.net((u,v)=>s(u,v===foot?mix(foot,top,scallop*abs((u-a)/w*2-1)**2):v),us,vs,L.plate,(x,y)=>[mix(under,over,y)+(bands?.0002:.0009)*(1-(x*2-1)**2)+(bands?0:.0007*(x*2-1)),(x*2-1)*(bands?.12:.42)+lean,mix(-.1,.42,y)],{shade,at,fade:(x,y)=>mix(.62,1.04,step(0,.45,y))});
    if(bands)continue;
    // the lacing that holds it to its neighbour: two thongs, one above the other
    const q=s(a+w*.5,mix(top,foot,.5)),wide=.0011;
    for(const [v0,v1] of [[.3,.62]]){
      const p=[v0,v1].map(v=>s(a,mix(top,foot,v))),f=k.size;
      p.forEach((r,i)=>{for(const e of [-1,1])k.corner(add(add(r.p,q.x,e*wide),r.n,mix(under,over,[v0,v1][i])+.0009),add(r.n,q.x,e*.5),e*wide,i*.006,L.lace,1,r.hold);});
      const o=dot(cross(q.x,sub(p[1].p,p[0].p)),q.n)>0;k.i.push(...(o?[f,f+1,f+3,f,f+3,f+2]:[f,f+3,f+1,f,f+2,f+3]));
    }
  }
}
const range=(a,b,n)=>Array.from({length:n+1},(_,i)=>mix(a,b,i/n));

// ---------- the coat ----------
// The trunk as a surface: u is the angle from straight ahead (+ to the right), v the height.
const TURN=48;
function* trunk(f){
  if(f.trunk)return f.trunk;
  const {coat}=f.man,H=14,y0=coat.hem-.012,y1=coat.top+.006,ys=range(y0,y1,H),mids=ys.map(y=>{
    const xs=f.near.filter(i=>!f.pull[i]&&abs(f.rest[i*3+1]-y)<.012&&abs(f.rest[i*3+2])<.04).map(i=>f.rest[i*3]).sort((a,b)=>a-b);return (xs[floor(xs.length*.08)]+xs[floor(xs.length*.8)])/2||f.mid;});
  const avg=mids.reduce((a,b)=>a+b)/(H+1),lean=mids.reduce((a,m,i)=>a+(m-avg)*(i-H/2),0)/mids.reduce((a,_,i)=>a+(i-H/2)**2,0),axis=mids.map((_,i)=>avg+lean*(i-H/2));
  yield;let R=[];for(let i=0;i<=H;i++){const y=ys[i];yield;for(let j=0;j<TURN;j++){const a=j/TURN*PI*2;R.push(f.cast(3,[axis[i],y,0],[cos(a),0,sin(a)],.13));}}
  R=even(R,H+1,TURN,true,2,1.1);
  // Carriers on a coarser net, each with the corners of the trunk around it.
  const NU=14,NV=7,nodes=[],trunkers=f.near.filter(i=>!f.pull[i]&&f.cloth(i));
  const spot=(u,v)=>{const y=clamp((v-y0)/(y1-y0),0,1)*H,i=min(H-1,floor(y)),t=y-i,a=((u/(PI*2)*TURN)%TURN+TURN)%TURN,j=floor(a),b=a-j,r=(i,j)=>R[i*TURN+j%TURN];
    const rad=mix(mix(r(i,j),r(i,j+1),b),mix(r(i+1,j),r(i+1,j+1),b),t);return [mix(axis[i],axis[i+1],t)+cos(u)*rad,v,sin(u)*rad];};
  for(let i=0;i<=NV;i++)for(let j=0;j<NU;j++){
    yield;const c=spot(j/NU*PI*2,mix(y0,y1,i/NV));let ids=[],w=[],r=.03;
    while(ids.length<24&&r<.09){ids=[];w=[];for(const k of trunkers){const d=hypot(...sub(f.at(k),c));if(d<r){ids.push(k);w.push((1-(d/r)**2)**2+.02);}}r*=1.25;}
    nodes.push(f.put({ids,w}));
  }
  const s=(u,v)=>{
    const e=.02,p=spot(u,v),x=sub(spot(u+e*2,v),spot(u-e*2,v)),y=sub(spot(u,v-.006),spot(u,v+.006)),n=unit(cross(y,x)),out=[cos(u),0,sin(u)],k=dot(n,out)<0?-1:1;
    const a=((u/(PI*2)*NU)%NU+NU)%NU,j=floor(a),b=a-j,h=clamp((v-y0)/(y1-y0),0,.9999)*NV,i=floor(h),t=h-i,at=(i,j)=>nodes[i*NU+j%NU];
    return {p,n:n.map(v=>v*k),x:unit(x),y:unit(y),s:u*.075,t:-v,up:.0045,hold:[[at(i,j),(1-b)*(1-t)],[at(i,j+1),b*(1-t)],[at(i+1,j),(1-b)*t],[at(i+1,j+1),b*t]]};
  };
  return f.trunk={s,spot};
}
const raised=(s,h)=>(u,v)=>{const q=s(u,v);return {...q,p:add(q.p,q.n,h.call?h(v):h)};};
function* coat(k,f,level,L){
  const {coat:c}=f.man,bands=level===3,s=raised((yield* trunk(f)).s,v=>.0042+.0038*step(c.belt[0],c.belt[0]-.02,v)),G=.62,F=PI*2-G; // G: half the gap in front
  const wide=bands?.036:.0128,lap=1.16,girth=.47;
  const row=(a,b,top,foot)=>scales(k,s,a,b,top,foot,max(2,round((b-a)/(PI*2)*girth/wide)),L,{bands,scallop:bands?.1:.12});
  // under the arms all the way round, above them a breast on either side and the back
  const rows=bands?4:3,high=bands?4:4,h=(c.pit-c.belt[1])/rows,k1=(c.top-c.pit)/high,skirt=5,h2=(c.belt[0]-c.hem)/skirt,A=1.02,B=PI-.98;
  const foot=(a,b,y)=>bands&&k.hem(s,range(a,b,max(3,round((b-a)*5))).map(u=>[u,y]),.0017,.0009,L.rim);
  for(let i=0;i<rows;i++){yield;const y=c.belt[1]+h*i;row(G,F,y+h*lap,y);if(i||bands)foot(G,F,y);}
  for(let i=0;i<high;i++){yield;const y=c.pit+k1*i,t=(i+.5)/high,a=mix(1.24,A,step(0,.7,t)),b=mix(PI-1.2,B,step(0,.7,t));
    for(const [p,q] of [[G,a],[b,PI*2-b],[PI*2-a,F]]){row(p,q,y+k1*lap,y);foot(p,q,y);}}
  for(let i=0;i<skirt;i++){yield;const y=c.belt[0]-h2*(i+1),g=.42+.02*i;for(const [p,q] of [[g,PI-.05],[PI+.05,PI*2-g]]){row(p,q,y+h2*lap,y);if(i<skirt-1)foot(p,q,y);}}
  // edging
  const w=[0,.008,.005,.0042][level],t=.0048,hem=(path,wd=w)=>k.hem(raised(s,.0012),path,wd,t-.0022,L.rim);
  for(const d of [1,-1]){
    yield;const S=u=>d>0?u:PI*2-u,v=(u0,u1,a,b,n=9)=>range(0,1,n).map(q=>[S(mix(u0,u1,q)),mix(a,b,q)]);
    hem(v(G,G,c.belt[1],c.top));                                                         // beside the coat of arms
    hem(range(G,A,4).map(u=>[S(u),c.top]));
    hem([...range(0,1,8).map(q=>[S(mix(A,1.27,1-step(0,.7,1-q))),mix(c.top,c.pit,q)]),...range(1.27,PI-1.23,5).map(u=>[S(u),c.pit-.001]),...range(0,1,8).map(q=>[S(mix(B,PI-1.23,1-step(0,.7,q))),mix(c.pit,c.top,q)])]);  // round the arm
    hem(v(.42,.5,c.belt[0],c.hem));hem(range(.5,PI-.05,16).map(u=>[S(u),c.hem]),level===1?.0105:w*1.15);hem(v(PI-.05,PI-.05,c.belt[0],c.hem),w*.8);
    if(bands)for(let i=0;i<rows;i++)for(const u of [G+.16,1.4,2.2])k.boss({...s(S(u),c.belt[1]+h*(i+.5)),up:.0038},.0021,.0014,L.boss);
  }
  hem(range(B,PI*2-B,12).map(u=>[u,c.top]));
  if(bands)for(let i=0;i<high;i++)for(const u of [G+.16,PI-.7,PI+.7,F-.16])k.boss({...s(u,c.pit+k1*(i+.5)),up:.0038},.0021,.0014,L.boss);
  // braces over the shoulders
  for(const d of [1,-1]){
    yield;const M=10,o=j=>[f.mid,c.top-.02,d*.047+(j-1)*.011],turn=range(.16,PI-.16,M).map(a=>[cos(a),sin(a),0]);
    const R=even(turn.flatMap(t=>[0,1,2].map(j=>f.cast(3,o(j),t,.12))),M+1,3,false,2,1.08),pt=(i,j)=>add(o(j),turn[i],R[i*3+j]);
    const spot=(u,v)=>{const i=min(M-1,floor(v)),t=v-i,x=clamp(u/.011+1,0,2),j=min(1,floor(x));return lerp(lerp(pt(i,j),pt(i,j+1),x-j),lerp(pt(i+1,j),pt(i+1,j+1),x-j),t);};
    const q=(u,v)=>{const p=spot(u,v),x=unit(sub(spot(.011,v),spot(-.011,v))),y=unit(sub(spot(u,min(M,v+.5)),spot(u,max(0,v-.5)))),n=unit(cross(y,x)),w=dot(n,sub(p,o(1)))<0?-1:1;
      return {p,n:n.map(e=>e*w),x,y,s:u,t:v*.012,up:.0045,hold:[[f.chest,1]]};};
    k.net(q,[-.011,0,.011],range(0,M,10),L.strap,(x)=>[.0045+.0012*(1-(x*2-1)**2),(x*2-1)*.3,0]);
    for(const e of [-.011,.011])k.hem(q,range(0,M,10).map(v=>[e,v]),[0,.004,.003,.0024][level],.0018,L.rim);
  }
}

// ---------- shoulder guards ----------
function* guard(k,f,side,level,L){
  const [S,E]=f.man[side],d=side==='R'?1:-1,a=unit(sub(E,S)),bands=level===3,arm=f.arms[side].upper,skin=side==='R'?1:2;
  const o=unit(add([0,.12,d],a,-dot([0,.12,d],a))),fwd=unit(cross(a,o)),len=hypot(...sub(E,S)),reach=len*.56;
  // v below 0: over the top of the shoulder, turning about its middle; above 0 down along the arm. u: round the arm.
  const dome=1.02,NV=11,NU=11,W=1.5,ray=(u,v)=>{const lat=v<0?-v:0,c=v<0?S:add(S,a,v*reach),n=add(o.map(x=>x*cos(u)),fwd,sin(u));return [c,v<0?unit(add(n.map(x=>x*cos(lat*dome)),a,-sin(lat*dome))):n];};
  let R=[];for(let i=0;i<=NV;i++)for(let j=0;j<=NU;j++){if(!j)yield;const [c,n]=ray(mix(-W,W,j/NU),mix(-1,1,i/NV));const r=f.cast(skin,c,n,.075,.024),b=f.cast(f.man.coat?3:0,c,n,.06);R.push(max(r,i<NV/2||(!f.man.coat&&b<r+.02)?b:0));}
  R=even(R,NV+1,NU+1,false,6,1.2);
  const spot=(u,v)=>{const y=(v+1)/2*NV,i=clamp(floor(y),0,NV-1),t=clamp(y-i,0,1),x=(u+W)/(2*W)*NU,j=clamp(floor(x),0,NU-1),b=clamp(x-j,0,1),r=(i,j)=>R[i*(NU+1)+j];
    const [c,n]=ray(u,v);return add(c,n,mix(mix(r(i,j),r(i,j+1),b),mix(r(i+1,j),r(i+1,j+1),b),t)+.0042+(f.man.plates||0)*mix(-.35,1,step(-1,.1,v))+.003*max(0,v)**1.5);};
  const s=(u,v)=>{const p=spot(u,v),x=sub(spot(u+.05,v),spot(u-.05,v)),y=sub(spot(u,min(1,v+.05)),spot(u,max(-1,v-.05)));let n=unit(cross(y,x));if(dot(n,ray(u,v)[1])<0)n=n.map(q=>-q);
    const w=step(-1,.1,v)*.72+.28;return {p,n,x:unit(x),y:unit(y),s:u*.04,t:v*.05,up:.004,hold:[[arm,w],[f.chest,1-w]]};};
  const rows=bands?5:6,span=v=>mix(.62,1.34,step(-1,.15,v)),edge=range(-.86,1,rows);
  for(let i=0;i<rows;i++){
    yield;const u=span(edge[i+1]),h=edge[i+1]-edge[i];
    scales(k,s,-u,u,edge[i]-h*.14*(i>0),edge[i+1],bands?3:round(u*2*.044/.0118),L,{bands,over:.0046,scallop:.1});
    if(bands){
      if(i<rows-1)k.hem(s,range(-u,u,8).map(x=>[x,edge[i+1]]),.0016,.0009,L.rim);
      // lacing between the bands, crossed
      for(let j=0;j<7;j++){const x=mix(-u*.84,u*.84,j/6),y0=edge[i]+h*.3,y1=edge[i]+h*.86;k.hem(s,[[x-.05,y0],[x+.05,y1]],.0024,.0011,L.lace);}
    }
  }
  const w=[0,.008,.005,.0042][level],rim=[...range(-.86,1,9).map(v=>[-span(v),v]),...range(-span(1),span(1),9).slice(1).map(u=>[u,1]),...range(1,-.86,9).slice(1).map(v=>[span(v),v]),...range(span(-.86),-span(-.86),5).slice(1).map(u=>[u,-.86])];
  k.hem(raised(s,.0008),rim,w,.003,L.rim);
  // a strap over the shoulder holds it to the brace; it lies on the cloth all the way
  if(f.man.coat){
    const tip=s(0,-.78),K=5,end=[f.mid,0,d*.052],line=range(0,1,K).map(v=>{
      const x=mix(tip.p[0],end[0],v),z=mix(tip.p[2],end[2],v),low=[x,S[1]-.012,z],t=max(f.cast(3,low,[0,1,0],.09),f.cast(skin,low,[0,1,0],.09,.03));return [x,t?low[1]+t+.0035:0,z];});
    line[0]=add(tip.p,tip.n,.0052);for(let i=1;i<=K;i++)if(!line[i][1])line[i][1]=line[i-1][1];
    line[K][1]+=.003;
    const strap=(u,v)=>{const i=min(K-1,floor(v)),p=lerp(line[i],line[i+1],v-i),y=unit(sub(line[min(K,i+1+(v>i))]||line[K],line[i])),x=unit(cross(y,[0,1,0])),n=unit(cross(x,y)),w=tip.hold[0][1]*(1-v/K);
      return {p:add(p,x,u),n:n[1]<0?n.map(e=>-e):n,x,y,s:u,t:v*.008,up:.0012,hold:[[arm,w],[f.chest,1-w]]};};
    k.net(strap,[-.007,0,.007],range(0,K,K),L.strap,x=>[.0012*(1-(x*2-1)**2),(x*2-1)*.3,0]);
    k.boss(strap(0,.3),.003,.002,L.boss);
  }
  if(level>1)for(const v of [-.6,.3])for(const u of [-1,1])k.boss({...s(u*(span(v)-.17),v),up:.0055},.0019,.0014,L.boss);
}

// ---------- bracers ----------
function* bracer(k,f,side,level,L){
  const [,E,H]=f.man[side],d=side==='R'?1:-1,a=unit(sub(H,E)),len=hypot(...sub(H,E)),bone=f.arms[side].fore,skin=side==='R'?1:2;
  const up=[-.35,.35,d],o=unit(add(up,a,-dot(up,a))),fwd=unit(cross(a,o)),NV=6,NU=16,v0=.22,v1=.84;
  const out=u=>add(o.map(x=>x*cos(u)),fwd,sin(u)),mids=range(v0,v1,NV).map(v=>add(E,a,v*len));let R;
  for(let k=0;k<3;k++){
    yield;R=even(mids.flatMap(m=>range(0,NU-1,NU-1).map(j=>f.cast(skin,m,out(j/NU*PI*2),.036))),NV+1,NU,true,k<2?1:3,1.1);
    const calm=[...R].sort((a,b)=>a-b)[R.length>>1]*1.3;R=R.map(r=>min(r,calm));
    if(k<2){const by=mids.map((_,i)=>{let m=[0,0,0];for(let j=0;j<NU;j++)m=add(m,out(j/NU*PI*2),R[i*NU+j]/NU);return m;});by.forEach((_,i)=>{const b=lerp(lerp(by[0],by[NV],i/NV),by[NV>>1],.4);mids[i]=add(mids[i],b,.9*min(1,.012/(hypot(...b)||1)));});}
  }
  const spot=(u,v)=>{const y=clamp((v-v0)/(v1-v0),0,1)*NV,i=min(NV-1,floor(y)),t=y-i,x=((u/(PI*2)*NU)%NU+NU)%NU,j=floor(x),b=x-j,r=(i,j)=>R[i*NU+j%NU],n=out(u);
    return add(add(lerp(mids[i],mids[i+1],t),a,(v-clamp(v,v0,v1))*len),n,mix(mix(r(i,j),r(i,j+1),b),mix(r(i+1,j),r(i+1,j+1),b),t)+.0036);};
  const s=(u,v)=>{const p=spot(u,v),x=sub(spot(u+.1,v),spot(u-.1,v)),y=sub(spot(u,v+.04),spot(u,v-.04)),n=unit(cross(y,x)),q=add(o.map(x=>x*cos(u)),fwd,sin(u));return {p,n:dot(n,q)<0?n.map(v=>-v):n,x:unit(x),y:unit(y),s:u*.02,t:v*len,up:.001,hold:[[bone,1]]};};
  const top=u=>v0-.13*max(0,cos(u))**2+.02,steel=level===3?LEVELS[2].plate:L.plate,U=2.5;
  if(level===3){ // splints on leather
    k.net((u,v)=>s(u,mix(top(u),v1,v)),range(-U,U,14),range(0,1,2),LEVELS[1].strap,()=>[0]);
    for(let j=0;j<9;j++){const w=U*2/9,u=-U+w*j;k.net((x,v)=>s(x,mix(top(x),v1,v)),[u+w*.08,u+w*.5,u+w*.92],[0,.5,1],steel,x=>[.0014+.0009*(1-(x*2-1)**2),(x*2-1)*.5],{shade:mix(.88,1.06,k.rand())});}
  }else for(const [p,q] of [[-U,-.86],[-.84,.84],[.86,U]])k.net((x,v)=>s(x,mix(top(x),v1,v)),range(p,q,6),[0,.33,.66,1],steel,x=>[.0014+(abs(p+q)<1?.0007:0),(x*2-1)*.12],{shade:abs(p+q)<1?1.04:.92});
  const line=v=>range(-U,U,16).map(u=>[u,mix(top(u),v1,v)]);
  k.hem(s,line(0),.0036,.0022,L.rim);k.hem(s,line(1),.0036,.0022,L.rim);
  for(const v of [.32,.72])k.hem(s,range(U-.1,PI*2-U+.1,5).map(u=>[u,mix(top(u),v1,v)]),.005,.002,LEVELS[1].strap);
}

// ---------- the mirror plate ----------
// A round plate of bright steel, and on it the palm over the town in gold, so that the arms of the house are still on his breast.
function mirror(k,f,L){
  const [y,r]=f.man.chest,s=0,hits=[];
  for(const dy of range(-.95,.95,8))for(const dz of range(-.95,.95,8)){if(hypot(dy,dz)>1)continue;const o=[f.mid,y+dy*r,dz*r],t=f.cast(s,o,[1,0,0],.13);if(t)hits.push([o[0]+t,o[1],o[2]]);}
  if(hits.length<5)return;
  // the plane that lies on the breast
  let sx=0,sy=0,sz=0,yy=0,zz=0,xy=0,xz=0;const N=hits.length;for(const h of hits){sx+=h[0]/N;sy+=h[1]/N;sz+=h[2]/N;}
  for(const h of hits){yy+=(h[1]-sy)**2;zz+=(h[2]-sz)**2;xy+=(h[0]-sx)*(h[1]-sy);xz+=(h[0]-sx)*(h[2]-sz);}
  const by=clamp(xy/yy,-.45,.45),bz=clamp(xz/(zz||1),-.2,.2),n=unit([1,-by,-bz]);
  const ry=unit(add([0,1,0],n,-n[1])),rx=unit(cross(ry,n)),high=max(...hits.map(h=>dot(sub(h,[sx,y,0]),n))),c=add([sx+by*(y-sy),y,0],n,high+.0045),hold=[[f.chest,1]];
  const m=(u,v)=>{const p=add(add(c,rx,u),ry,v),q=min(1,hypot(u,v)/r),h=.0052*(1-q*q);return {p:add(p,n,h),n:unit(add(add(n,rx,u/r*.32),ry,v/r*.32)),x:rx,y:ry,s:u,t:v,up:0,hold};};
  const disc=(r0,r1,seg,mat,lift,lean,shade=1)=>k.net((a,q)=>{const e=m(sin(a)*q,cos(a)*q);return {...e,x:add(rx.map(v=>v*cos(a)),ry,-sin(a)),y:add(rx.map(v=>v*sin(a)),ry,cos(a)),};},range(0,PI*2,seg),range(r0,r1,2),mat,(x,q)=>[lift(q),0,lean(q)],{shade});
  disc(.0001,r*.72,30,L.field,()=>0,()=>0);disc(r*.71,r*.86,30,L.mirror,()=>0,()=>0);
  disc(r*.84,r*1.02,30,gold,q=>.0022*sin(q*PI)-(q>.9?.004:0),q=>(q-.5)*1.7);
  disc(r*.70,r*.735,26,gold,q=>.0009*sin(q*PI),q=>(q-.5)*1.2);
  for(let i=0;i<12;i++){const a=i/12*PI*2;k.boss({...m(sin(a)*r*.93,cos(a)*r*.93),up:.0014},.0017,.0014,L.mirror,5);}
  const blade=(pts,w,h=.0011)=>{const f0=k.size;pts.forEach(([u,v],i)=>{
    const a=pts[max(0,i-1)],b=pts[min(pts.length-1,i+1)],l=hypot(b[0]-a[0],b[1]-a[1]),t=[-(b[1]-a[1])/l,(b[0]-a[0])/l],e=w[i],q=m(u,v),side=add(rx.map(v=>v*t[0]),ry,t[1]);
    for(const g of [-1,0,1])k.corner(add(add(q.p,side,g*e),q.n,g?.0001:h),add(q.n,side,g*.8),u+g*e,v,gold,1,hold);});
    for(let i=1;i<pts.length;i++)for(const j of [0,1]){const a=f0+(i-1)*3+j,b=a+1,c=a+3,d=a+4;k.i.push(a,b,d,a,d,c);}};
  const z=r/.03;
  blade([[0,-.0095*z],[.0004*z,-.002*z],[0,.0062*z]],[.0016*z,.0012*z,.001*z]);
  for(let i=-3;i<=3;i++){const a=i*.5,x=sin(a),q=cos(a),t=[0,.35,.7,1].map(t=>[x*.0145*t*z,(.006+q*.0105*t-(.0062*abs(x)+.001)*t*t*1.2)*z]);blade(t,[.0008*z,.0019*z,.0015*z,.0002*z],.0013);}
  for(const [u,w,h] of [[-.0085,.0028,.0062],[0,.0034,.0042],[.0085,.0028,.0062]])blade([[u*z,-.0165*z],[u*z,(-.0165+h)*z]],[w*z,w*z],.0012);
  blade([[-.0125*z,-.0172*z],[.0125*z,-.0172*z]],[.0011*z,.0011*z],.0012);
}

// What a man of this kind wears at this level, or null. dress writes it for the pose p, from the corner given onwards.
// In small steps, so that a battle can go on in between: every yield is a place to stop for this frame.
export function* armourSteps(kind,level,um){
  const man=MEN[kind],L=LEVELS[min(3,level)];if(!man||!L||!um.frames.idle)return null;
  const f=yield* measure(kind,um),k=new Smith();
  if(man.coat)yield* coat(k,f,level,L);
  for(const s of ['R','L']){yield* guard(k,f,s,level,L);if(level>1&&!man.sleeves)yield* bracer(k,f,s,level,L);}
  yield;if(level>2)mirror(k,f,L);yield;
  const g=k.done(),P=g.attributes.position.array,N=g.attributes.normal.array,B=Uint16Array.from(k.b),W=Float32Array.from(k.w),count=k.size;
  const used=[...new Set(B)];
  return {add:[g],dress(p,n,out,from){
    const pose=p.array||p,M=[];for(const b of used)M[b]=carry(f.rest,pose,f.bones[b].ids,f.bones[b].w);
    for(let i=0,o=from*3;i<count;i++,o+=3){
      const x=P[i*3],y=P[i*3+1],z=P[i*3+2],a=N[i*3],b=N[i*3+1],c=N[i*3+2];let X=0,Y=0,Z=0,A=0,D=0,C=0;
      for(let q=0;q<4;q++){const w=W[i*4+q];if(!w)continue;const m=M[B[i*4+q]];
        X+=w*(m[0]*x+m[1]*y+m[2]*z+m[9]);Y+=w*(m[3]*x+m[4]*y+m[5]*z+m[10]);Z+=w*(m[6]*x+m[7]*y+m[8]*z+m[11]);
        A+=w*(m[0]*a+m[1]*b+m[2]*c);D+=w*(m[3]*a+m[4]*b+m[5]*c);C+=w*(m[6]*a+m[7]*b+m[8]*c);}
      const l=hypot(A,D,C)||1;out.p[o]=X;out.p[o+1]=Y;out.p[o+2]=Z;out.n[o]=A/l;out.n[o+1]=D/l;out.n[o+2]=C/l;
    }
  }};
}
export function armourPlan(kind,level,um){const work=armourSteps(kind,level,um);for(;;){const r=work.next();if(r.done)return r.value;}}
