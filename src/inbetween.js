// Straight-line blending between two keys flattens a body that turns far between them: halfway through the swordsman's
// recovery (150 degrees at the chest) he was as thin as paper. Where neighbouring keys of a set are further apart than one
// blend can bear, extra keys are made once at load, turning each part of the body about its own axis.
import { BufferAttribute, BufferGeometry } from 'three';
const BANDS=14,LIMIT=1.05,STEP=.9; // radians: what a blend may cover, and the largest step left after splitting

// Heading of each slice of the body from pose A to pose B, with the slice's own axis in both. Below the hips every leg has
// its own. Arms and gear go with the chest.
function turns(A,B,idle,H){
  const p=idle.attributes.position,w=idle.attributes._wcol,slot=new Uint8Array(p.count),n=BANDS+2;
  const m=Array.from({length:n},()=>({n:0,ax:0,az:0,bx:0,bz:0,s:0,c:0,angle:0}));
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)/H,z=p.getZ(i)/H,gear=w&&w.getW(i)>.5;
    slot[i]=gear||Math.abs(z)>.15&&y>.36?255:y<.36?(z>0?1:0):2+Math.min(BANDS-1,Math.floor((y-.36)/.68*BANDS));
    const q=m[slot[i]];if(!q)continue;
    q.n++;q.ax+=A.getX(i);q.az+=A.getZ(i);q.bx+=B.getX(i);q.bz+=B.getZ(i);
  }
  for(const q of m)if(q.n)for(const k of ['ax','az','bx','bz'])q[k]/=q.n;
  for(let i=0;i<p.count;i++){
    const q=m[slot[i]];if(!q)continue;
    const x=A.getX(i)-q.ax,z=A.getZ(i)-q.az,X=B.getX(i)-q.bx,Z=B.getZ(i)-q.bz;
    q.c+=x*X+z*Z;q.s+=x*Z-z*X;
  }
  for(const q of m)q.angle=q.n>8?Math.atan2(q.s,q.c):0;
  const chest=2+Math.floor((.7-.36)/.68*BANDS);
  // The slices share their axes smoothly, or the coat would tear between two of them.
  const soft=m.map((q,i)=>{
    if(i<2)return q;
    const o={angle:0,ax:0,az:0,bx:0,bz:0};let sum=0;
    for(let j=Math.max(2,i-2);j<=Math.min(n-1,i+2);j++){
      if(!m[j].n)continue;
      const k=(3-Math.abs(i-j))*Math.min(1,m[j].n/20);sum+=k;
      for(const f in o)o[f]+=k*m[j][f];
    }
    if(sum)for(const f in o)o[f]/=sum;
    return o;
  });
  return {slot,soft,chest,angle:soft[chest].angle};
}
export function inbetween(a,b,idle,H,t,plan=turns(a.attributes.position,b.attributes.position,idle,H)){
  const g=new BufferGeometry(),A=a.attributes,B=b.attributes,n=A.position.count;
  for(const name in A)if(name!=='position'&&name!=='normal')g.setAttribute(name,A[name]);
  g.setIndex(a.index);
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3),{slot,soft,chest}=plan,y=idle.attributes.position;
  for(let i=0;i<n;i++){
    let q=soft[slot[i]===255?chest:slot[i]],ax=q.ax,az=q.az,bx=q.bx,bz=q.bz,angle=q.angle;
    if(slot[i]!==255&&slot[i]>=2){ // between the middles of two slices
      const f=(y.getY(i)/H-.36)/.68*BANDS-.5,j=Math.max(0,Math.min(BANDS-2,Math.floor(f))),k=Math.max(0,Math.min(1,f-j)),u=soft[2+j],v=soft[3+j];
      angle=u.angle+(v.angle-u.angle)*k;ax=u.ax+(v.ax-u.ax)*k;az=u.az+(v.az-u.az)*k;bx=u.bx+(v.bx-u.bx)*k;bz=u.bz+(v.bz-u.bz)*k;
    }
    const c=Math.cos(angle*t),s=Math.sin(angle*t),d=Math.cos(angle*(t-1)),e=Math.sin(angle*(t-1));
    const x=A.position.getX(i)-ax,z=A.position.getZ(i)-az,X=B.position.getX(i)-bx,Z=B.position.getZ(i)-bz,o=i*3;
    pos[o]=ax+(bx-ax)*t+(x*c-z*s)*(1-t)+(X*d-Z*e)*t;
    pos[o+1]=A.position.getY(i)*(1-t)+B.position.getY(i)*t;
    pos[o+2]=az+(bz-az)*t+(z*c+x*s)*(1-t)+(Z*d+X*e)*t;
    const u=A.normal.getX(i),w=A.normal.getZ(i),U=B.normal.getX(i),W=B.normal.getZ(i);
    const nx=(u*c-w*s)*(1-t)+(U*d-W*e)*t,ny=A.normal.getY(i)*(1-t)+B.normal.getY(i)*t,nz=(w*c+u*s)*(1-t)+(W*d+U*e)*t,l=Math.hypot(nx,ny,nz)||1;
    nor[o]=nx/l;nor[o+1]=ny/l;nor[o+2]=nz/l;
  }
  g.setAttribute('position',new BufferAttribute(pos,3));g.setAttribute('normal',new BufferAttribute(nor,3));
  g.computeBoundingSphere();
  return g;
}
// Fill the gaps of a looping set. Adds frames named <key>_<n> (and their weapon variants) and returns {key:{to,keys}},
// which motion.js through() follows, or null when every blend is already sound.
export function bridgeKeys(frames,keys,H,variants=1){
  const out={};let any=false;
  if(keys.length<3)return null;
  keys.forEach((from,i)=>{
    const to=keys[(i+1)%keys.length],a=frames[from],b=frames[to];
    if(!a?.attributes.normal||!b?.attributes.normal||a===b)return;
    const {angle}=turns(a.attributes.position,b.attributes.position,frames.idle,H);
    if(Math.abs(angle)<LIMIT)return;
    const n=Math.ceil(Math.abs(angle)/STEP)-1,made=[];
    for(let k=1;k<=n;k++){
      made.push(from+'_'+k);
      for(let v=0;v<variants;v++){
        const x=v?'~'+v:'';
        if(frames[from+x]&&frames[to+x])frames[from+'_'+k+x]=inbetween(frames[from+x],frames[to+x],frames['idle'+x]||frames.idle,H,k/(n+1));
      }
    }
    out[from]={to,keys:made};any=true;
  });
  return any?out:null;
}
