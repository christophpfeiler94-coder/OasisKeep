// The imported rider's hands, sleeves and reins were welded to the mount.
// Separate the free limbs once in the bind pose and bake a replacement rig
// into the usual animation keys. +X is forward and +Z is the rider's right.
import { Vector3, BufferAttribute, BufferGeometry, Color } from 'three';
import { toolMesh } from './forge.js';
import { weaponMesh,place,bowstring } from './unit-weapons.js';

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const lerp=(a,b,t)=>a.clone().lerp(b,t);
const axisY=v(0,1,0),axisZ=v(0,0,1);
const TAU=2*Math.PI;
const HORSE='horsearcher';
const slots={
  horsearcher:[
    [[-.039,.806,-.071],[-.015,.71,-.085],[.097,.66,-.053]],
    [[-.025,.805,.07],[.007,.718,.084],[.094,.658,.052]]
  ],
  camelknight:[null,[[-.097,.86,.077],[-.08,.771,.083],[.011,.715,.041]]]
};

// Given the hand control, use the law of cosines to position the elbow.
// The pole vector defines the plane of the arm and prevents elbow flips.
export function solveArm(shoulder,goal,pole,upper,lower){
  const axis=goal.clone().sub(shoulder),distance=axis.length();
  const reach=Math.min(upper+lower-.0001,Math.max(Math.abs(upper-lower)+.0001,distance));
  if(distance<1e-8)axis.set(1,0,0);
  else axis.multiplyScalar(1/distance);
  const x=(upper*upper-lower*lower+reach*reach)/(2*reach);
  const y=Math.sqrt(Math.max(0,upper*upper-x*x));
  const across=pole.clone().addScaledVector(axis,-pole.dot(axis));
  if(across.lengthSq()<1e-10)across.crossVectors(axis,Math.abs(axis.y)<.8?axisY:axisZ);
  const elbow=shoulder.clone().addScaledVector(axis,x).addScaledVector(across.normalize(),y);
  return {shoulder,elbow,hand:shoulder.clone().addScaledVector(axis,reach)};
}

// [left wrist, right wrist] in mount coordinates. Attack 2 ends with the
// arrow drawn, 3 is the release. The sabre strikes on 4 then follows through.
const archery=[
  [[.094,.692,-.106],[.092,.659,.053]],
  [[.15,.775,-.108],[.083,.766,-.082]],
  [[.186,.85,-.078],[.049,.853,-.064]],
  [[.186,.85,-.078],[.049,.853,-.064]],
  [[.17,.836,-.115],[-.034,.852,.026]],
  [[.13,.77,-.124],[.043,.746,.055]]
];
const sabre=[
  [.021,.733,.072,-.07],[-.003,.857,.149,-.93],
  [-.054,1.005,.177,-1.02],[.065,.975,.184,.22],
  [.106,.806,.159,1.63],[.03,.708,.148,2.18]
];
export function controls(kind,key,offset=v()){
  const horse=kind===HORSE;
  const i=key==='nocked'?2:/^attack[0-5]$/.test(key)?Number(key.slice(6)):-1;
  const controls=horse ? (archery[i]||archery[0]):null;
  const draw=horse && (i===1 || i===2);
  const sword=sabre[i]||sabre[0];
  const arms=slots[kind].map((points,side)=>{
    if(!points)return null;
    const goal=v(...(horse?controls[side]:sword)).add(offset);
    const start=v(...points[0]).add(offset);
    const raised=horse && (!side||draw||i===3||i===4) && i>=1 && i<=4;
    const pole=side?v(-1,raised?.18:-.58,raised?1:.6):v(-.64,-.91,-.57);
    return solveArm(start,goal,pole,horse?.106:.113,horse?.119:.122);
  });
  const grip=horse?arms[0].hand:arms[1].hand;
  const up=horse?v(.04,1,i>0?.38:.14).normalize():v(Math.sin(sword[3]),Math.cos(sword[3]),.12).normalize();
  const nock=horse?(draw?arms[1].hand:grip.clone().addScaledVector(v(1,0,0),-.039)):null;
  return {arms,grip,up,draw,nock};
}

