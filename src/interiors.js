// Walking in and out of the buildings in the first person. Near a door of one's own town the room behind it is put together
// (interior-rooms.js), the hole of the door is cut into the building (interior-light.js) and the door itself, taken from the same model,
// swings open for whoever comes close. Yards are walked as well: what stands in the way there is read from the model (house-walk.js).
// One room is open at a time. The battle knows nothing of all this: for it the man waits before the house (woodcraft.js through).
import * as T from 'three';
import { BUILDINGS, MAP_W, PLAYER } from './defs.js';
import { tileCost } from './core.js';
import { Kit, M } from './interior-kit.js';
import { BUILDING_H, crownModel } from './dimensions.js';
import { daylight } from './light-field.js';
import { construction } from './street-life.js';
import { PLANS, across, depthOf, isTower, towerPlan, walkPlan } from './interior-plans.js';
import { furnish } from './interior-rooms.js';
import { attribute, varying } from 'three/tsl';
import { BOXES, DOORS, LAMPS, OPENINGS, bareOf, indoors as inRoomLight, leafOf, room as light, cutOf, roomMaterial } from './interior-light.js';
import { BODY, LAYER, RISE, columnAt, columnsOf, footing, fromDoor, inRoom, indoors, layered, intoHouse, outOfHouse, outward, roomFree, standing } from './house-walk.js';
import { grasp, heights, length, onLadder, reach, stand } from './storeys.js';
import { WALK, byStairs, comers, rampart } from './ramparts.js';
import { scanned } from './scan-library.js';

const TURN=Math.PI/2,SHUT=new Set(['wall','palisade','canal','road','aqueduct','reservoir','stairs','pitch','gatehouse','greatgate','bridge','stockpile']);
const V=(x,y,z)=>new T.Vector3(x,y,z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),SWING=1.75,clear=(state,x,y)=>tileCost(state,x,y,PLAYER)>0;
/** May the player set foot on the plot of this building? */
export const welcome=(state,b)=>!!b&&b.owner===PLAYER&&!SHUT.has(b.type)&&!b.fire&&construction(b,state.time)>=1;
// A field is open to everyone, the hut in it to nobody but its lord: elsewhere its walls are still walls.
const fenced=(state,b)=>!SHUT.has(b.type)&&BUILDINGS[b.type]?.passable==='all'&&construction(b,state.time)>=1;
const walled=(state,b)=>!!b&&(welcome(state,b)||fenced(state,b));
export const planOf=(b,model)=>PLANS[crownModel(b)]||PLANS[model]||null;

/** What the light does in a room: how much comes in, what the walls throw on, how wide the eye opens. All of it in the building's own frame. */
export function reckon({openings,lamps,size},{sunWay,sun,sky,shade}){
  const [w,h,d]=size,walls=2*(w*h+h*d+w*d),bounce=.52,sum=[0,0,0],elev=Math.max(0,sunWay[1]),out=sky.map((s,i)=>(.5*s+.45*(sun[i]*elev+s))*1.9);
  for(const o of openings){
    const area=(o.shape===3?Math.PI:4)*o.hu*o.hv*(o.shape===2?.5:1)*(o.open??1),face=Math.max(0,o.way[0]*sunWay[0]+o.way[1]*sunWay[1]+o.way[2]*sunWay[2])*(shade?.(o)??1);
    for(let i=0;i<3;i++)sum[i]+=area*(out[i]+sun[i]*face);
  }
  for(const l of lamps)for(let i=0;i<3;i++)sum[i]+=l.colour[i]*4*Math.PI*.8;
  const mean=sum.map(v=>v/walls),fill=mean.map((v,i)=>v*bounce/(1-bounce)*[1.06,1,.9][i]),lum=.3*(mean[0]+fill[0])+.59*(mean[1]+fill[1])+.11*(mean[2]+fill[2]);
  return {out,fill,gain:clamp(2.1/(lum+.05),1.3,9)};
}

// New surfaces are made ready beside the running picture: whatever is not ready is left out of the frame, and the frame does not wait for it (three.js r187, Pipelines).
const work=new Map();
const patient=m=>{(Array.isArray(m)?m:[m]).forEach(q=>{if(!q.userData.patient)Object.defineProperty(q.userData,'patient',{value:true});});return m;};
const NOTHING=()=>{};
const ready=m=>work.get(m)?.left===0;
function besides(renderer){
  const P=renderer?._pipelines,get=P?.getForRender;if(!get||P.patient)return !!get;P.patient=true;
  P.getForRender=function(o,promises=null){
    const m=o.material;if(promises||!m?.userData?.patient)return get.call(this,o,promises);
    const mine=[],out=get.call(this,o,mine);let w=work.get(m);if(!w)work.set(m,w={left:0});
    for(const p of mine){w.left++;p.finally(()=>w.left--);}return out;
  };
  return true;
}

