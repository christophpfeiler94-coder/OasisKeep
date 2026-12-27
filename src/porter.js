// A peasant behind his goods wagon, and with his hands on a saw, a rope or a winch (LABOUR in workmates.js). His model is a
// set of finished frames without a skeleton, so such a pose is made from an ordinary one: the legs stay as they are, the back
// leans in, and each arm is bent to what it holds by its tracked elbow and wrist (assets/models/hands.js). Which vertices
// belong to an arm shows in the motion itself: they are the ones whose distance to the elbow and wrist never changes.
import * as T from 'three';

// where his palms close on the bar, in his own height: ahead of his middle, above the ground, out to each side
export const wagonGrip={forward:.31,height:.55,span:.115};
const LEAN=.17,WALK=8,HAND=.105,SHARE=8,STEP=.05; // STEP: how far his hips come forward at the most; HAND: from the wrist to past the longest fingertip
const FIST='rope0',TURN=1.75,BEND=.66;      // the pose whose closed hands are borrowed; the furthest a forearm turns, and a wrist bends, to lay them on a bar
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};

// Returns pose(base,{lean,R,L,bow,bar}): the frame called base with each palm at [out to his side, up, ahead], all in his own height.
// With a bar (or one for each hand, {R,L}) his fists close round it: the way it runs [in to his middle, up, ahead], thumb to that end.
// He leans lean radians from the hips, and up to bow where his arms are too short for it. null when his tracks are missing.
export function armBender(raw,hands){
  const keys=Object.keys(hands).filter(k=>raw[k]&&raw[k].attributes.position.count===raw.idle.attributes.position.count);
  if(!hands.idle||!keys.includes('walk'+(WALK-1)))return null;
  const rest=raw.idle.attributes.position,n=rest.count,box=new T.Box3().setFromBufferAttribute(rest);
  const H=box.max.y-box.min.y,floor=box.min.y;
  const point=(a,i)=>new T.Vector3(a[i]*H,a[i+1]*H+floor,a[i+2]*H);
  const joint=(k,side)=>{const a=hands[k][side];return {wrist:point(a,0),knuckle:point(a,3),elbow:point(a,6),shoulder:point(a,18)};};
  // The cloth of a sleeve slides over the arm, so its corners are hard to tell apart one by one. What they are is shared out
  // among neighbours, and the sleeve bends as one piece. Corners at the same place count as one.
  const spot=new Map(),weld=Array.from({length:n},(_,i)=>{const k=[rest.getX(i),rest.getY(i),rest.getZ(i)].map(v=>Math.round(v/H*2e4)).join();if(!spot.has(k))spot.set(k,i);return spot.get(k);});
  const beside=weld.map(()=>null),index=raw.idle.index;
  if(index)for(let t=0;t<index.count;t+=3)for(let a=0;a<3;a++)for(let b=0;b<3;b++){
    const i=weld[index.getX(t+a)],j=weld[index.getX(t+b)];if(i!==j)(beside[i]||=new Set()).add(j);
  }
  const even=(w,fixed)=>{
    let at=w.map((_,i)=>w[weld[i]]);
    for(let pass=0;pass<SHARE;pass++){
      const to=at.slice();
      for(let i=0;i<n;i++)if(weld[i]===i&&beside[i]&&!fixed[i]){let sum=0;for(const j of beside[i])sum+=at[j];to[i]=(at[i]+sum/beside[i].size)/2;}
      at=to;
    }
    for(let i=0;i<n;i++)w[i]=at[weld[i]];
  };
  const arms=['R','L'].map(side=>{
    // how much a vertex strays from the forearm, and from the elbow, over all he does
    const above=joint('idle',side),long=above.shoulder.distanceTo(above.elbow)/H;
    const sample=keys.filter((_,i)=>i%4===0||i<9),fore=new Float32Array(n),hand=new Uint8Array(n),upper=new Float32Array(n),v=new T.Vector3();
    const track=sample.map(k=>[raw[k].attributes.position,joint(k,side)]);
    for(let i=0;i<n;i++){
      let a=0,a2=0,b=0,b2=0,far=0;
      for(const [p,j] of track){
        v.fromBufferAttribute(p,i);const e=v.distanceTo(j.elbow)/H,w=v.distanceTo(j.wrist)/H;a+=e;a2+=e*e;b+=w;b2+=w*w;far=Math.max(far,w);
      }
      const m=track.length,se=Math.sqrt(Math.max(0,a2/m-(a/m)**2)),sw=Math.sqrt(Math.max(0,b2/m-(b/m)**2));
      // The fingers open and close from job to job, so their distance to the elbow does change. They never leave the wrist.
      if(far<HAND){fore[i]=hand[i]=1;continue;}
      const near=1-smooth(long,1.5*long,Math.min(a,b)/m),arm=(1-smooth(.008,.03,se))*near;
      fore[i]=arm*(1-smooth(.01,.035,sw));upper[i]=arm-fore[i];
    }
    even(fore,hand);even(upper,hand);
    return {side,fore,hand,upper};
  });
  // his hand's own frame: across the palm (to the thumb of the right hand, away from it on the left), to the fingers, out of the palm
  const grasp=(k,side)=>{const a=hands[k][side],axis=i=>new T.Vector3(a[i],a[i+1],a[i+2]);return new T.Matrix4().makeBasis(axis(9),axis(12),axis(15)).setPosition(point(a,0));};
  const fists=keys.includes(FIST)&&arms.map(({side})=>grasp(FIST,side).invert());
  // how far along an open hand a corner lies, from the wrist: a curled fingertip still belongs to the finger
  const past=arms.map(({side})=>{const into=grasp('idle',side).invert(),p=new T.Vector3();return Float32Array.from({length:n},(_,i)=>p.fromBufferAttribute(rest,i).applyMatrix4(into).y/H);});
  const v=new T.Vector3(),q=new T.Vector3(),x=new T.Vector3(1,0,0),hip=new T.Vector3(0,floor+.5*H,0);
  return (base,{lean:least=0,bow=least,bar=null,...palms})=>{
    const from=raw[base],pos=from.attributes.position.clone(),nor=from.attributes.normal?.clone();
    if(bar&&fists)arms.forEach((arm,k)=>{ // the hands of the other pose, set on these wrists
      const own=grasp(base,arm.side),swap=own.clone().multiply(fists[k]),spin=new T.Quaternion().setFromRotationMatrix(swap),shut=raw[FIST].attributes;
      for(let i=0;i<n;i++){
        if(!arm.hand[i])continue;
        const w=smooth(-.012,.012,past[k][i]);if(!w)continue;
        v.fromBufferAttribute(pos,i).lerp(q.fromBufferAttribute(shut.position,i).applyMatrix4(swap),w);pos.setXYZ(i,v.x,v.y,v.z);
        if(nor){v.fromBufferAttribute(nor,i).lerp(q.fromBufferAttribute(shut.normal,i).applyQuaternion(spin),w).normalize();nor.setXYZ(i,v.x,v.y,v.z);}
      }
    });
    // the back leans in from the hips up; where he has to reach, the hips go after the work as well, over feet that stay
    let back=least;const lean=p=>{
      const y=p.y,w=back*smooth(floor+.44*H,floor+.64*H,y);p.sub(hip).applyAxisAngle(x,w).add(hip);
      if(back>least)p.z+=STEP*H*(back-least)/(bow-least)*smooth(floor+.06*H,floor+.44*H,y);
      return w;
    };
    const reach=arms.map(arm=>{
      const j=joint(base,arm.side),S=j.shoulder,s=arm.side==='R'?-1:1,[side,up,ahead]=palms[arm.side];
      const palm=j.wrist.clone().lerp(j.knuckle,.8).distanceTo(j.wrist),goal=new T.Vector3(s*side*H,floor+up*H,ahead*H);
      return {side:arm.side,palm,j,S,s,goal,l1:S.distanceTo(j.elbow),l2:j.elbow.distanceTo(j.wrist)+palm};
    });
    const short=()=>reach.some(({S,goal,l1,l2})=>{lean(v.copy(S));return v.distanceTo(goal)>.985*(l1+l2);});
    while(back<bow&&short())back=Math.min(bow,back+.02);
    const solve=reach.map(({side,palm,j,S,s,goal,l1,l2})=>{
      for(const p of [S,j.elbow,j.knuckle])lean(p);const bent=lean(j.wrist),length=l2-palm,way=fists&&bar&&(bar[side]||bar);
      const turn=(a,b,p,r)=>new T.Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(),r.clone().sub(p).normalize());
      const aim=goal.clone(),bend=new T.Quaternion();let E,G,Qf,axis,twist=0;
      for(let pass=0;pass<(way?4:1);pass++){   // a bent wrist takes the palm off its place: reach again by as much
        const to=aim.clone().sub(S);
        const d=Math.min(l1+l2-1e-4,to.length()),u=to.normalize(),c=(l1*l1+d*d-l2*l2)/(2*l1*d);
        const pole=new T.Vector3(s*.55,-1,-.35);pole.addScaledVector(u,-pole.dot(u)).normalize();
        E=S.clone().addScaledVector(u,l1*c).addScaledVector(pole,l1*Math.sqrt(Math.max(0,1-c*c)));
        G=S.clone().addScaledVector(u,d);
        Qf=turn(j.elbow,j.wrist,E,G);axis=G.clone().sub(E).normalize();
        if(!way)break;
        // the forearm turns, from nothing at the elbow to all of it at the wrist; along the bar itself a turn is no help
        const a=hands[base][side],thumb=new T.Vector3(a[9],a[10],a[11]).multiplyScalar(-s).applyAxisAngle(x,bent).applyQuaternion(Qf);
        const haft=new T.Vector3(-s*way[0],way[1],way[2]).normalize(),flat=w=>w.clone().addScaledVector(axis,-w.dot(axis)).normalize(),from=flat(thumb),onto=flat(haft);
        const across=Math.sqrt(Math.max(0,1-haft.dot(axis)**2));
        twist=Math.max(-TURN,Math.min(TURN,Math.atan2(axis.dot(new T.Vector3().crossVectors(from,onto)),from.dot(onto))))*smooth(.1,.5,across);
        // the wrist gives the rest, as far as it can
        thumb.applyAxisAngle(axis,twist);const rest=thumb.angleTo(haft);
        bend.setFromUnitVectors(thumb,haft);if(rest>BEND)bend.slerp(new T.Quaternion(),1-BEND/rest);
        G=E.clone().addScaledVector(axis,length).add(axis.clone().multiplyScalar(palm).applyQuaternion(bend));
        aim.add(goal).sub(G);
      }
      return {S,elbow:j.elbow,E,G,Qu:turn(S,j.elbow,S,E),Qf,axis,twist,bend,length};
    });
    const give=new T.Quaternion(),still=new T.Quaternion(),nv=new T.Vector3(),nq=new T.Vector3(),sum=new T.Vector3(),ns=new T.Vector3();
    for(let i=0;i<n;i++){
      v.fromBufferAttribute(pos,i);const w=lean(v);
      if(nor)nv.fromBufferAttribute(nor,i).applyAxisAngle(x,w);
      let left=1;sum.set(0,0,0);ns.set(0,0,0);
      arms.forEach((arm,k)=>{
        const s=solve[k],a=arm.upper[i],b=arm.fore[i];if(a+b<.004)return;left-=a+b;
        sum.addScaledVector(q.copy(v).sub(s.S).applyQuaternion(s.Qu).add(s.S),a);
        q.copy(v).sub(s.elbow).applyQuaternion(s.Qf);
        const out=q.dot(s.axis),roll=s.twist*Math.min(1,Math.max(0,out/s.length));
        give.copy(still).slerp(s.bend,smooth(-.03,.015,past[k][i]));
        sum.addScaledVector(q.applyAxisAngle(s.axis,roll).addScaledVector(s.axis,-s.length).applyQuaternion(give).addScaledVector(s.axis,s.length).add(s.E),b);
        ns.addScaledVector(nq.copy(nv).applyQuaternion(s.Qu),a).addScaledVector(nq.copy(nv).applyQuaternion(s.Qf).applyAxisAngle(s.axis,roll).applyQuaternion(give),b);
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
  if(bend)for(let f=0;f<WALK;f++)out['push'+f]=bend('walk'+f,{lean:LEAN,bow:.5,bar:[1,0,0],R:palm,L:palm});
  return out;
}
// The frames of every kind of work in the list (LABOUR in workmates.js): { set: { base, keys: [{ lean, R, L }, …] } }.
export function labourPoses(bend,list){
  const out={};
  if(bend)for(const set in list)list[set].keys.forEach((key,i)=>{out[set+i]=bend(list[set].base,key);});
  return out;
}