function tubeDistance(p,a,b){
  const u=b.clone().sub(a);
  const f=Math.max(0,Math.min(1,p.clone().sub(a).dot(u)/u.lengthSq()));
  return p.distanceTo(a.clone().addScaledVector(u,f));
}
function cutSleeves(kind,g){
  const horse=kind===HORSE;
  const seams=slots[kind].map(side=>side?.map(p=>v(...p)));
  const p=g.attributes.position,ix=g.index.array;
  const a=v(),b=v(),c=v(),pt=v(),kept=[];
  for(let i=0;i<ix.length;i+=3){
    pt.copy(a.fromBufferAttribute(p,ix[i])).add(b.fromBufferAttribute(p,ix[i+1]))
      .add(c.fromBufferAttribute(p,ix[i+2])).multiplyScalar(1/3);
    const seam=seams[pt.z<0?0:1];
    let cut=false;
    if(seam && pt.y>(horse?.632:.69) && pt.y<(horse?.844:.909)
        && pt.x>(horse?-.089:-.147) && pt.x<(horse?.124:.041)){
      const [s,e,h]=seam,z=Math.abs(pt.z);
      cut=(z>(horse?.019:.015) && pt.distanceTo(h)<.036)
        || (z>(horse?.043:.034) && tubeDistance(pt,e,h)<.034)
        || (z>(horse?.049:.053) && tubeDistance(pt,s,e)<.046);
    }
    // Trim back the ragged shoulder panels and breastplate. Preserve
    // the knight's long cloak and the archer's hanging coat below the belt.
    if(horse){
      if(pt.y>.673 && pt.y<.839 && pt.x<.065 && pt.x>-.111)cut=true;
      if(pt.y>.623 && pt.y<.693 && pt.x>.081 && pt.x<.121 && Math.abs(pt.z)<.074)cut=true;
    }else if(pt.y>.731 && pt.y<.886 && pt.x>-.119 && pt.x<-.013 && pt.z>-.046)cut=true;
    if(!cut)kept.push(ix[i],ix[i+1],ix[i+2]);
  }
  return kept;
}

const bronze=0x7d4d25,brass=0xb17b3d,edge=0xe2ae60,hide=0x56341f,iron=0x3e3736,mail=0x6a5e50,
  linen=0xc9a370,fold=0x977347,glove=0x643922,strap=0x43281a;