export function createInteriors({renderer,scene,camera,records,crowns,sun,sky,assets,loadRelic,ground=()=>0,deckOf=()=>0}){
  const surface=roomMaterial(),grids=new WeakMap(),group=new T.Group();group.name='interior';scene.add(group);
  let active=null,within=false,first=null,adapt=1,last=null;
  const smooth=besides(renderer);
  let coming=null,rush=false;                                              // the room that is being made ready
  const swap=new Map();                                                    // mesh -> the surface it had
  const m4=new T.Matrix4(),m3=new T.Matrix3(),v3=V(0,0,0);

  // ---------- the ground plan of a building ----------
  const meshes=b=>{const rec=records.get(b.id);return rec?.mesh&&rec.real?[rec.mesh,...crowns.of(b)]:[];};
  // A stair runs on into the tower it comes up to: there it gives way to the room as the tower's own stone does.
  let town=null;const skins=b=>{const out=meshes(b);if(out.length&&town&&isTower(b.type))for(let y=b.y-1;y<=b.y+b.h;y++)for(let x=b.x-1;x<=b.x+b.w;x++){const n=town.buildings.get(town.map.occ[y*MAP_W+x]),m=n?.type==='stairs'&&records.get(n.id)?.mesh;if(m&&!out.includes(m))out.push(m);}return out;};
  const STEP=60000;let spare=30000;                                        // his own steps ask many times a frame: together they read so many triangles
  function gridOf(b,limit=0,base=0,pad=0){                                               // read a slice a frame, so that nobody notices
    const list=meshes(b);if(!list.length)return null;
    const key=list[0].geometry.userData.whole||list[0].geometry,w=b.w+pad*2,h=b.h+pad*2,name=(crownModel(b)||'')+list.length+w+'x'+h+(base?'@'+base.toFixed(3):'');let by=grids.get(key);if(!by)grids.set(key,by={});
    let g=by[name];
    if(!g){g=by[name]={bits:new Uint32Array(Math.ceil(w/.04)*Math.ceil(h/.04)),nx:Math.ceil(w/.04),nz:Math.ceil(h/.04),w,h,work:list.map(m=>({geo:m.geometry,at:0})),done:false};}
    const step=limit>=STEP;let left=step?spare:limit||Infinity;const had=left;
    while(g.work.length&&left>0){
      const q=g.work[0],P=q.geo.attributes.position,I=q.geo.index,n=I?I.count:P.count,to=Math.min(n,q.at+Math.min(left,1e7)*3);
      let pos=q.pos;if(!pos){if(P.isInterleavedBufferAttribute||P.normalized){pos=new Float32Array(P.count*3);for(let i=0;i<P.count;i++){pos[i*3]=P.getX(i);pos[i*3+1]=P.getY(i);pos[i*3+2]=P.getZ(i);}}else pos=P.array;q.pos=pos;}
      const part=I?I.array.subarray(q.at,to):Uint32Array.from({length:to-q.at},(_,i)=>q.at+i);
      columnsOf(pos,part,w,h,g,base);left-=(to-q.at)/3;q.at=to;if(to>=n)g.work.shift();
    }
    if(step)spare-=had-Math.max(0,left);g.done=!g.work.length;return g;
  }
  // ---------- roofs, walls and towers ----------
  const plans=new WeakMap();
  /** The plan of a building as it stands now: what a tower has for doors depends on the walls beside it. */
  function planAt(state,b){
    if(!isTower(b.type)){const rec=records.get(b.id);return rec?planOf(b,rec.mk):null;}
    const had=plans.get(b);if(had&&Math.abs(state.time-had.at)<.5)return had.plan;
    const deck=deckOf(state,b);if(!records.get(b.id)?.real||!(deck>0))return null;
    const face=(dx,dy)=>{const [x,z]=intoHouse(b,b.x+b.w/2+dx,b.y+b.h/2+dy);return Math.abs(x)>.5?(x>0?1:3):z>0?0:2;},side=b.type==='tower'?.40:.20;
    const up=b.type==='bastion'?[]:comers(state,b).map(c=>{const f=face(c.dx,c.dy),a=across(f,...intoHouse(b,c.x,c.y));return {face:f,along:Math.sign(a)*side};}).sort((p,q)=>p.face-q.face||p.along-q.along);
    const lord=state.lords[PLAYER],free=[0,1,2,3].filter(f=>{const [ox,oz]=outward(f);return [-.1,.1].every(a=>{const [x,y]=outOfHouse(b,ox*(b.w/2+.3)+oz*a,oz*(b.w/2+.3)-ox*a);return clear(state,Math.floor(x),Math.floor(y))&&!byStairs(state,x,y,0);});});
    const far=f=>{const [ox,oz]=outward(f),[x,y]=outOfHouse(b,ox*b.w,oz*b.w);return Math.hypot(x-lord.x,y-lord.y);},below=b.type!=='tower'&&free.includes(0)||!free.length?0:had&&free.includes(had.plan.doors[0].face)?had.plan.doors[0].face:free.sort((p,q)=>far(p)-far(q))[0];
    const plan=towerPlan(b.type,deck,below,up);plans.set(b,{at:state.time,plan});return plan;
  }
  const DECK={tower:(x,z)=>Math.max(x,z)<.66,watchtower:(x,z)=>Math.hypot(x,z)<.56,bastion:(x,z)=>Math.hypot(x,z)<1.06}; // inside the battlements: not out on the ledge before them
  const GATE={gatehouse:1.8,greatgate:1.3},PAD=.4;
  /** The roof one can walk on: { y, g: its columns, turn, disc } */
  function roofOf(state,b,limit=STEP){
    const gate=GATE[b.type],plan=gate?null:planAt(state,b),y=gate||plan?.up?.deck;if(!y)return null;
    const g=gridOf(b,limit,y-RISE*2,gate?PAD:0);if(!g?.done)return null;return {y,g,plan,mesh:gate?records.get(b.id).mesh:null};
  }
  const intoGate=(b,m,x,y)=>{const c=Math.cos(m.rotation.y),s=Math.sin(m.rotation.y),dx=x-b.x-b.w/2,dz=y-b.y-b.h/2;return [dx*c-dz*s,dx*s+dz*c];};
  function onRoof(state,b,x,y,feet,hop){
    const r=roofOf(state,b);if(!r||feet<r.y-.42)return null;const [u,v]=r.mesh?intoGate(b,r.mesh,x,y):intoHouse(b,x,y),h=r.plan?.up.hatch;
    if(h&&Math.abs(u-h.x)<h.half&&Math.abs(v-h.z)<h.half||DECK[b.type]&&!DECK[b.type](Math.abs(u),Math.abs(v)))return null;
    const base=r.y-RISE*2,f=footing(columnAt(r.g,u,v),Math.round((feet+hop-base)/RISE)),d=r.plan?.up.disc,top=f?.floor>0?base+f.floor*RISE:-1;
    if(d&&!(top>r.y-.05)&&f){let a=Math.atan2(v-d[1],u-d[0])*180/Math.PI;if(a<0)a+=360;if(Math.hypot(u-d[0],v-d[1])<d[2]&&a>d[3]&&a<d[4])return {h:r.y,roof:Infinity};}
    return top<0?null:{h:Math.abs(top-r.y)<.065?r.y:top,roof:f.roof>=32?Infinity:base+f.roof*RISE};
  }
  // Ladders that lean against a gate or a round tower on the wall-walk, and the way through the turrets of a great gate.
  const leaning=new Map();
  function laddersAt(state,b){
    if(!GATE[b.type]&&b.type!=='bastion')return [];const cs=comers(state,b),key=cs.map(c=>[c.x,c.y]).join('/')+(crownModel(b)||'')+(records.get(b.id)?.mesh?.uuid||''),had=leaning.get(b.id);if(had?.key===key)return had.list;
    if(had){group.remove(had.mesh);had.mesh?.geometry.dispose();}
    const mx=b.x+b.w/2,my=b.y+b.h/2,list=[],kit=new Kit({x0:0,x1:1,z0:0,z1:1},b.id);
    for(const c of cs){
      if(b.type==='greatgate'){const at=1.52,p={x:mx+c.dx*at,y:my+c.dy*at,way:[-c.dx,-c.dy],h0:WALK,h1:1.39,off:1.10,flat:true,dark:true};if(Math.hypot(c.x-mx-c.dx*2,c.y-my-c.dy*2)>.2)continue;list.push(p);
        for(const [o,q,y,top] of [[1.30,1,1.03,1.62],[.555,-1,1.35,1.83]])kit.put(mx+c.dx*o,0,my+c.dy*o,Math.atan2(c.dx*q,c.dy*q),()=>{const d={x:0,z:0,half:.115,y0:y,y1:top-.03,leaf:0};kit.put(-d.half,0,0,0,()=>leafInto(kit,d));for(const e of [-1,1])kit.block(.030,top-y,.040,M.darkLie,e*.130,y,.004);kit.block(.310,.034,.052,M.darkLie,0,top-.03,.006);});continue;}
      const round=b.type==='bastion',dx=round?c.x+(-c.dx*.35)-mx:c.dx,dy=round?c.y+(-c.dy*.35)-my:c.dy,l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l,at=round?1.33:.94,top=round?1.86:1.88,p={x:mx+ux*at,y:my+uy*at,way:[-ux,-uy],h0:WALK,h1:top,off:round?.45:.27};
      if(round){const [u,v]=intoHouse(b,mx+ux*.88,my+uy*.88);if(u>.5&&Math.abs(v)<.5){const [qx,qy]=outOfHouse(b,.80,-.18);p.off=Math.hypot(qx-p.x,qy-p.y);p.way=[(qx-p.x)/p.off,(qy-p.y)/p.off];}} // past the little turret
      list.push(p);
      kit.put(p.x,0,p.y,Math.atan2(-ux,-uy),()=>{for(const e of [-1,1])kit.span(V(e*.068,WALK-.02,.065),V(e*.068,top+.13,.115),.011,M.wood,8);for(let y=WALK+.06;y<top+.10;y+=.082){const z=.065+.05*(y-WALK)/(top-WALK);kit.rod(.0068,.136,M.wood,0,y,z,0,0,Math.PI/2,.0068,7);for(const e of [-1,1])kit.ring(.013,.003,M.rope,e*.068,y,z,Math.PI/2);}});
    }
    let mesh=null;if(kit.size){mesh=new T.Mesh(kit.geometry(),open_());mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);}
    leaning.set(b.id,{key,list,mesh,b});return list;
  }
  let timber=null;const open_=()=>{ // the same woods out in the sun
    if(timber)return timber;timber=new T.MeshStandardNodeMaterial();const make=varying(attribute('_make','vec4')),s=scanned(make.x.add(.5),{p:varying(attribute('_own','vec3')),N:varying(attribute('_grain','vec3'))});
    timber.colorNode=s.rgb.mul(varying(attribute('_dye','vec3')));timber.roughnessNode=s.rough;timber.normalNode=s.normal();return patient(timber);
  };
  function near(state,x,y,r){const out=new Set(),cx=Math.floor(x),cy=Math.floor(y);for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const id=state.map.occ[(cy+j)*MAP_W+cx+i],b=id&&state.buildings.get(id);if(b&&b.owner===PLAYER)out.add(b);}return out;}
  let climb=null,rest=false;                                               // the ladder he is on: { p, s, dx, dy, auto: 1 up, -1 down, of itself }; rest: he has just been brought to its end and still walks on
  function ladders(state,x,y){
    const out=[];for(const b of near(state,x,y,2))for(const p of laddersAt(state,b))out.push(p);
    const a=active;if(a?.plan.up)for(const l of a.plan.up.ladders){const [ox,oz]=outward(l.way),[px,py]=outOfHouse(a.b,l.x,l.z),[qx,qy]=outOfHouse(a.b,l.x+ox,l.z+oz);out.push({x:px,y:py,way:[qx-px,qy-py],h0:l.y0,h1:l.y1,off:l.off+(l.lean||0),lean:l.lean||0,b:a.b});}
    return out;
  }
  /** The ladder he could take now, the one he looks at before the others: { p, at, way } or null. yaw: where he looks */
  function handy(state,x,y,feet,yaw){
    if(climb)return {p:climb.p,on:true,auto:!!climb.auto};let best=null,least=1e9;
    for(const p of ladders(state,x,y)){
      const r=reach(p,x,y,feet);if(!r||p.b&&!within&&!(r.way<0&&p.h1>=active.plan.up.deck-.01))continue; // not through the wall of the house
      const mx=p.x+p.way[0]*(r.way<0?p.lean||0:.1)-x,my=p.y+p.way[1]*(r.way<0?p.lean||0:.1)-y,l=Math.hypot(mx,my),off=l>.05?1+(mx*Math.sin(yaw)+my*Math.cos(yaw))/l:0,far=r.d+off*.2;
      if(far<least){least=far;best={p,at:r.at,way:r.way};}
    }
    return best;
  }
  function ladderStep(state,x,y,dx,dy,feet,way=0){
    const go=climb?.auto?way:Math.hypot(dx,dy);
    if(!climb){if(rest){if(go>1e-6)return null;rest=false;}for(const p of go>1e-6?ladders(state,x,y):[]){const s=grasp(p,x,y,dx,dy,feet);if(s===null)continue;const q=onLadder(p,s);climb={p,s,dx:x-q.x,dy:y-q.y,b:p.b||null};break;}if(!climb)return null;}
    const c=climb,p=c.p,was=onLadder(p,c.s);if(c.b&&!state.buildings.has(c.b.id)||Math.hypot(x-was.x-c.dx,y-was.y-c.dy)>.3){climb=null;return null;} // gone, or he has been fetched away
    const push=c.auto||(go>1e-6?(dx*p.way[0]+dy*p.way[1])/go:0);if(Math.abs(push)>.25)c.last=Math.sign(push);const up=p.flat?0:p.h1-p.h0;c.s+=(Math.abs(push)>.25?Math.sign(push):0)*go*(c.s<up?.72:1);c.dx*=.8;c.dy*=.8;
    const q=onLadder(p,c.s),end=c.s<=0||c.s>=length(p);if(end){rest=!!c.auto;climb=null;}
    return {x:q.x+c.dx,y:q.y+c.dy,h:q.h,roof:Infinity,b:c.b||p,climb:c.s<up&&!end,dark:p.dark?Math.min(1,Math.sin(Math.PI*clamp(c.s/p.off,0,1))*2.2):0};
  }
  // ---------- the room ----------
  function leafGeometry(geo,d,side){                                        // the triangles that reach into the hole of the door
    const P=geo.attributes.position,I=geo.index,n=I?I.count:P.count,keep=[],s=d.face===2?-1:1,x0=side>0?d.x-.003:d.x-d.half-.01,x1=side<0?d.x+.003:d.x+d.half+.01,y0=d.y0-.01,y1=d.y1+.01,deep=.14+Math.abs(d.z-d.leaf);
    const out=(get,a,b,c,lo,hi)=>{const p=P[get](a),q=P[get](b),r=P[get](c);return p<lo&&q<lo&&r<lo||p>hi&&q>hi&&r>hi;},z0=s>0?d.z-deep:d.z-.03,z1=s>0?d.z+.03:d.z+deep;
    for(let t=0;t<n;t+=3){const a=I?I.getX(t):t,b=I?I.getX(t+1):t+1,c=I?I.getX(t+2):t+2;if(!out('getX',a,b,c,x0,x1)&&!out('getY',a,b,c,y0,y1)&&!out('getZ',a,b,c,z0,z1))keep.push(a,b,c);}
    if(!keep.length)return null;const g=new T.BufferGeometry();for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);g.setIndex(keep);g.boundingSphere=geo.boundingSphere;g.boundingBox=geo.boundingBox;return g;
  }
  // A list has room for so many windows, lamps and shadows: those of the floor he is on come first.
  function choose(a,eye){
    const {kit,plan}=a,fl=[kit.floorAt,...(plan.up?.floors||[]).map(f=>f.y)],at=y=>{let n=0;fl.forEach((f,i)=>{if(y>f-.03)n=i;});return n;},here=at(eye-.3);if(a.storey===here)return;a.storey=here;
    const off=y=>Math.abs(at(y)-here),whole=plan.up?.gallery,step=whole?0:1;
    a.openings=[...a.doors,...kit.openings.map(o=>({...o,open:1})).sort((p,q)=>off(p.at[1])-off(q.at[1])).filter(o=>!step||!plan.up||off(o.at[1])<1)].slice(0,OPENINGS);
    // the brightest lamps light the room; of the boxes the largest throw shadows
    a.lamps=[...kit.lamps].sort((p,q)=>off(p.at[1])*(whole?.06:9)-off(q.at[1])*(whole?.06:9)||q.power-p.power).slice(0,LAMPS);
    const big=q=>(q[3]-q[0])*(q[4]-q[1])*(q[5]-q[2])+(q.floor?9:0)-off(q[1]+.02)*(whole?.002:3);a.shadows=[...kit.boxes].sort((p,q)=>big(q)-big(p)).slice(0,BOXES);a.sunKey='';
  }
  function build(b,plan,kit){
    const root=new T.Group(),mesh=new T.Mesh(kit.geometry(),surface),a={b,plan,kit,root,mesh,walk:walkPlan(plan),leaves:[],swing:plan.doors.map(d=>d.leaf===null?1:0),late:[],age:0,trials:new Map(),set:false,gone:false,shade:new Map()};
    root.position.set(b.x+b.w/2,0,b.y+b.h/2);root.rotation.y=(b.rot||0)*TURN;mesh.matrixAutoUpdate=false;mesh.renderOrder=-10;root.add(mesh);
    const floor=kit.floorAt,body=k=>k.boxes.filter(q=>q[1]<floor+.46&&q[4]>floor+.055&&q[3]-q[0]>.004&&q[5]-q[2]>.004).map(q=>[q[0],q[2],q[3],q[5]]);
    a.walk.boxes=plan.up?kit.boxes.filter(q=>!q.floor&&q[3]-q[0]>.004&&q[5]-q[2]>.004):body(kit);a.walk.floor=floor;
    const doors=plan.doors.map(d=>{const [nx,nz]=outward(d.face);return {at:[d.x,(d.y0+d.y1)/2,d.z],way:[nx,0,nz],hu:d.half,hv:(d.y1-d.y0)/2,shape:d.arch?1:0,open:0,door:d};});
    const hatch=plan.up?.hatch;if(hatch)doors.push({at:[hatch.x,hatch.y+.002,hatch.z],way:[0,1,0],hu:hatch.half,hv:hatch.half,shape:0,open:1,cover:plan.tower==='tower'||plan.tower==='watchtower',door:{leaf:null,hatch:true}});
    a.doors=doors;choose(a,floor+.5);
    a.size=[plan.room[1]-plan.room[0],plan.up?.gallery===false?.9:plan.h,plan.room[3]-plan.room[2]];
    // things from the town
    for(const {name,m} of kit.props){
      const [kind,key]=name.includes(':')?name.split(':'):['axe',name];
      const add=(geo,mat,own=null)=>{if(a.gone||!geo)return;const o=new T.Mesh(geo,patient(Array.isArray(mat)?mat.map(inRoomLight):inRoomLight(mat)));o.matrixAutoUpdate=false;o.visible=false;o.renderOrder=-9;a.late.push(o);o.matrix.copy(m);if(own)o.matrix.multiply(own);root.add(o);};
      if(kind==='relic')loadRelic(key).then(s=>{const r=s.scene||s;r.updateMatrixWorld?.(true);r.traverse?.(o=>{if(o.isMesh)add(o.geometry,o.material,o.matrixWorld);});}).catch(()=>{});
      else{const q=kind==='prop'?assets.getProp(key):kind==='store'?assets.getStored(key):kind==='carry'?assets.getCarry(key):null;if(q){const mat=q.mat?.length&&Array.isArray(q.mat)&&!q.geo.groups?.length?q.mat[0]:q.mat;add(q.mid||q.geo,mat);}}
    }
    // the door, hung in the same wall
    const rec=records.get(b.id);
    plan.doors.forEach((d,i)=>{
      if(d.leaf===null)return;let s=d.face===2?-1:1,holder=root;
      if(d.fresh&&d.face){const [ox,oz]=outward(d.face);d={...d,x:across(d.face,d.x,d.z),z:ox*d.x+oz*d.z,face:0};s=1;holder=new T.Group();holder.rotation.y=plan.doors[i].face*TURN;root.add(holder);}
      for(const side of d.pair?[-1,1]:[0]){
        const hinge=side>0?d.x+d.half:d.x-d.half,pivot=new T.Group(),z=d.fresh?d.z+.006:d.leaf;pivot.position.set(hinge,0,z);let leaf;
        if(d.fresh){
          leaf=new T.Group();const out=new T.Mesh(boards(d,side),open_()),back=new T.Mesh(boards(d,side,-.016),surface);out.castShadow=out.receiveShadow=true;back.scale.z=.6;leaf.add(out,back); // its outer face in the light of the day, its inner in that of the room
        }else{
          const geo=leafGeometry(rec.mesh.geometry,d,side);const extra=crowns.of(b).map(c=>leafGeometry(c.geometry,d,side));
          leaf=new T.Group();[[geo,rec.mesh],...extra.map((g,j)=>[g,crowns.of(b)[j]])].forEach(([g,own])=>{if(!g)return;const o=new T.Mesh(g,null);o.position.set(-hinge,0,-z);o.receiveShadow=true;o.userData.own=own;o.userData.side=side;leaf.add(o);});
          const back=new T.Mesh(boards(d,side,-.016),surface);back.scale.z=.6;leaf.add(back);
        }
        pivot.add(leaf);holder.add(pivot);a.leaves.push({i,pivot,leaf,turn:(side>0?-1:1)*s,fresh:!!d.fresh});
      }
    });
    group.add(root);return a;
  }
  // Boards on battens, as every carpenter of the town makes them. Hinge at 0, the leaf runs towards the middle of the door.
  function boards(d,side,back=0){const kit=new Kit({x0:0,x1:1,z0:0,z1:1},d.x*97+7);leafInto(kit,d,side,back);return kit.geometry();}
  function leafInto(kit,d,side=0,back=0){
    const w=side?d.half:d.half*2,h=d.y1-d.y0,dir=side>0?-1:1,n=Math.max(2,Math.round(w/.045)),r=d.half;
    for(let i=0;i<n;i++){const u=(i+.5)*w/n,x=side?(side>0?d.half-u:-d.half+u):-d.half+u,top=d.arch?h-r+Math.sqrt(Math.max(0,r*r-Math.min(r*.97,Math.abs(x)+w/n*.5)**2)):h;kit.block(w/n-.002,top-.006,.014,M.wood,dir*u,d.y0+.003,back);}
    for(const y of [.18,.72])kit.block(w-.012,.030,.012,M.darkLie,dir*w/2,d.y0+h*y,back-.012);kit.block(.012,.05,.016,M.iron,dir*(w-.025),d.y0+h*.45,back-.014);
  }
  // The wall with the hole is drawn over the whole wall until it is ready; only then does it take its place, and only then does the door open.
  function rehearse(a){
    if(!smooth)return true;let all=true,fresh=0; // one new surface to a frame: each takes the browser some milliseconds to prepare
    for(const mesh of skins(a.b)){
      const m=bareOf(mesh.material);const s=cutOf(m,patient);if(!s)continue;let t=a.trials.get(mesh);
      if(!t){if(fresh++||a.age%2){all=false;continue;}t=new T.Mesh(mesh.geometry,s);t.name='trial';t.matrixAutoUpdate=false;t.receiveShadow=mesh.receiveShadow;t.renderOrder=mesh.renderOrder;group.add(t);a.trials.set(mesh,t);}
      if(t.geometry!==mesh.geometry)t.geometry=mesh.geometry;if(t.material!==s)t.material=s;mesh.updateWorldMatrix(true,false);t.matrix.copy(mesh.matrixWorld);
      if(![].concat(s).every(q=>q.userData.shellOf?ready(q):true))all=false;
    }
    for(const l of a.leaves)if(!l.fresh)for(const o of l.leaf.children)if(o.userData.own&&!(o.material&&ready(o.material)))all=false;
    if(all){for(const t of a.trials.values())group.remove(t);a.trials.clear();}
    return all;
  }
  function release(a){
    if(!a)return;for(const t of a.trials.values())group.remove(t);a.gone=true;group.remove(a.root);a.mesh.geometry.dispose();
    for(const [mesh,was] of swap)if(bareOf(mesh.material)!==mesh.material)mesh.material=was;swap.clear();
  }
  // the building with the hole in it, and with it whatever its higher levels have set on it
  function dress(a,cut){
    for(const mesh of skins(a.b)){
      const m=mesh.material;
      if(cut){if(bareOf(m)!==m)continue;const c=cutOf(m,patient);if(!c)continue;swap.set(mesh,m);mesh.material=c;}
      else if(bareOf(m)!==m){mesh.material=bareOf(m);swap.delete(mesh);}
    }
    for(const l of a.leaves)if(!l.fresh)for(const o of l.leaf.children)if(o.userData.own){const own=bareOf(Array.isArray(o.userData.own.material)?o.userData.own.material[0]:o.userData.own.material);if(o.userData.of!==own){o.userData.of=own;o.material=patient(leafOf(own,o.userData.side));}}
  }
  // ---------- how much of the sun reaches an opening ----------
  function shade(a,o,way,state){
    let y=o.at[1],x=o.at[0]+o.way[0]*.05,z=o.at[2]+o.way[2]*.05;const g=gridOf(a.b),b=a.b;if(o.way[1]>.5)return 1;if(way[1]<.02)return 0;let open=1;
    if(o.shape===3)return 1;
    for(let t=.04;t<7&&y<3.2;t+=.05){
      const px=x+way[0]*t,pz=z+way[2]*t;y=o.at[1]+way[1]*t;const inside=Math.abs(px)<b.w/2&&Math.abs(pz)<b.h/2;
      if(inside){if(o.door&&y<RISE*31&&t>.12){const i=Math.floor((px+b.w/2)/.04),j=Math.floor((pz+b.h/2)/.04);if(g.bits[j*g.nx+i]>>>Math.floor(y/RISE)&1)open-=.34;}}
      else{const [wx,wy]=outOfHouse(b,px,pz),c=state.buildings.get(state.map.occ[Math.floor(wy)*MAP_W+Math.floor(wx)]);if(c&&c.id!==b.id&&(BUILDING_H[c.type]||1)*.8>y)return 0;}
      if(open<=0)return 0;
    }
    return open;
  }
  // ---------- a house that stands open: the model itself is the way, at every height ----------
  const courtAt=(b,plan,u,v,feet,hop)=>layered(base=>{const g=gridOf(b,STEP,base,plan.court);return g?.done?g:null;},u,v,feet,hop);
  const courtsBy=(state,x,y)=>{const out=[];for(const b of near(state,x,y,1)){const plan=b.type==='keep'&&welcome(state,b)?planAt(state,b):null;if(!plan?.court)continue;const [u,v]=intoHouse(b,x,y);if(Math.abs(u)<b.w/2+plan.court&&Math.abs(v)<b.h/2+plan.court)out.push({b,plan,u,v});}return out;};
  // ---------- every frame ----------
  function light_(a,state,dt,opened){
    const b=a.b,[ex,ez]=intoHouse(b,camera.position.x,camera.position.z),R=light;a.root.updateMatrixWorld(true);
    m4.copy(a.root.matrixWorld).invert();R.into.value.copy(m4);R.turn.value.setFromMatrix4(m4);R.eye.value.set(ex,camera.position.y,ez);
    const L=sun(),way=v3.copy(L.position).sub(L.target.position).normalize().applyMatrix3(R.turn.value).toArray();
    const beam=[L.color.r,L.color.g,L.color.b].map(c=>c*L.intensity),skyline=[sky.color.r,sky.color.g,sky.color.b].map(c=>c*sky.intensity*1.5);
    const key=way.map(v=>v.toFixed(2)).join();if(a.sunKey!==key){a.sunKey=key;for(const o of a.openings)a.shade.set(o,o.cover?0:shade(a,o,way,state));}
    a.doors.forEach((o,i)=>{const d=o.door;o.open=d.leaf===null?1:a.swing[i];});
    const burn=1-.65*daylight.value,lamps=a.lamps.map(l=>({...l,colour:l.colour.map(c=>c*burn)}));
    const r=reckon({openings:a.openings,lamps,size:a.size},{sunWay:way,sun:beam,sky:skyline,shade:o=>a.shade.get(o)});
    const [x0,x1,z0,z1]=a.plan.room;R.low.value.set(x0,a.kit.floorAt,z0);R.high.value.set(x1,a.kit.high,z1);R.inside.value=within?1:0;R.doors.value=Math.min(DOORS,a.doors.length);R.openings.value=a.openings.length;
    a.openings.forEach((o,i)=>{const d=o.door;R.at.array[i].set(...o.at,o.hu);R.way.array[i].set(...o.way,o.hv);R.kind.array[i].set(o.shape,o.open,a.shade.get(o),d?.hatch?(a.set?.16:0):d&&d.leaf!==null&&opened?depthOf(a.plan,d)+.03:0);});
    R.boxes.value=a.shadows.length;a.shadows.forEach((q,i)=>{R.lo.array[i].set(q[0],q[1],q[2],0);R.hi.array[i].set(q[3],q[4],q[5],0);});
    R.lamps.value=a.lamps.length;lamps.forEach((l,i)=>{R.lamp.array[i].set(...l.at,l.size);R.glow.array[i].set(...l.colour,l.flicker);});
    const first=a.plan.doors[0];R.boards.value=Math.abs(first.z-(first.leaf??first.z))+.024;R.sun.value.fromArray(way);R.beam.value.setRGB(...beam);R.outside.value.setRGB(...r.out);R.fill.value.setRGB(...r.fill);
    const want=within?r.gain:Math.min(r.gain,1.7);adapt+=(want-adapt)*Math.min(1,dt*(want>adapt?2.2:4));R.gain.value=adapt;a.reckoned=r;
  }
  // ---------- walking where there is more than one floor ----------
  const storeyed=(state,x,y)=>{for(const [i,j] of [[0,0],[.2,0],[-.2,0],[0,.2],[0,-.2]]){const b=state.buildings.get(state.map.occ[Math.floor(y+j)*MAP_W+Math.floor(x+i)]);if(b&&welcome(state,b)&&planAt(state,b)?.up)return b;}return null;};
  const landAt=(state,x,y)=>{const b=state.buildings.get(state.map.occ[Math.floor(y)*MAP_W+Math.floor(x)]);return b&&!['road','bridge'].includes(b.type)?0:ground(state,x,y);};
  // In a plain yard he may have climbed onto a jar or a low roof: there its columns still tell where he can go, however high he is.
  const yard=(state,x,y)=>{const b=state.buildings.get(state.map.occ[Math.floor(y)*MAP_W+Math.floor(x)]);return walled(state,b)&&!isTower(b.type)&&meshes(b).length>0;};
  const aloft=(state,x,y,dx,dy,feet)=>feet>landAt(state,x,y)+.5&&!yard(state,x,y)||byStairs(state,x,y,BODY)||byStairs(state,x+dx,y+dy,BODY)||!!storeyed(state,x+dx,y+dy)||!!storeyed(state,x,y)||courtsBy(state,x,y).length>0;
  function high(state,x,y,dx,dy,feet,hop){
    const a=active,open=i=>a.swing[i],own=b=>a&&a.b===b&&a.plan.up;
    const at=(px,py)=>{
      const courts=courtsBy(state,px,py);
      for(const {b,plan,u,v} of courts){ // on and before an open citadel
        const inn=own(b)&&feet<plan.up.deck-.12&&indoors(a.walk,u,v),got=inn?heights(a.walk,u,v,open):[],top=onRoof(state,b,px,py,feet,hop);if(inn||top)return top?[...got,top]:got;
        if(own(b)&&feet<plan.up.deck-.42)got.push(...heights(a.walk,u,v,open));if(feet>plan.up.deck-.42&&inRoom(a?.walk?.room||NOWHERE,u,v,0))return got;
        const c=courtAt(b,plan,u,v,feet,hop);if(c.h!==undefined)got.push(c);if(c.hit||got.length)return got;
      }
      const out=rampart(state,px,py),tx=Math.floor(px),ty=Math.floor(py),b=state.buildings.get(state.map.occ[ty*MAP_W+tx]);
      if(!b||b.type!=='stairs'&&!isTower(b.type)&&clear(state,tx,ty)){if(clear(state,tx,ty)&&!yard(state,px,py))out.push({h:landAt(state,px,py)});}
      for(const g of b&&GATE[b.type]?[b]:near(state,px,py,1))if(GATE[g.type]){const q=onRoof(state,g,px,py,feet,hop);if(q)out.push(q);}
      if(b?.type==='stairs'&&!out.length)out.push({h:landAt(state,px,py)});
      if(!b||b.owner!==PLAYER&&!walled(state,b)||GATE[b.type])return out;
      const [u,v]=intoHouse(b,px,py),top=onRoof(state,b,px,py,feet,hop);if(top)out.push(top);
      let inside=false;if(own(b)&&feet<a.plan.up.deck-.12){inside=indoors(a.walk,u,v);out.push(...heights(a.walk,u,v,open));}
      if(!inside&&feet<(isTower(b.type)?.6:1.2)&&walled(state,b)){const g=gridOf(b,STEP),f=g?.done&&footing(columnAt(g,u,v),Math.round((feet+hop)/RISE));if(f)out.push({h:f.floor*RISE,roof:f.roof>=32?Infinity:f.roof*RISE});}
      return out;
    };
    const spot=(px,py)=>stand(at,px,py,feet,hop),mark=(px,py)=>state.buildings.get(state.map.occ[Math.floor(py)*MAP_W+Math.floor(px)])||WALL;
    if(a?.plan.up)for(const [i,d] of a.walk.doors.entries()){ // a narrow door draws him to its middle
      const b=a.b,[u,v]=intoHouse(b,x,y),[p,q]=fromDoor(d,u,v),[nx,nz]=outward(d.face),[ox,oz]=outOfHouse(b,nx,nz),[cx,cz]=outOfHouse(b,0,0),wx=ox-cx,wz=oz-cz,along=dx*wx+dy*wz,go=Math.hypot(dx,dy);
      if(open(i)>.3&&Math.abs(feet-d.y)<.25&&Math.abs(p)<d.half+.12&&q<.42&&q>-d.deep-.2&&Math.abs(along)>go*.45){const k=clamp(-p,-go*.75,go*.75),sx=wz*k,sz=-wx*k;if(spot(x+sx,y+sz)){x+=sx;y+=sz;}}
    }
    const go=Math.hypot(dx,dy),to=(px,py)=>{const s=spot(px,py);return s&&{x:px,y:py,h:s.h,roof:s.roof,b:mark(px,py)};},turned=(t,k)=>to(x+(dx*Math.cos(t)-dy*Math.sin(t))*k,y+(dx*Math.sin(t)+dy*Math.cos(t))*k);
    let next=to(x+dx,y+dy);if(next)return next;
    if(go>1e-6){
      // along a wall he slides on, along a slanting one and round a drum too
      for(const [ax,ay] of [[dx,0],[0,dy]])if(Math.hypot(ax,ay)>go*.35&&(next=to(x+ax,y+ay)))return next;
      for(const t of [.5,-.5,1,-1])if(next=turned(t,.7))return next;
      // something slender, a flagpole, with free ground close behind it: round it
      if(spot(x+dx/go*.46,y+dy/go*.46))for(const t of [1.6,-1.6])if(next=turned(t,.7))return next;
      for(const [ax,ay] of [[dx,0],[0,dy]])if((ax||ay)&&(next=to(x+ax,y+ay)))return next;
    }
    const here=spot(x,y);if(here)return {x,y,h:here.h,roof:here.roof,b:mark(x,y)};
    for(let r=.04;r<.6;r+=.04)for(let k=0;k<16;k++){const px=x+Math.cos(k*Math.PI/8)*r,py=y+Math.sin(k*Math.PI/8)*r,s=spot(px,py);if(s)return {x:px,y:py,h:s.h,roof:s.roof,b:mark(px,py)};}
    const b=state.buildings.get(state.map.occ[Math.floor(y)*MAP_W+Math.floor(x)]);return b&&b.owner===PLAYER&&!b.fire&&isTower(b.type)&&!roofOf(state,b)?{x,y,h:feet,b}:null; // nothing under him any more
  }
  const WALL={type:'wall'},NOWHERE={x0:1,x1:-1,z0:1,z1:-1};
  return {
    /** Draws the surface of all rooms once, while the curtain is still down. */
    prepare(){const kit=new Kit({x0:0,x1:1,z0:0,z1:1});kit.block(.001,.001,.001,M.wood,0,-9,0,0,0,0,0);const o=new T.Mesh(kit.geometry(),surface);o.frustumCulled=false;group.add(o);first=o;},
    /** x,y: where the player stands; null when nobody looks out of a man's eyes any more. */
    frame(state,at,dt){town=state;spare=30000;
      if(first?.userData.shown){group.remove(first);first=null;}else if(first)first.userData.shown=1;
      if(state!==last){release(active);active=coming=null;last=state;}
      if(!at){if(active){release(active);active=null;}within=false;climb=null;for(const q of leaning.values()){group.remove(q.mesh);q.mesh?.geometry.dispose();}leaning.clear();return;}
      let best=null,bd=3.4,cx=Math.floor(at.x),cy=Math.floor(at.y);const seen=new Set();
      for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
        const id=state.map.occ[(cy+j)*MAP_W+cx+i];if(!id||seen.has(id))continue;seen.add(id);const b=state.buildings.get(id);if(!welcome(state,b)||!meshes(b).length)continue;
        const [x,z]=intoHouse(b,at.x,at.y);if(Math.max(Math.abs(x)-b.w/2,Math.abs(z)-b.h/2)<2.2)gridOf(b,9000);
        const plan=planAt(state,b);if(!plan)continue;if(plan.up&&Math.max(Math.abs(x)-b.w/2,Math.abs(z)-b.h/2)<1.2)roofOf(state,b,9000);if(plan.court)for(let i=0;i<6;i++)if(!gridOf(b,6000,i*LAYER,plan.court)?.done)break;
        for(const d of plan.up?.hatch?[...plan.doors,plan.up.hatch]:plan.doors){const dist=Math.hypot(x-d.x,z-d.z)-(active?.b===b?.6:0);if(dist<bd){bd=dist;best={b,plan};}}
      }
      if(active&&(!state.buildings.has(active.b.id)||!welcome(state,active.b)||planAt(state,active.b)!==active.plan)){rush=within;release(active);active=null;within=false;}
      // The next room is made ready in slices of a few frames, so that nobody notices; at once only when he stands in it already.
      if(!within&&best?.b!==active?.b){
        if(!best){release(active);active=coming=null;}
        else if(coming?.b!==best.b||coming.plan!==best.plan)coming={...best,kit:furnish(best.plan,best.b.id*7+best.b.x*13+best.b.y)};
        else if(coming.ready){release(active);active=build(coming.b,coming.plan,coming.kit);coming=null;adapt=1.5;}
        else coming.ready=coming.kit.fill(3)&&!!gridOf(best.b,9000)?.done;
        if(rush&&coming){release(active);active=build(coming.b,coming.plan,coming.kit);coming=null;}
      }else coming=null;
      rush=false;
      const a=active;if(!a)return;
      const [x,z]=intoHouse(a.b,at.x,at.y);within=indoors(a.walk,x,z)&&!(a.plan.up&&at.h>a.plan.up.deck);let opened=within;if(a.plan.up)choose(a,at.h);
      a.plan.doors.forEach((d,i)=>{
        if(d.leaf===null){opened=true;return;}
        const [u,v]=fromDoor(a.walk.doors[i],x,z),near=Math.hypot(u,v)<(a.swing[i]>0?1.35:1.05)&&(v>-.75||a.swing[i]>0)&&(!a.plan.up||Math.abs(at.h-.5-d.y0)<.5),was=a.swing[i];
        a.swing[i]=clamp(was+(near&&a.set?dt/.75:-dt/.9),0,1);if(!was&&a.swing[i]||was===1&&a.swing[i]<1)a.heard=(a.heard||0)+1;if(a.swing[i]>0)opened=true;
      });
      // Behind the closed door everything is drawn already, one thing more in every frame: so nothing is left to do when it opens.
      a.age++;if(a.age%2||within){const o=a.late.pop();if(o){o.visible=true;o.frustumCulled=false;o.onAfterRender=()=>{o.frustumCulled=true;o.onAfterRender=NOTHING;};}} // drawn once wherever he looks, so that it is ready when he turns round
      a.leaves.forEach((l,i)=>{l.pivot.visible=opened||a.age>8+i*3;});for(const l of a.leaves){const s=a.swing[l.i],e=s*s*(3-2*s);l.pivot.rotation.y=l.turn*e*(l.fresh?1.52:SWING);}
      if(within)a.set=true; // his house got a new level or a finer model while he stands in it: no wall may close round him
      if(!a.set&&a.age>4){dress(a,false);a.set=rehearse(a)||a.age>600;}dress(a,a.set);light_(a,state,dt,opened);
    },
    /** One step of the player, no longer than STRIDE. Null where the open country begins and the rules of the battle hold (woodcraft.js pace). way: how far he could go, for a ladder that he climbs of itself */
    walk(state,x,y,dx,dy,feet,hop=0,way=0){
      const on=ladderStep(state,x,y,dx,dy,feet,way);if(on)return on;
      if(aloft(state,x,y,dx,dy,feet))return high(state,x,y,dx,dy,feet,hop);
      const house=(px,py)=>{for(const [i,j] of [[0,0],[BODY,0],[-BODY,0],[0,BODY],[0,-BODY]]){const id=state.map.occ[Math.floor(py+j)*MAP_W+Math.floor(px+i)];if(id){const b=state.buildings.get(id);if(b&&!SHUT.has(b.type))return b;}}return null;};
      const b=house(x+dx,y+dy)||house(x,y);if(!b||!welcome(state,b)&&!(walled(state,b)&&meshes(b).length))return null;
      const a=active?.b===b?active:null,g=gridOf(b,STEP);if(!g?.done)return {x,y,h:feet,b};
      const open=i=>a.swing[i];
      const spot=(px,py,from=false)=>{                                     // the height of the ground there, or null
        const [u,v]=intoHouse(b,px,py);
        if(a){
          if(indoors(a.walk,u,v)||a.walk.doors.some((d,i)=>{const [p,q]=fromDoor(d,u,v);return Math.abs(p)<d.half&&q>-.02&&q<.2&&open(i)>.55;})){
            if(!roomFree(a.walk,u,v,open))return null;let h=a.walk.floor;const gate=inRoom(a.walk.room,u,v,-.02)?null:a.walk.doors.find(d=>{const [p,q]=fromDoor(d,u,v);return Math.abs(p)<=d.half&&q<.2;});for(const r of a.kit.raised)if(u>r.x0&&u<r.x1&&v>r.z0&&v<r.z1)h+=r.h*clamp((r.z1-v)/.12,0,1);return {h,roof:gate?gate.roof:a.walk.floor+a.plan.h};
          }
        }
        for(const [i,j] of [[BODY,0],[-BODY,0],[0,BODY],[0,-BODY]]){const tx=Math.floor(px+i),ty=Math.floor(py+j),id=state.map.occ[ty*MAP_W+tx];if(id&&id!==b.id||!id&&!clear(state,tx,ty))return null;}
        const s=standing(g,u,v,feet+hop);return s&&(from||standing(g,u,v,s.floor))?{h:s.floor,roof:s.roof}:null; // only where he can also stay: else he would be put out again, perhaps beyond a wall
      };
      // a narrow door draws him to its middle
      if(a)for(const [i,d] of a.walk.doors.entries()){
        const [u,v]=intoHouse(b,x,y),[p,q]=fromDoor(d,u,v),[nx,nz]=outward(d.face),[ox,oz]=outOfHouse(b,nx,nz),[cx,cz]=outOfHouse(b,0,0),wx=ox-cx,wz=oz-cz,along=dx*wx+dy*wz,go=Math.hypot(dx,dy);
        if(open(i)>.3&&Math.abs(p)<d.half+.12&&q<.42&&q>-d.deep-.2&&Math.abs(along)>go*.45){const k=clamp(-p,-go*.75,go*.75),sx=wz*k,sz=-wx*k;if(spot(x+sx,y+sz)){x+=sx;y+=sz;}}
      }
      for(const [px,py] of [[x+dx,y+dy],[x+dx,y],[x,y+dy]]){if(px===x&&py===y)continue;const s=spot(px,py);if(s)return {x:px,y:py,h:s.h,roof:s.roof,b};}
      const here=spot(x,y,true);if(here)return {x,y,h:here.h,roof:here.roof,b};
      // something has been set down where he stands: out by the nearest way
      for(let r=.08;r<2.4;r+=.08)for(let k=0;k<16;k++){const px=x+Math.cos(k*Math.PI/8)*r,py=y+Math.sin(k*Math.PI/8)*r;if(!house(px,py)&&clear(state,Math.floor(px),Math.floor(py))||house(px,py)===b&&spot(px,py))return {x:px,y:py,h:feet,b};}
      return {x,y,h:feet,b};
    },
    /** Is this place on the plot of a building one may enter? */
    plot(state,x,y){const b=state.buildings.get(state.map.occ[Math.floor(y)*MAP_W+Math.floor(x)]);return welcome(state,b)?b:null;},
    /** Is he on a ladder, and is there anything of a wall or tower near him to show? */
    get climbing(){return !!climb;},handy,
    /** He takes hold of the ladder within his reach and climbs to its other end of itself; on the way he turns back. */
    ride(state,x,y,feet,yaw){
      const h=handy(state,x,y,feet,yaw);if(!h)return false;rest=false;if(h.on){climb.auto=climb.auto?-climb.auto:climb.last||1;return true;}
      const q=onLadder(h.p,h.at);climb={p:h.p,s:h.at,dx:x-q.x,dy:y-q.y,b:h.p.b||null,auto:h.way};return true;
    },laddersAt:(state,x,y)=>{for(const b of near(state,x,y,5))laddersAt(state,b);for(const [id,q] of leaning)if(!state.buildings.has(id)||Math.hypot(q.b.x-x,q.b.y-y)>9){group.remove(q.mesh);q.mesh?.geometry.dispose();leaning.delete(id);}},planAt,
    /** He is where nothing of the land outside is seen but the light in the windows: upstairs, or behind closed doors. */
    get sealed(){const a=active;return !!(within&&a&&(a.storey>0&&!a.plan.tower||a.plan.doors.every((d,i)=>d.leaf!==null&&a.swing[i]<.02)));},
    get within(){return within?active:null;},get active(){return active;},
    /** How often a door has begun to move since one asked last. */
    doors(){const n=active?.heard||0;if(active)active.heard=0;return n;},
    get fill(){return within?active.reckoned:null;},
    clear(){release(active);active=null;within=false;climb=null;},group,
  };
}
