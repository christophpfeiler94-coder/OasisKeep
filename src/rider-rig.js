// The riders' own arms, laid to the weapon they hold. Each arm hangs on three bones of tools/mounts/rig.py (upper arm, forearm,
// fist); here they are turned to a grip in every animation key, and the bow or the sabre is put into the fist.
// +X is forward and +Z is the rider's right.
import { Vector3, Matrix4, Quaternion, BufferAttribute, BufferGeometry, Color } from 'three';
import { toolMesh } from './forge.js';
import { weaponMesh,place,bowstring } from './unit-weapons.js';

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const axisY=v(0,1,0),axisZ=v(0,0,1);
const TAU=2*Math.PI;
const HORSE='horsearcher';
// Shoulder, elbow, wrist and the middle of the fist, [left, right], as the standing figure has them. Every frame brings its own.
const REST={
  horsearcher:[
    [[-.026,.801,-.08],[-.016,.704,-.1],[.063,.68,-.101],[.092,.677,-.095]],
    [[-.026,.801,.082],[-.012,.701,.094],[.067,.659,.069],[.094,.649,.062]]
  ],
  camelknight:[null,[[-.116,.901,.093],[-.108,.789,.117],[-.024,.763,.086],[.004,.758,.071]]]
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

// Where the fists go in a strike, from the shoulder: [left, right]. Attack 2 ends with the arrow drawn, 3 is the release.
// Nothing for the keys in which the hands rest on the reins.
const archery=[
  null,
  [[.189,-.031,-.037],[.108,-.039,-.152]],
  [[.225,.028,-.007],[.05,.02,-.148]],
  [[.225,.028,-.007],[.05,.02,-.148]],
  [[.209,.022,-.044],[-.02,.018,-.03]],
  [[.169,-.036,-.053],[.068,-.059,-.015]]
];
// The sabre strikes on 4 and then follows through: the fist, and how far the blade leans ahead.
const sabre=[
  [.118,-.127,-.005,-.07],[.094,-.003,.072,-.93],
  [.043,.145,.1,-1.02],[.162,.115,.107,.22],
  [.203,-.054,.082,1.63],[.127,-.152,.071,2.18]
];
export function controls(kind,key,joints){
  const horse=kind===HORSE;
  const i=key==='nocked'?2:/^attack[0-5]$/.test(key)?Number(key.slice(6)):-1;
  const rest=joints||REST[kind].map(j=>j&&j.map(p=>v(...p)));
  const draw=horse && (i===1 || i===2);
  const sword=sabre[Math.max(0,i)];
  const arms=rest.map((j,side)=>{
    if(!j)return null;
    const [shoulder,elbow,,hand]=j,at=horse?archery[i]?.[side]:i>0?sword:null;
    if(!at)return {shoulder,elbow,hand};
    const raised=horse && (!side||draw||i===3||i===4) && i<=4;
    const pole=side?v(-1,raised?-.42:-.58,raised?1:.6):v(-.64,-.91,-.57);
    return solveArm(shoulder,v(at[0],at[1],at[2]).add(shoulder),pole,shoulder.distanceTo(elbow),elbow.distanceTo(hand));
  });
  const grip=horse?arms[0].hand:arms[1].hand;
  const up=horse?v(.04,1,i>0?.38:.14).normalize():v(Math.sin(sword[3]),Math.cos(sword[3]),.12).normalize();
  const nock=horse?(draw?arms[1].hand:grip.clone().addScaledVector(v(1,0,0),-.039)):null;
  return {arms,grip,up,draw,nock};
}

// How a limb turns: along itself, and with the plane in which the arm bends.
function turnOf(d0,n0,d1,n1){
  const basis=(d,n)=>{const x=d.clone().normalize(),z=n.clone().addScaledVector(x,-n.dot(x)).normalize();return new Matrix4().makeBasis(x,z.clone().cross(x),z);};
  return new Quaternion().setFromRotationMatrix(basis(d1,n1).multiply(basis(d0,n0).transpose()));
}
const WRIST=1.05; // as far as a hand bends
export function bendArm(positions,weight,rest,arm,up){
  const [s,e,,g]=rest,{elbow,hand}=arm;
  if(hand.distanceToSquared(g)<1e-10)return;
  const n0=e.clone().sub(s).cross(g.clone().sub(e)),n1=elbow.clone().sub(s).cross(hand.clone().sub(elbow));
  const upper=turnOf(e.clone().sub(s),n0,elbow.clone().sub(s),n1),fore=turnOf(g.clone().sub(e),n0,hand.clone().sub(elbow),n1);
  // What the fist holds at rest stands upright in it.
  const along=g.clone().sub(e).normalize(),held=axisY.clone().addScaledVector(along,-along.y).normalize().applyQuaternion(fore);
  const fist=new Quaternion().setFromUnitVectors(held,up),angle=2*Math.acos(Math.min(1,Math.abs(fist.w)));
  if(angle>WRIST)fist.slerp(new Quaternion(),1-WRIST/angle);
  fist.multiply(fore);
  const parts=[[upper,s,s],[fore,g,hand],[fist,g,hand]],p=v(),q=v(),out=v();
  for(let i=0;i<weight.length/3;i++){
    const a=weight[i*3],b=weight[i*3+1],c=weight[i*3+2],rest=1-a-b-c;
    if(rest>.9999)continue;
    p.fromArray(positions,i*3);out.copy(p).multiplyScalar(rest);
    [a,b,c].forEach((w,k)=>{if(w)out.addScaledVector(q.copy(p).sub(parts[k][1]).applyQuaternion(parts[k][0]).add(parts[k][2]),w);});
    out.toArray(positions,i*3);
  }
}
// Smooth shading over the seams of the artwork, where one place has several corners. What is added later keeps its edges.
export function fairNormals(g){
  const p=g.attributes.position,first=new Map(),at=new Uint32Array(p.count);
  for(let i=0;i<p.count;i++){
    const key=p.getX(i)+','+p.getY(i)+','+p.getZ(i);let j=first.get(key);
    if(j===undefined)first.set(key,j=i);at[i]=j;
  }
  return geometry=>{
    geometry.computeVertexNormals(); // the length is gone here, so add up the faces again where corners meet
    const q=geometry.attributes.position.array,ix=geometry.index.array,nor=geometry.attributes.normal,sum=new Float32Array(at.length*3);
    for(let t=0;t<ix.length;t+=3){
      const a=ix[t]*3,b=ix[t+1]*3,c=ix[t+2]*3;if(a>=sum.length||b>=sum.length||c>=sum.length)continue;
      const ux=q[b]-q[a],uy=q[b+1]-q[a+1],uz=q[b+2]-q[a+2],wx=q[c]-q[a],wy=q[c+1]-q[a+1],wz=q[c+2]-q[a+2];
      const x=uy*wz-uz*wy,y=uz*wx-ux*wz,z=ux*wy-uy*wx;
      for(const i of [ix[t],ix[t+1],ix[t+2]]){const k=at[i]*3;sum[k]+=x;sum[k+1]+=y;sum[k+2]+=z;}
    }
    for(let i=0;i<at.length;i++){const k=at[i]*3,l=Math.hypot(sum[k],sum[k+1],sum[k+2]);if(l>0)nor.setXYZ(i,sum[k]/l,sum[k+1]/l,sum[k+2]/l);}
  };
}

const hide=0x56341f,iron=0x3e3736;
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
      const surface=colour===iron?3:colour===hide?5:2;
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


// arms: for each arm its side (0 left, 1 right) and the weight of every corner on the three bones. The joints of a frame are in
// its userData. Without arms (a figure of its own make) only the weapon is added.
export function rigRider(kind,frames,arms=[],faired=null){
  const horse=kind===HORSE,n=frames.idle.attributes.position.count;
  const weapon=weaponMesh(horse?'bow':'gilded');
  if(horse)frames.nocked=frames.attack2;
  let shared;
  for(const [key,body] of Object.entries(frames)){
    const joints=[null,null];
    arms.forEach((a,i)=>{joints[a.side]=body.userData.joints[i];});
    const goal=controls(kind,key,arms.length?joints:undefined);
    const parts=new Parts(n,shared);
    equip(parts,weapon,horse,goal);
    const count=n+parts.pos.length/3,positions=new Float32Array(count*3);
    positions.set(body.attributes.position.array);positions.set(parts.pos,n*3);
    for(const a of arms){
      const wrist=horse&&a.side?v(.17,.95,.07).normalize():goal.up;
      bendArm(positions,a.weight,joints[a.side],goal.arms[a.side],wrist);
    }
    if(!shared){
      const uv=new Float32Array(count*2),wc=new Float32Array(count*4);
      uv.set(body.attributes.uv.array);uv.set(parts.uv,n*2);
      wc.set(parts.colours,n*4);
      shared={uv:new BufferAttribute(uv,2),wc:new BufferAttribute(wc,4),
        index:new BufferAttribute(Uint32Array.from([...body.index.array,...parts.index]),1)};
    }
    const g=new BufferGeometry();
    g.setAttribute('position',new BufferAttribute(positions,3));
    g.setAttribute('uv',shared.uv);g.setAttribute('_wcol',shared.wc);
    g.setIndex(shared.index);
    if(faired)faired(g);else g.computeVertexNormals();
    g.computeBoundingSphere();
    frames[key]=g;
  }
}