// A series of elliptical rings makes one curved piece. Connectivity, UV
// order and colours stay identical between every pair of animation keys.
class Parts {
  constructor(first,shared){
    this.start=first;this.shared=shared;
    this.pos=[];
    if(!shared){this.colours=[];this.index=[];this.uv=[];}
  }
  sweep(a,b,profile,sides=10,wide=1,ref=axisZ){
    const dir=b.clone().sub(a).normalize();
    if(Math.abs(dir.dot(ref))>.96)ref=axisY;
    const u=ref.clone().addScaledVector(dir,-dir.dot(ref)).normalize(),w=dir.clone().cross(u);
    const x=v(),y=v(),c=new Color();
    let first=true,arc=0,lastT=0,lastR=0;
    const dist=a.distanceTo(b);
    const turns=Math.max(1,Math.round(TAU*Math.max(...profile.map(ring=>ring[1]))/.106));
    for(const [t,r,colour] of profile){
      // Duplicate the cylindrical UV seam. Sampling through the seam
      // would smear a whole turn of embroidery across a narrow triangle.
      if(!first)arc+=Math.hypot((t-lastT)*dist,r-lastR);
      lastT=t;lastR=r;
      const surface=colour===iron||colour===mail||colour===brass||colour===edge||colour===bronze?3:
        colour===0x15233c||colour===0x263953?4:colour===hide||colour===strap||colour===glove?5:2;
      const offset=this.start+this.pos.length/3;
      x.lerpVectors(a,b,t);
      if(!this.shared)c.set(colour);
      for(let j=0;j<=sides;j++){
        const angle=TAU*j/sides;
        y.copy(x).addScaledVector(u,Math.cos(angle)*r).addScaledVector(w,Math.sin(angle)*r*wide);
        this.pos.push(y.x,y.y,y.z);
        if(this.shared)continue;
        const shade=1+.103*Math.cos(j*11)+.042*Math.sin(offset*.76);
        this.colours.push(c.r*shade,c.g*shade,c.b*shade,surface);
        this.uv.push(turns*j/sides,arc/.106);
        if(first||j===sides)continue;
        const m=offset+j,n=offset+j+1,stride=sides+1;
        this.index.push(m-stride,n-stride,m,n-stride,n,m);
      }
      first=false;
    }
  }
  link(a,b,r,colour,sides=6){
    this.sweep(a,b,[[0,r,colour],[1,r,colour]],sides);
  }
  sphere(center,axis,length,r,colour,wide=1,sides=9){
    const a=center.clone().addScaledVector(axis,-length),b=center.clone().addScaledVector(axis,length);
    this.sweep(a,b,[[0,0,colour],[.15,r*.71,colour],[.5,r,colour],[.85,r*.71,colour],[1,0,colour]],sides,wide);
  }
  copy(g){
    const off=this.start+this.pos.length/3;
    this.pos.push(...g.attributes.position.array);
    if(!this.shared){
      this.colours.push(...g.attributes._wcol.array);
      this.uv.push(...g.attributes.uv.array);
      for(const i of g.index.array)this.index.push(i+off);
    }
  }
}
function sleeve(parts,arm,side,up,horse){
  const {shoulder:a,elbow:b,hand:h}=arm;
  const outer=v(0,0,side?1:-1);
  // Padded linen, then a short stack of overlapping edged lames.
  parts.sweep(a,b,[[-.2,0,fold],[-.1,.026,linen],[.22,.027,linen],[.55,.027,fold],
    [.62,.029,linen],[.7,.027,linen],[.81,.025,fold],[.85,.027,linen],[.98,.024,linen],[1.08,.016,fold],[1.15,0,fold]]);
  const r=horse?.036:.041;
  parts.sweep(a,b,[[-.32,0,iron],[-.26,.022,iron],[-.16,r*.92,mail],[-.03,r,mail],[0,r,brass],
    [.04,r,edge],[.07,r*.93,iron],[.16,r,mail],[.19,r,brass],[.22,r,edge],[.25,r*.9,iron],
    [.33,r*.97,mail],[.37,r*.97,brass],[.407,r*.97,edge],[.43,r*.87,iron],[.5,r*.88,mail],[.54,r*.91,brass],[.56,r*.85,iron]],12);
  parts.sphere(a.clone().lerp(b,.1).addScaledVector(outer,r*.89),outer,.006,.011,brass);
  parts.sphere(b,axisY,.023,.023,linen);
  parts.sweep(b,h,[[0,.022,linen],[.13,.026,linen],[.19,.023,fold],[.21,.026,brass],
    [.25,.027,brass],[.27,.026,strap],[.39,.025,hide],[.53,.022,hide],[.6,.02,strap],
    [.65,.021,hide],[.75,.019,hide],[.78,.019,edge],[.815,.019,brass],[.84,.016,glove],[1,.013,glove]]);
  parts.sphere(h,up,.023,.021,glove,1.07);
  for(let i=-1;i<3;i++){
    parts.sphere(h.clone().addScaledVector(up,(i-1)*.008).addScaledVector(outer,.008),up,.005,.014,hide,1.14,6);
  }
  parts.sphere(h.clone().addScaledVector(up,.01).addScaledVector(outer,-.014),up,.013,.008,glove);
}

