// A peasant behind his goods wagon. His model is a set of finished frames without a skeleton, so the pushing walk is made
// from the ordinary one: the legs keep their stride, the back leans in, and each arm is bent to the push bar by its tracked
// elbow and wrist (assets/models/hands.js). Which vertices belong to an arm shows in the motion itself: they are the ones
// whose distance to the elbow and wrist never changes.
import * as T from 'three';

// where his palms close on the bar, in his own height: ahead of his middle, above the ground, out to each side
export const wagonGrip={forward:.31,height:.55,span:.115};
const LEAN=.17,WALK=8;
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};

export function pushPoses(raw,hands,grip=wagonGrip){
  const keys=Object.keys(hands).filter(k=>raw[k]&&raw[k].attributes.position.count===raw.idle.attributes.position.count);
  if(!hands.idle||!keys.includes('walk'+(WALK-1)))return {};
  const rest=raw.idle.attributes.position,n=rest.count,box=new T.Box3().setFromBufferAttribute(rest);
  const H=box.max.y-box.min.y,floor=box.min.y;
  const point=(a,i)=>new T.Vector3(a[i]*H,a[i+1]*H+floor,a[i+2]*H);
  const joint=(k,side)=>{const a=hands[k][side];return {wrist:point(a,0),knuckle:point(a,3),elbow:point(a,6)};};
  const arms=['R','L'].map(side=>{
    // how much a vertex strays from the forearm, and from the elbow, over all he does
    const sample=keys.filter((_,i)=>i%4===0||i<9),fore=new Float32Array(n),upper=new Float32Array(n),v=new T.Vector3();
    const track=sample.map(k=>[raw[k].attributes.position,joint(k,side)]);
    let shoulder=[],reach=0;
    for(let i=0;i<n;i++){
      let a=0,a2=0,b=0,b2=0;
      for(const [p,j] of track){
        v.fromBufferAttribute(p,i);const e=v.distanceTo(j.elbow)/H,w=v.distanceTo(j.wrist)/H;a+=e;a2+=e*e;b+=w;b2+=w*w;
      }
      const m=track.length,se=Math.sqrt(Math.max(0,a2/m-(a/m)**2)),sw=Math.sqrt(Math.max(0,b2/m-(b/m)**2));
      const near=1-smooth(.2,.27,Math.min(a,b)/m),arm=(1-smooth(.008,.03,se))*near;
      fore[i]=arm*(1-smooth(.01,.035,sw));upper[i]=arm-fore[i];
      if(upper[i]>.6){shoulder.push([a/m,i]);reach=Math.max(reach,a/m);}
    }
    shoulder=shoulder.filter(([d])=>d>.8*reach).map(([,i])=>i);
    return {side,fore,upper,shoulder};
  });
  const out={},v=new T.Vector3(),q=new T.Vector3(),x=new T.Vector3(1,0,0),hip=new T.Vector3(0,floor+.5*H,0);
  for(let f=0;f<WALK;f++){
    const from=raw['walk'+f],pos=from.attributes.position.clone(),nor=from.attributes.normal?.clone();
    // the back leans into the push from the hips up
    const lean=p=>{const w=LEAN*smooth(floor+.44*H,floor+.64*H,p.y);p.sub(hip).applyAxisAngle(x,w).add(hip);return w;};
    const solve=arms.map(arm=>{
      const j=joint('walk'+f,arm.side),S=new T.Vector3(),s=arm.side==='R'?-1:1;
      for(const i of arm.shoulder)S.add(v.fromBufferAttribute(from.attributes.position,i));
      S.divideScalar(Math.max(1,arm.shoulder.length));
      const wide=S.clone();lean(wide);
      for(const p of [S,j.elbow,j.wrist,j.knuckle])lean(p);
      const palm=j.wrist.clone().lerp(j.knuckle,.8).distanceTo(j.wrist);
      const goal=new T.Vector3(s*grip.span*H,floor+grip.height*H,grip.forward*H);
      const l1=S.distanceTo(j.elbow),l2=j.elbow.distanceTo(j.wrist)+palm,to=goal.clone().sub(S);
      const d=Math.min(l1+l2-1e-4,to.length()),u=to.normalize(),c=(l1*l1+d*d-l2*l2)/(2*l1*d);
      const pole=new T.Vector3(s*.55,-1,-.35);pole.addScaledVector(u,-pole.dot(u)).normalize();
      const E=S.clone().addScaledVector(u,l1*c).addScaledVector(pole,l1*Math.sqrt(Math.max(0,1-c*c)));
      const G=S.clone().addScaledVector(u,d);
      const turn=(a,b,p,r)=>new T.Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(),r.clone().sub(p).normalize());
      return {S,elbow:j.elbow,E,G,Qu:turn(S,j.elbow,S,E),Qf:turn(j.elbow,j.wrist,E,G)};
    });
    const nv=new T.Vector3(),nq=new T.Vector3(),sum=new T.Vector3(),ns=new T.Vector3();
    for(let i=0;i<n;i++){
      v.fromBufferAttribute(pos,i);const w=lean(v);
      if(nor)nv.fromBufferAttribute(nor,i).applyAxisAngle(x,w);
      let left=1;sum.set(0,0,0);ns.set(0,0,0);
      arms.forEach((arm,k)=>{
        const s=solve[k],a=arm.upper[i],b=arm.fore[i];if(a+b<.004)return;left-=a+b;
        sum.addScaledVector(q.copy(v).sub(s.S).applyQuaternion(s.Qu).add(s.S),a);
        sum.addScaledVector(q.copy(v).sub(s.elbow).applyQuaternion(s.Qf).add(s.E),b);
        ns.addScaledVector(nq.copy(nv).applyQuaternion(s.Qu),a).addScaledVector(nq.copy(nv).applyQuaternion(s.Qf),b);
      });
      sum.addScaledVector(v,left);pos.setXYZ(i,sum.x,sum.y,sum.z);
      if(nor){ns.addScaledVector(nv,left).normalize();nor.setXYZ(i,ns.x,ns.y,ns.z);}
    }
    const g=new T.BufferGeometry();
    for(const name in from.attributes)g.setAttribute(name,from.attributes[name]);
    g.setAttribute('position',pos);if(nor)g.setAttribute('normal',nor);g.setIndex(from.index);
    g.userData.hands=solve.map(s=>[(s.G.z)/H,(s.G.y-floor)/H,s.G.x/H]);
    out['push'+f]=g;
  }
  return out;
}
