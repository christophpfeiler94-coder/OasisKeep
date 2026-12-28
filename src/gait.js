// Feet that hold the ground. The captured walks cover about 0.7 tiles in two steps while the game marches its men at up to
// 2.4 tiles a second, so played at a bearable cadence they skated. Once per unit, while the models load, each leg of the
// baked walk is re-timed (a shorter stance, a longer swing) and turned about its hip until the planted foot travels exactly
// as far back as the soldier travels forward. Nothing here runs per frame, and nothing reaches the simulation.
// Frames face +X with the soles on y = 0; +Z is the right-hand side.
export const UNIT_SCALE=1.3; // render.js US
const KEYS=8;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const wrap=x=>x-Math.floor(x);
const mix=(a,b,t)=>a+(b-a)*t;

// Tiles covered by two steps. A slow heavy man takes shorter steps, a light one runs: 1.5 to 2 strides a second.
export const strideFor=speed=>clamp(.93+.25*(speed-1.4),.7,1.22);

const isBody=(w,i)=>!(w&&w.getW(i)>.5);
export function footSets(idle,H,gear){
  const p=idle.attributes.position,w=idle.attributes._wcol,sides=[[],[]];
  for(let i=0;i<p.count;i++)if(isBody(w,i)&&!gear?.[i]&&p.getY(i)<.05*H)sides[p.getZ(i)>0?1:0].push(i);
  return sides;
}
const centre=(p,ids,out)=>{
  let x=0,y=0;
  for(const i of ids){x+=p.getX(i);y+=p.getY(i);}
  out[0]=x/ids.length;out[1]=y/ids.length;return out;
};

// How far the planted foot moves back in the course of a whole cycle, in model units: the median over the keys of the
// lowest points' travel. Used for sets which are not re-timed, and by the tests.
export function groundTravel(list,idle,H){
  const w=idle.attributes._wcol,n=list.length,steps=[];
  for(let k=0;k<n;k++){
    const a=list[k].attributes.position,b=list[(k+1)%n].attributes.position;
    let lo=Infinity,lo2=Infinity,sum=0,count=0;
    for(let i=0;i<a.count;i++)if(isBody(w,i)){lo=Math.min(lo,a.getY(i));lo2=Math.min(lo2,b.getY(i));}
    for(let i=0;i<a.count;i++)if(isBody(w,i)&&a.getY(i)<lo+.02*H&&b.getY(i)<lo2+.02*H){sum+=a.getX(i)-b.getX(i);count++;}
    if(count>3)steps.push(sum/count*n);
  }
  steps.sort((a,b)=>a-b);
  return steps.length?steps[steps.length>>1]:0;
}

// Spears, shields and drums modelled into the figure: pieces that keep their shape through the whole walk and are too long
// or too far to the side to be a boot or a buckle. They stay with the hand that holds them.
export function heldGear(list,idle,H){
  const p=idle.attributes.position,n=p.count,ix=idle.index?.array,held=new Uint16Array(n);let count=0;
  if(!ix)return held;
  const root=new Int32Array(n).map((_,i)=>i),seen=new Map(),find=i=>{while(root[i]!==i)i=root[i]=root[root[i]];return i;};
  for(let i=0;i<n;i++){ // seams split a surface into several vertices at one place
    const key=Math.round(p.getX(i)*2e4)+','+Math.round(p.getY(i)*2e4)+','+Math.round(p.getZ(i)*2e4),j=seen.get(key);
    if(j===undefined)seen.set(key,i);else root[find(i)]=find(j);
  }
  for(let t=0;t<ix.length;t+=3){root[find(ix[t+1])]=find(ix[t]);root[find(ix[t+2])]=find(ix[t]);}
  const parts=new Map();
  for(let i=0;i<n;i++){const r=find(i);let q=parts.get(r);if(!q)parts.set(r,q=[]);q.push(i);}
  for(const ids of parts.values()){
    let lo=Infinity,hi=-Infinity,near=Infinity,a=ids[0],far=ids[0],best=0;
    for(const i of ids){
      lo=Math.min(lo,p.getY(i));hi=Math.max(hi,p.getY(i));near=Math.min(near,Math.abs(p.getZ(i)));
      const d=Math.hypot(p.getX(i)-p.getX(a),p.getY(i)-p.getY(a),p.getZ(i)-p.getZ(a));if(d>best){best=d;far=i;}
    }
    if(hi-lo<.25*H&&near<.115*H||lo>.5*H||hi<.3*H)continue; // below the knee it is a sandal or a leg wrap, however wide he stands
    const step=Math.max(1,Math.floor(ids.length/40));let rigid=true;
    for(const g of list)for(let k=0;k<ids.length&&rigid;k+=step)for(const c of [a,far]){
      const q=g.attributes.position,i=ids[k];
      const d=Math.hypot(p.getX(i)-p.getX(c),p.getY(i)-p.getY(c),p.getZ(i)-p.getZ(c))-Math.hypot(q.getX(i)-q.getX(c),q.getY(i)-q.getY(c),q.getZ(i)-q.getZ(c));
      if(Math.abs(d)>.006*H)rigid=false;
    }
    if(rigid){count++;for(const i of ids)held[i]=count;}
  }
  return held;
}