function equip(parts,weapon,horse,{grip,up,draw,nock}){
  const blade=weapon.clone(),side=v(0,0,-1);
  const scale=horse?.725:.61;
  if(horse){
    // Retain the recurve and the bound tips, replacing the baked straight
    // string with two live segments which meet at the archer's right hand.
    const p=blade.attributes.position,ix=blade.index.array,kept=[];
    const string=i=>p.getZ(i)<-.051 && Math.abs(p.getY(i))<.26;
    for(let i=0;i<ix.length;i+=3)if(!string(ix[i])&&!string(ix[i+1])&&!string(ix[i+2]))kept.push(ix[i],ix[i+1],ix[i+2]);
    blade.setIndex(kept);
    const forward=side.clone().cross(up).normalize();
    for(const sign of [-1,1]){
      const tip=grip.clone().addScaledVector(up,.307*sign*scale).addScaledVector(forward,-.057*scale);
      parts.copy(bowstring(nock,tip,side,scale));
    }
    const aim=grip.clone().sub(nock).normalize();
    const arrow=toolMesh('arrow');
    if(arrow){
      const size=draw?.55:.00008;
      parts.copy(place(arrow.scale(size,size,size),nock,aim,side));
    }else{
      const length=draw?.31:.00005,r=draw?.0029:.000001;
      const point=nock.clone().addScaledVector(aim,length);
      parts.sweep(nock,point,[[0,r,hide],[.04,r*1.6,0x781c18],[.16,r*1.6,0xffdd97],
        [.17,r,0x8c4f23],[.94,r,0x9a622e],[.94,r*2.7,iron],[1,0,0xb7b9b7]],6);
    }
  }
  parts.copy(place(blade.scale(scale,scale,scale),grip,up,side));
}

function tailor(parts,kind,goal,delta) {
  const horse=kind===HORSE;
  // Close the underarms at the new shoulder seam. Backplate and belt
  // sit just beneath the surviving embroidered chest and saddle cloth.
  const a=(horse?v(-.024,.64,0):v(-.086,.683,0)).add(delta),b=a.clone().addScaledVector(axisY,horse?.204:.214);
  const coat=0x15233c,bind=0x3f261c,mid=0x263953;
  a.x-=horse?.003:.004;
  b.x-=horse?.004:.003;
  parts.sweep(a,b,[[-.03,.026,coat],[.015,.067,coat],[.053,.066,mid],[.114,.062,coat],[.2,.063,coat],
    [.217,.07,bind],[.226,.07,brass],[.234,.07,hide],[.268,.069,bind],[.324,.069,hide],
    [.339,.07,brass],[.345,.07,bind],[.36,.066,coat],[.434,.069,mid],[.45,.069,coat],
    [.72,.076,coat],[.745,.075,mid],[.78,.074,coat],[.815,.075,brass],[.825,.074,bind],
    [.835,.076,mail],[.864,.076,iron],[.899,.072,mail],[.94,.062,iron],[.971,.054,mail],
    [1,.05,iron],[1.023,.047,mail],[1.035,.035,iron],[1.043,0,iron]],18,.904);
  const x=v(1,0,0),plate=lerp(a,b,.592).addScaledVector(x,.064);
  parts.sweep(plate,plate.clone().addScaledVector(x,.013),
    [[-.3,.041,bind],[0,.042,brass],[.23,.04,edge],[.28,.037,bronze],[.36,.034,mid],
      [.7,.03,coat],[1,.022,mid],[1.13,.009,brass],[1.3,0,edge]],16);
  for(let i=0;i<8;i++){
    const u=v(0,Math.cos(i*TAU/8),Math.sin(i*TAU/8));
    const at=plate.clone().addScaledVector(x,.012).addScaledVector(u,.019);
    parts.sphere(at,u,.014,.0038,brass,.92,6);
  }
  parts.sphere(lerp(a,b,.286).addScaledVector(x,.061),x,.008,.015,brass);
  for(const s of [-1,1]){
    const f=lerp(a,b,.406).add(v(.047,0,s*.044));
    const t=lerp(a,b,.882).add(v(.044,0,s*.056));
    parts.link(f,t,.006,bind);parts.link(f.clone().addScaledVector(x,.005),t.clone().addScaledVector(x,.005),.0025,brass);
    parts.sphere(t,x,.006,.012,brass);
  }
  const {arms,up}=goal;
  for(let i=0;i<2;i++){
    if(!arms[i])continue;
    const wrist=horse && i===1?v(.17,.95,.07).normalize():up;
    sleeve(parts,arms[i],i,wrist,horse);
  }
  if(horse){
    // A looped rein over the pommel leaves the bow hand free.
    const pommel=v(.084,.654,0).add(delta);
    const base=pommel.clone().add(v(0,-.045,0));
    parts.sweep(base,pommel,[[0,.025,hide],[.53,.014,strap],[.7,.014,brass],[.82,.017,hide],[1,.013,brass],[1.1,0,brass]],9);
    quiver(parts,delta);
    for(const side of [-1,1]){
      const knot=v(.12,.652,.048*side).add(delta);
      parts.link(knot,pommel,.006,hide);
      parts.link(knot,v(.148,.672,.055*side).add(delta),.005,strap);
    }
  }else{
    // Bridge the removed fist and the near side of the saddle.
    const handle=v(.032,.707,.012).add(delta),base=v(.028,.652,.01).add(delta);
    parts.sweep(base,handle,[[0,.024,hide],[.6,.019,strap],[.8,.019,brass],[1,.024,hide],[1.16,.014,brass],[1.2,0,brass]]);
    parts.link(handle,v(.035,.737,-.032).add(delta),.005,strap);
    parts.link(handle,v(.052,.7,.033).add(delta),.006,hide);
  }
}
function quiver(parts,delta){
  const a=v(-.111,.644,-.042).add(delta),b=v(-.113,.842,.037).add(delta);
  parts.sweep(a,b,[[0,.018,hide],[.04,.022,brass],[.11,.023,strap],[.135,.024,brass],
    [.175,.022,hide],[.3,.024,hide],[.36,.025,strap],[.58,.027,hide],
    [.63,.028,brass],[.65,.029,hide],[.71,.029,strap],[.89,.031,hide],
    [.92,.032,brass],[.946,.032,strap],[.99,.033,hide],[1,.033,brass],[1.01,0,iron]],10);
  for(let i=0;i<6;i++){
    const d=v(.017*Math.cos(i*TAU/6),0,.017*Math.sin(i*TAU/6));
    const tip=lerp(a,b,1.34+.055*Math.sin(i*11)).addScaledVector(d,1.5);
    parts.sweep(b.clone().add(d),tip,[[0,.0027,hide],[.55,.0027,brass],[.59,.0058,i%2?edge:0x903932],
      [.9,.0065,i%2?linen:0xce6557],[.94,.003,hide],[1,.003,hide]],4);
  }
}

