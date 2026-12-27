// A peasant behind his goods wagon, and with his hands on a saw, a rope or a winch (LABOUR in workmates.js). His model is a
// set of finished frames without a skeleton, so such a pose is made from an ordinary one: the legs stay as they are, the back
// leans in, and each arm is bent to what it holds by its tracked elbow and wrist (assets/models/hands.js). Which vertices
// belong to an arm shows in the motion itself: they are the ones whose distance to the elbow and wrist never changes.
import * as T from 'three';

// where his palms close on the bar, in his own height: ahead of his middle, above the ground, out to each side
export const wagonGrip={forward:.31,height:.55,span:.115};
const LEAN=.17,WALK=8;
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};

// Returns pose(base,{lean,R,L,bow}): the frame called base with each palm at [out to his side, up, ahead], all in his own height.
// He leans lean radians from the hips, and up to bow where his arms are too short for it. null when his tracks are missing.
export function armBender(raw,hands){
  const keys=Object.keys(hands).filter(k=>raw[k]&&raw[k].attributes.position.count===raw.idle.attributes.position.count);
  if(!hands.idle||!keys.includes('walk'+(WALK-1)))return null;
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
  const v=new T.Vector3(),q=new T.Vector3(),x=new T.Vector3(1,0,0),hip=new T.Vector3(0,floor+.5*H,0);
  return (base,{lean:least=0,bow=least,...palms})=>{
    const from=raw[base],pos=from.attributes.position.clone(),nor=from.attributes.normal?.clone();
    // the back leans in from the hips up
    let back=least;const lean=p=>{const w=back*smooth(floor+.44*H,floor+.64*H,p.y);p.sub(hip).applyAxisAngle(x,w).add(hip);return w;};
    const reach=arms.map(arm=>{
      const j=joint(base,arm.side),S=new T.Vector3(),s=arm.side==='R'?-1:1,[side,up,ahead]=palms[arm.side];
      for(const i of arm.shoulder)S.add(v.fromBufferAttribute(from.attributes.position,i));
      S.divideScalar(Math.max(1,arm.shoulder.length));
      const palm=j.wrist.clone().lerp(j.knuckle,.8).distanceTo(j.wrist),goal=new T.Vector3(s*side*H,floor+up*H,ahead*H);
      return {j,S,s,goal,l1:S.distanceTo(j.elbow),l2:j.elbow.distanceTo(j.wrist)+palm};
    });
    const short=()=>reach.some(({S,goal,l1,l2})=>{lean(v.copy(S));return v.distanceTo(goal)>.985*(l1+l2);});
    while(back<bow&&short())back=Math.min(bow,back+.02);
    const solve=reach.map(({j,S,s,goal,l1,l2})=>{
      for(const p of [S,j.elbow,j.wrist,j.knuckle])lean(p);
      const to=goal.clone().sub(S);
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
    g.userData.lean=back;g.userData.hands=solve.map(s=>[(s.G.z)/H,(s.G.y-floor)/H,s.G.x/H]);
    return g;
  };
}
export function pushPoses(raw,hands,grip=wagonGrip,bend=armBender(raw,hands)){
  const out={},palm=[grip.span,grip.height,grip.forward];
  if(bend)for(let f=0;f<WALK;f++)out['push'+f]=bend('walk'+f,{lean:LEAN,R:palm,L:palm});
  return out;
}
// The frames of every kind of work in the list (LABOUR in workmates.js): { set: { base, keys: [{ lean, R, L }, …] } }.
export function labourPoses(bend,list){
  const out={};
  if(bend)for(const set in list)list[set].keys.forEach((key,i)=>{out[set+i]=bend(list[set].base,key);});
  return out;
}