// Re-time and lengthen one walk of eight frames in place. `variants` are parallel lists holding the same body with
// other weapons. Returns the ground covered by a cycle, in model units, or 0 if the set has no legible gait.
export function fitWalk(lists,idle,H,travel,{lean=0,robe=1}={}){
  const list=lists[0];
  if(list.length!==KEYS)return 0;
  const gear=heldGear(list,idle,H),feet=footSets(idle,H,gear);
  if(feet.some(ids=>ids.length<6))return 0;
  const base=idle.attributes.position,wc=idle.attributes._wcol,hips=[];
  for(let i=0;i<base.count;i++){
    const y=base.getY(i);
    if(isBody(wc,i)&&!gear[i]&&y>.46*H&&y<.54*H&&Math.abs(base.getZ(i))<.12*H&&Math.abs(base.getX(i))<.12*H)hips.push(i);
  }
  if(hips.length<6)return 0;
  // foot[side][key] and pelvis[key]
  const pelvis=list.map(g=>centre(g.attributes.position,hips,[0,0]));
  const foot=feet.map((ids,s)=>list.map((g,k)=>{const c=centre(g.attributes.position,ids,[0,0]);return [c[0]-pelvis[k][0],c[1]-pelvis[k][1]];}));
  const cycle=foot.map(track=>{
    let hi=0,lo=0;
    for(let k=1;k<KEYS;k++){if(track[k][0]>track[hi][0])hi=k;if(track[k][0]<track[lo][0])lo=k;}
    // the true extreme lies between the keys
    const peak=(k,sign)=>{
      const a=sign*track[(k+7)%8][0],b=sign*track[k][0],c=sign*track[(k+1)%8][0],q=a-2*b+c;
      return k+(q<-1e-9?clamp(.5*(a-c)/q,-.5,.5):0);
    };
    const strike=peak(hi,1),off=peak(lo,-1);
    return {strike:strike/KEYS,stance:wrap((off-strike)/KEYS),span:track[hi][0]-track[lo][0],mid:(track[hi][0]+track[lo][0])/2};
  });
  if(cycle.some(c=>c.span<.12*H||c.stance<.4||c.stance>.8))return 0;
  // Share the lengthening between a quicker stance and a wider swing of the leg.
  const span=(cycle[0].span+cycle[1].span)/2,native=span/((cycle[0].stance+cycle[1].stance)/2);
  const gain=travel/native,duty=clamp(.6/Math.pow(Math.max(1,gain),.62),.42,.6);
  const reach=travel*duty; // from heel strike to toe-off
  const lerpTrack=(track,t,out)=>{
    const f=wrap(t)*KEYS,k=Math.floor(f)%KEYS,m=f-Math.floor(f),a=track[k],b=track[(k+1)%KEYS];
    out[0]=mix(a[0],b[0],m);out[1]=mix(a[1],b[1],m);return out;
  };
  const drift=pelvis.reduce((a,p)=>a+p[0],0)/KEYS; // the coat about the hips swings: hold the foot, not the coat
  const plan=[0,1].map(()=>[]);
  for(let s=0;s<2;s++){
    const {strike,stance,mid}=cycle[s],start=strike+(stance-duty)/2,widen=reach/span;
    // Rest stance centred a little behind the hips, which leads the body into the march.
    const middle=clamp(mid*.5,-.05*H,.02*H)-.012*H;
    const angle=(x,y)=>Math.atan2(x,-y),p=[0,0];
    const at=t=>strike+(t<duty?t*stance/duty:stance+(t-duty)*(1-stance)/(1-duty));
    const planted=(t,sway=0)=>{ // the turn that puts the foot where the ground carries it
      lerpTrack(foot[s],at(t),p);
      const r=Math.hypot(p[0],p[1]),x=middle+reach*(.5-t/duty)-sway;
      return Math.asin(clamp(x/r,-.92,.92))-angle(p[0],p[1]);
    };
    const e0=planted(duty),e1=planted(0);
    for(let k=0;k<KEYS;k++){
      const t=wrap(k/KEYS-start);let turn;
      if(t<=duty+1e-6)turn=planted(t,pelvis[k][0]-drift);
      else{
        lerpTrack(foot[s],at(t),p);
        const u=(t-duty)/(1-duty),swing=Math.sin(Math.PI*u);
        turn=mix(e0,e1,u*u*(3-2*u))+(widen-1)*.35*swing*angle(p[0]-mid,p[1]);
      }
      // The captured ankle already rolls from heel to toe. Take the added turn of the leg out of the sole again.
      const air=t<=duty?0:Math.sin(Math.PI*(t-duty)/(1-duty)),level=1-.55*air;
      lerpTrack(foot[s],at(t),p);
      const c=Math.cos(turn),d=Math.sin(turn);
      plan[s][k]={src:wrap(at(t)),turn,down:t<=duty+1e-6,flat:-turn*level,ax:p[0]*c-p[1]*d,ay:p[1]*c+p[0]*d,air};
    }
  }
  // Weights come from the rest pose, so a knee keeps its share however high it swings.
  // A long robe (robe<1) is parted less than the legs inside it.
  const n=base.count,leg=new Float32Array(n),sole=new Float32Array(n),right=new Float32Array(n);
  for(let i=0;i<n;i++){
    const y=base.getY(i)/H,z=base.getZ(i)/H;
    if(!isBody(wc,i)||gear[i])continue;
    leg[i]=smooth(.5,.34,y)*(y>.3?1-smooth(.15,.2,Math.abs(z)):1-smooth(.19,.23,Math.abs(z)));
    leg[i]*=mix(1,robe,smooth(.05,.12,y));
    sole[i]=smooth(.1,.055,y);
    right[i]=smooth(-.035,.035,z);
  }
  const done=new Set(),shift=[];
  for(const frames of lists){
    const P=frames.map(g=>Float32Array.from(g.attributes.position.array));
    const N=frames.map(g=>g.attributes.normal?Float32Array.from(g.attributes.normal.array):null);
    for(let k=0;k<KEYS;k++){
      const g=frames[k];
      if(done.has(g))continue;done.add(g);
      const pos=g.attributes.position.array,nor=N[k]&&g.attributes.normal.array;
      const [hx,hy]=pelvis[k],part=[0,1].map(s=>{
        const {src}=plan[s][k],f=src*KEYS,a=Math.floor(f)%KEYS;
        return {...plan[s][k],a,b:(a+1)%KEYS,m:f-Math.floor(f)};
      });
      const cl=Math.cos(lean),sl=Math.sin(lean),count=g.attributes.position.count;
      for(let i=0;i<count;i++){
        const o=i*3,q=i<n?leg[i]:0;
        let x=P[k][o]-hx,y=P[k][o+1]-hy,z=P[k][o+2],nx=0,ny=0,nz=0;
        if(nor){nx=N[k][o];ny=N[k][o+1];nz=N[k][o+2];}
        if(q>0){
          let X=0,Y=0,Z=0,U=0,V=0,W=0;
          for(let s=0;s<2;s++){
            const share=s?right[i]:1-right[i];
            if(share<1e-4)continue;
            const {a,b,m,turn,flat,ax,ay}=part[s],A=P[a],B=P[b],r=turn*q,c=Math.cos(r),d=Math.sin(r);
            const px=mix(A[o]-pelvis[a][0],B[o]-pelvis[b][0],m),py=mix(A[o+1]-pelvis[a][1],B[o+1]-pelvis[b][1],m);
            let qx=px*c-py*d,qy=py*c+px*d;
            if(sole[i]){
              const e=flat*sole[i],ce=Math.cos(e),se=Math.sin(e),u=qx-ax,v=qy-ay;
              qx=ax+u*ce-v*se;qy=ay+v*ce+u*se;
            }
            X+=share*qx;Y+=share*qy;Z+=share*mix(A[o+2],B[o+2],m);
            if(nor){
              const ux=mix(N[a][o],N[b][o],m),uy=mix(N[a][o+1],N[b][o+1],m);
              U+=share*(ux*c-uy*d);V+=share*(uy*c+ux*d);W+=share*mix(N[a][o+2],N[b][o+2],m);
            }
          }
          x=mix(x,X,q);y=mix(y,Y,q);z=mix(z,Z,q);
          if(nor){nx=mix(nx,U,q);ny=mix(ny,V,q);nz=mix(nz,W,q);}
        }
        if(lean&&q<1){ // the trunk and what it carries tip into the run about the hips
          const t=lean*(1-q),c=t===lean?cl:Math.cos(t),d=t===lean?sl:Math.sin(t),u=x*c+y*d;
          y=y*c-x*d;x=u;
          if(nor){const v=nx*c+ny*d;ny=ny*c-nx*d;nx=v;}
        }
        pos[o]=x+hx;pos[o+1]=y+hy;pos[o+2]=z;
        if(nor){const l=Math.hypot(nx,ny,nz)||1;nor[o]=nx/l;nor[o+1]=ny/l;nor[o+2]=nz/l;}
      }
      // Stand on the planted foot. With both feet off the ground, carry the height on from the steps around it.
      if(shift[k]===undefined){
        let lo=[Infinity,Infinity];
        for(let s=0;s<2;s++)for(const i of feet[s])lo[s]=Math.min(lo[s],pos[i*3+1]);
        const down=[0,1].filter(s=>plan[s][k].down);
        shift[k]={lo:Math.min(...lo),feet:lo,dy:down.length?Math.max(-Math.min(...down.map(s=>lo[s])),-.006*H-Math.min(...lo)):null};
      }
    }
  }
  for(let k=0;k<KEYS;k++)if(shift[k].dy===null){
    const near=[shift[(k+7)%8].dy,shift[(k+1)%8].dy].filter(x=>x!=null);
    shift[k].dy=Math.max(.012*H-shift[k].lo,near.reduce((a,b)=>a+b,0)/(near.length||1)+.012*H);
  }
  // A planted spear is carried a hand's breadth higher on the march, or its butt would plough the sand.
  const low=[];
  for(const g of lists[0]){
    const pos=g.attributes.position.array,{dy}=shift[lists[0].indexOf(g)];
    for(let i=0;i<n;i++)if(gear[i])low[gear[i]]=Math.min(low[gear[i]]??Infinity,pos[i*3+1]+dy);
  }
  const heft=low.map(y=>y<.06*H?Math.max(0,.045*H-y):0);
  for(const g of done){
    const k=lists.map(l=>l.indexOf(g)).find(i=>i>=0),{dy,feet:lo}=shift[k],pos=g.attributes.position.array;
    // The passing foot clears the ground: the leg draws up a little where the captured walk scuffed.
    const raise=[0,1].map(s=>Math.max(0,.028*H*plan[s][k].air-(lo[s]+dy))),hip=pelvis[k][1]+dy;
    for(let i=0;i<g.attributes.position.count;i++){
      let y=pos[i*3+1]+dy;
      if(i<n&&leg[i]>0&&y<hip)y+=(raise[1]*right[i]+raise[0]*(1-right[i]))*leg[i]*(1-Math.max(0,y)/hip);
      if(i<n&&gear[i])y+=heft[gear[i]];
      pos[i*3+1]=y;
    }
    g.userData.grounded=true;
    g.boundingBox=null;g.computeBoundingSphere();
    g.attributes.position.needsUpdate=true;
  }
  return travel;
}