export function rigRider(kind,frames) {
  const horse=kind===HORSE;
  const idle=frames.idle,base=idle.attributes.position,n=base.count;
  const kept=cutSleeves(kind,idle);
  const weapon=weaponMesh(horse?'bow':'gilded');
  // Track the forward edge of the collar through the horse's gait.
  let idx=0,best=Infinity;
  const collar=horse?v(0,.81,.035):v(-.05,.853,.03);
  for(let i=0;i<n;i++){
    const d=v().fromBufferAttribute(base,i).distanceToSquared(collar);
    if(d<best){best=d;idx=i;}
  }
  const ref=v().fromBufferAttribute(base,idx);
  if(horse)frames.nocked=frames.attack2;
  let shared;
  for(const [key,body] of Object.entries(frames)){
    const p=body.attributes.position,offset=v().fromBufferAttribute(p,idx).sub(ref);
    const goal=controls(kind,key,offset);
    const parts=new Parts(n,shared);
    tailor(parts,kind,goal,offset);
    equip(parts,weapon,horse,goal);
    const count=n+parts.pos.length/3,positions=new Float32Array(count*3);
    positions.set(p.array);positions.set(parts.pos,n*3);
    if(!shared){
      const uv=new Float32Array(count*2),wc=new Float32Array(count*4);
      uv.set(body.attributes.uv.array);uv.set(parts.uv,n*2);
      wc.set(parts.colours,n*4);
      shared={uv:new BufferAttribute(uv,2),wc:new BufferAttribute(wc,4),
        index:new BufferAttribute(Uint32Array.from(kept.concat(parts.index)),1)};
    }
    const g=new BufferGeometry();
    g.setAttribute('position',new BufferAttribute(positions,3));
    g.setAttribute('uv',shared.uv);g.setAttribute('_wcol',shared.wc);
    g.setIndex(shared.index);
    g.computeVertexNormals();g.computeBoundingSphere();
    frames[key]=g;
  }
}