// ---------- four-legged gaits ----------
// The hoof is the master: it stands still on the ground for `duty` of the cycle, then folds up and swings forward. The
// shoulder and the fold of the leg are solved for it in the leg's own plane (models face +Z, turns are about X, + swings
// back). beat: when each hoof lands. travel: ground per cycle and lift: hoof clearance, both in body lengths.
// bob / pitch: rise and rocking of the trunk (fractions of the length, radians), sin of the cycle + their phase.
export const GAITS={
  // a hand gallop: hind pair, fore pair, then a moment with all four feet in the air
  horse:{beat:{LH:0,RH:.13,LF:.33,RF:.47},duty:.26,travel:1.29,lift:.085,fold:1.15,bob:.016,bobAt:.37,pitch:.045,pitchAt:.06,sink:.042,nod:.07},
  // camels pace: both legs of one side together
  camel:{beat:{LH:0,LF:.07,RH:.5,RF:.57},duty:.42,travel:1.2,lift:.07,fold:.95,bob:.014,bobAt:.3,double:true,pitch:.012,pitchAt:0,sink:.028,nod:.09},
  // the war elephant never has all feet off the ground, however it hurries
  elephant:{beat:{LH:0,LF:.25,RH:.5,RF:.75},duty:.56,travel:.64,lift:.035,fold:.6,bob:.006,bobAt:.1,double:true,pitch:0,pitchAt:0,sink:.026,nod:.04},
};
export function bodyMotion(g,t,length,out={}){
  const s=2*Math.PI*t;
  out.dy=length*(g.bob*Math.sin(s*(g.double?2:1)+2*Math.PI*g.bobAt)-g.sink);
  out.pitch=g.pitch*Math.sin(s+2*Math.PI*g.pitchAt);
  return out;
}
// Where a hoof should be, relative to its rest place: [ahead, up, curl]
export function hoofPath(g,leg,t,length,out=[0,0,0]){
  const u=wrap(t-g.beat[leg]),reach=g.travel*g.duty*length;
  if(u<=g.duty){out[0]=reach*(.5-u/g.duty);out[1]=0;out[2]=0;return out;}
  const w=(u-g.duty)/(1-g.duty),v=-reach/g.duty*(1-g.duty); // leave and meet the ground at its own speed
  const w2=w*w,w3=w2*w;
  out[0]=-reach/2*(2*w3-3*w2+1)+v*(w3-2*w2+w)+reach/2*(-2*w3+3*w2)+v*(w3-w2);
  const up=Math.sin(Math.PI*Math.pow(w,.82));
  out[1]=g.lift*length*up*up;
  out[2]=g.fold*Math.sin(Math.PI*Math.min(1,w*1.25))**2;
  return out;
}
// joints: four hinge points and the hoof, [y,z] each. bend: how a fold is shared by the three lower hinges.
// Returns the turn of each hinge.
export function solveLeg(joints,bend,goal,curl){
  const seg=[];
  for(let i=0;i<4;i++)seg.push([joints[i+1][0]-joints[i][0],joints[i+1][1]-joints[i][1]]);
  const tip=(a,f,out)=>{
    const A=[a,a+bend[0]*f,a+(bend[0]+bend[1])*f,curl];
    let y=joints[0][0],z=joints[0][1];
    for(let i=0;i<4;i++){const c=Math.cos(A[i]),s=Math.sin(A[i]);y+=seg[i][0]*c-seg[i][1]*s;z+=seg[i][0]*s+seg[i][1]*c;}
    out[0]=y;out[1]=z;return out;
  };
  // Begin at the best of a coarse sweep: a straight leg folds equally well both ways, and only one of them is a horse's.
  const p=[0,0];
  let a=0,f=0,best=Infinity;
  const test=(x,y)=>{tip(x,y,p);const d=Math.hypot(goal[0]-p[0],goal[1]-p[1])+.0002*y;if(d<best){best=d;a=x;f=y;return true;}return false;};
  for(let i=-12;i<=12;i++)for(let k=0;k<=14;k++)test(i*.09,k*.13);
  // Then close in on it. A leg at full stretch reaches as far as it can and no further, which defeats a Newton step.
  for(let step=.06;step>1e-5;){
    const x=a,y=f;let better=false;
    for(let i=0;i<8;i++){const w=i*Math.PI/4;better=test(x+step*Math.cos(w),Math.max(0,y+1.6*step*Math.sin(w)))||better;}
    if(!better)step*=.55;
  }
  tip(a,f,p);
  return {turns:[a,bend[0]*f,bend[1]*f,curl-(a+(bend[0]+bend[1])*f)],miss:Math.hypot(goal[0]-p[0],goal[1]-p[1])};
}
