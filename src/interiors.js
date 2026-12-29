// Walking in and out of the buildings in the first person. Near a door of one's own town the room behind it is put together
// (interior-rooms.js), the hole of the door is cut into the building (interior-light.js) and the door itself, taken from the same model,
// swings open for whoever comes close. Yards are walked as well: what stands in the way there is read from the model (house-walk.js).
// One room is open at a time. The battle knows nothing of all this: for it the man waits before the house (woodcraft.js through).
import * as T from 'three';
import { MAP_W, PLAYER } from './defs.js';
import { tileCost } from './core.js';
import { Kit, M } from './interior-kit.js';
import { BUILDING_H, crownModel } from './dimensions.js';
import { daylight } from './light-field.js';
import { construction } from './street-life.js';
import { PLANS, walkPlan } from './interior-plans.js';
import { furnish } from './interior-rooms.js';
import { BOXES, DOORS, LAMPS, OPENINGS, bareOf, indoors as inRoomLight, leafOf, room as light, roomMaterial, shellOf } from './interior-light.js';
import { BODY, RISE, columnsOf, fromDoor, inRoom, indoors, intoHouse, outOfHouse, outward, roomFree, standing } from './house-walk.js';

const TURN=Math.PI/2,SHUT=new Set(['wall','palisade','canal','road','aqueduct','reservoir','stairs','pitch','gatehouse','greatgate','tower','watchtower','bastion','bridge','stockpile']);
const V=(x,y,z)=>new T.Vector3(x,y,z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),SWING=1.75,clear=(state,x,y)=>tileCost(state,x,y,PLAYER)>0;
/** May the player set foot on the plot of this building? */
export const welcome=(state,b)=>!!b&&b.owner===PLAYER&&!SHUT.has(b.type)&&!b.fire&&construction(b,state.time)>=1;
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

export function createInteriors({renderer,scene,camera,records,crowns,sun,sky,assets,loadRelic}){
  const surface=roomMaterial(),grids=new WeakMap(),group=new T.Group();group.name='interior';scene.add(group);
  let active=null,within=false,first=null,adapt=1,last=null;
  const smooth=besides(renderer);
  const swap=new Map();                                                    // mesh -> the surface it had
  const m4=new T.Matrix4(),m3=new T.Matrix3(),v3=V(0,0,0);

  // ---------- the ground plan of a building ----------
  const meshes=b=>{const rec=records.get(b.id);return rec?.mesh&&rec.real?[rec.mesh,...crowns.of(b)]:[];};
  function gridOf(b,limit=0){                                               // read a slice a frame, so that nobody notices
    const list=meshes(b);if(!list.length)return null;
    const key=list[0].geometry.userData.whole||list[0].geometry,name=(crownModel(b)||'')+b.w+'x'+b.h;let by=grids.get(key);if(!by)grids.set(key,by={});
    let g=by[name];
    if(!g){g=by[name]={bits:new Uint32Array(Math.ceil(b.w/.04)*Math.ceil(b.h/.04)),nx:Math.ceil(b.w/.04),nz:Math.ceil(b.h/.04),w:b.w,h:b.h,work:list.map(m=>({geo:m.geometry,at:0})),done:false};}
    let left=limit||Infinity;
    while(g.work.length&&left>0){
      const q=g.work[0],P=q.geo.attributes.position,I=q.geo.index,n=I?I.count:P.count,to=Math.min(n,q.at+Math.min(left,1e7)*3);
      let pos=q.pos;if(!pos){if(P.isInterleavedBufferAttribute||P.normalized){pos=new Float32Array(P.count*3);for(let i=0;i<P.count;i++){pos[i*3]=P.getX(i);pos[i*3+1]=P.getY(i);pos[i*3+2]=P.getZ(i);}}else pos=P.array;q.pos=pos;}
      const part=I?I.array.subarray(q.at,to):Uint32Array.from({length:to-q.at},(_,i)=>q.at+i);
      columnsOf(pos,part,b.w,b.h,g);left-=(to-q.at)/3;q.at=to;if(to>=n)g.work.shift();
    }
    g.done=!g.work.length;return g;
  }
  // ---------- the room ----------
  function leafGeometry(geo,d,side){                                        // the triangles that reach into the hole of the door
    const P=geo.attributes.position,I=geo.index,n=I?I.count:P.count,keep=[],s=d.face===2?-1:1,x0=side>0?d.x-.003:d.x-d.half-.01,x1=side<0?d.x+.003:d.x+d.half+.01,y0=d.y0-.01,y1=d.y1+.01,deep=.14+Math.abs(d.z-d.leaf);
    const out=(get,a,b,c,lo,hi)=>{const p=P[get](a),q=P[get](b),r=P[get](c);return p<lo&&q<lo&&r<lo||p>hi&&q>hi&&r>hi;},z0=s>0?d.z-deep:d.z-.03,z1=s>0?d.z+.03:d.z+deep;
    for(let t=0;t<n;t+=3){const a=I?I.getX(t):t,b=I?I.getX(t+1):t+1,c=I?I.getX(t+2):t+2;if(!out('getX',a,b,c,x0,x1)&&!out('getY',a,b,c,y0,y1)&&!out('getZ',a,b,c,z0,z1))keep.push(a,b,c);}
    if(!keep.length)return null;const g=new T.BufferGeometry();for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);g.setIndex(keep);g.boundingSphere=geo.boundingSphere;g.boundingBox=geo.boundingBox;return g;
  }
  function build(b,plan){
    const kit=furnish(plan,b.id*7+b.x*13+b.y),root=new T.Group(),mesh=new T.Mesh(kit.geometry(),surface),a={b,plan,kit,root,mesh,walk:walkPlan(plan),leaves:[],swing:plan.doors.map(d=>d.leaf===null?1:0),late:[],age:0,trials:new Map(),set:false,gone:false,shade:new Map()};
    root.position.set(b.x+b.w/2,0,b.y+b.h/2);root.rotation.y=(b.rot||0)*TURN;mesh.matrixAutoUpdate=false;mesh.renderOrder=-10;root.add(mesh);
    const floor=kit.floorAt,body=k=>k.boxes.filter(q=>q[1]<floor+.46&&q[4]>floor+.055&&q[3]-q[0]>.004&&q[5]-q[2]>.004).map(q=>[q[0],q[2],q[3],q[5]]);
    a.walk.boxes=body(kit);a.walk.floor=floor;
    const doors=plan.doors.map(d=>{const [nx,nz]=outward(d.face);return {at:[d.x,(d.y0+d.y1)/2,d.z],way:[nx,0,nz],hu:d.half,hv:(d.y1-d.y0)/2,shape:d.arch?1:0,open:0,door:d};});
    a.openings=[...doors,...kit.openings.map(o=>({...o,open:1}))].slice(0,OPENINGS);a.doors=doors;
    // the brightest lamps light the room; of the boxes the largest throw shadows
    a.lamps=[...kit.lamps].sort((p,q)=>q.power-p.power).slice(0,LAMPS);a.shadows=[...kit.boxes].sort((p,q)=>(q[3]-q[0])*(q[4]-q[1])*(q[5]-q[2])-(p[3]-p[0])*(p[4]-p[1])*(p[5]-p[2])).slice(0,BOXES);
    a.size=[plan.room[1]-plan.room[0],plan.h,plan.room[3]-plan.room[2]];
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
      if(d.leaf===null)return;const s=d.face===2?-1:1;
      for(const side of d.pair?[-1,1]:[0]){
        const hinge=side>0?d.x+d.half:d.x-d.half,pivot=new T.Group(),z=d.leaf;pivot.position.set(hinge,0,z);let leaf;
        if(d.fresh){
          leaf=new T.Mesh(boards(d,side),surface);
        }else{
          const geo=leafGeometry(rec.mesh.geometry,d,side);const extra=crowns.of(b).map(c=>leafGeometry(c.geometry,d,side));
          leaf=new T.Group();[[geo,rec.mesh],...extra.map((g,j)=>[g,crowns.of(b)[j]])].forEach(([g,own])=>{if(!g)return;const o=new T.Mesh(g,null);o.position.set(-hinge,0,-z);o.receiveShadow=true;o.userData.own=own;o.userData.side=side;leaf.add(o);});
          const back=new T.Mesh(boards(d,side,-.016),surface);back.scale.z=.6;leaf.add(back);
        }
        pivot.add(leaf);root.add(pivot);a.leaves.push({i,pivot,leaf,turn:(side>0?-1:1)*s,fresh:!!d.fresh});
      }
    });
    group.add(root);return a;
  }
  // Boards on battens, as every carpenter of the town makes them. Hinge at 0, the leaf runs towards the middle of the door.
  function boards(d,side,back=0){
    const kit=new Kit({x0:0,x1:1,z0:0,z1:1},d.x*97+7),w=side?d.half:d.half*2,h=d.y1-d.y0,dir=side>0?-1:1,n=Math.max(2,Math.round(w/.045)),r=d.half;
    for(let i=0;i<n;i++){const u=(i+.5)*w/n,x=side?(side>0?d.half-u:-d.half+u):-d.half+u,top=d.arch?h-r+Math.sqrt(Math.max(0,r*r-Math.min(r*.97,Math.abs(x)+w/n*.5)**2)):h;kit.block(w/n-.002,top-.006,.014,M.wood,dir*u,d.y0+.003,back);}
    for(const y of [.18,.72])kit.block(w-.012,.030,.012,M.darkLie,dir*w/2,d.y0+h*y,back-.012);kit.block(.012,.05,.016,M.iron,dir*(w-.025),d.y0+h*.45,back-.014);
    return kit.geometry();
  }
  // The wall with the hole is drawn over the whole wall until it is ready; only then does it take its place, and only then does the door open.
  function rehearse(a){
    if(!smooth)return true;let all=true;
    for(const mesh of meshes(a.b)){
      const m=bareOf(mesh.material);if(Array.isArray(m)||!m?.isNodeMaterial||m.transparent)continue;const s=patient(shellOf(m));let t=a.trials.get(mesh);
      if(!t){t=new T.Mesh(mesh.geometry,s);t.name='trial';t.matrixAutoUpdate=false;t.receiveShadow=mesh.receiveShadow;t.renderOrder=mesh.renderOrder;group.add(t);a.trials.set(mesh,t);}
      if(t.geometry!==mesh.geometry)t.geometry=mesh.geometry;if(t.material!==s)t.material=s;mesh.updateWorldMatrix(true,false);t.matrix.copy(mesh.matrixWorld);
      if(!ready(s))all=false;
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
    for(const mesh of meshes(a.b)){
      const m=mesh.material;
      if(cut){if(Array.isArray(m)||!m?.isNodeMaterial||m.transparent||bareOf(m)!==m)continue;swap.set(mesh,m);mesh.material=shellOf(m);}
      else if(bareOf(m)!==m){mesh.material=bareOf(m);swap.delete(mesh);}
    }
    for(const l of a.leaves)if(!l.fresh)for(const o of l.leaf.children)if(o.userData.own){const own=bareOf(Array.isArray(o.userData.own.material)?o.userData.own.material[0]:o.userData.own.material);if(o.userData.of!==own){o.userData.of=own;o.material=patient(leafOf(own,o.userData.side));}}
  }
  // ---------- how much of the sun reaches an opening ----------
  function shade(a,o,way,state){
    let y=o.at[1],x=o.at[0]+o.way[0]*.05,z=o.at[2]+o.way[2]*.05;const g=gridOf(a.b),b=a.b;if(way[1]<.02)return 0;let open=1;
    if(o.shape===3)return 1;
    for(let t=.04;t<7&&y<3.2;t+=.05){
      const px=x+way[0]*t,pz=z+way[2]*t;y=o.at[1]+way[1]*t;const inside=Math.abs(px)<b.w/2&&Math.abs(pz)<b.h/2;
      if(inside){if(o.door&&y<RISE*31&&t>.12){const i=Math.floor((px+b.w/2)/.04),j=Math.floor((pz+b.h/2)/.04);if(g.bits[j*g.nx+i]>>>Math.floor(y/RISE)&1)open-=.34;}}
      else{const [wx,wy]=outOfHouse(b,px,pz),c=state.buildings.get(state.map.occ[Math.floor(wy)*MAP_W+Math.floor(wx)]);if(c&&c.id!==b.id&&(BUILDING_H[c.type]||1)*.8>y)return 0;}
      if(open<=0)return 0;
    }
    return open;
  }
  // ---------- every frame ----------
  function light_(a,state,dt,opened){
    const b=a.b,[ex,ez]=intoHouse(b,camera.position.x,camera.position.z),R=light;a.root.updateMatrixWorld(true);
    m4.copy(a.root.matrixWorld).invert();R.into.value.copy(m4);R.turn.value.setFromMatrix4(m4);R.eye.value.set(ex,camera.position.y,ez);
    const L=sun(),way=v3.copy(L.position).sub(L.target.position).normalize().applyMatrix3(R.turn.value).toArray();
    const beam=[L.color.r,L.color.g,L.color.b].map(c=>c*L.intensity),skyline=[sky.color.r,sky.color.g,sky.color.b].map(c=>c*sky.intensity*1.5);
    const key=way.map(v=>v.toFixed(2)).join();if(a.sunKey!==key){a.sunKey=key;for(const o of a.openings)a.shade.set(o,shade(a,o,way,state));}
    a.doors.forEach((o,i)=>{const d=o.door;o.open=d.leaf===null?1:a.swing[i];});
    const burn=1-.65*daylight.value,lamps=a.lamps.map(l=>({...l,colour:l.colour.map(c=>c*burn)}));
    const r=reckon({openings:a.openings,lamps,size:a.size},{sunWay:way,sun:beam,sky:skyline,shade:o=>a.shade.get(o)});
    const [x0,x1,z0,z1]=a.plan.room;R.low.value.set(x0,a.kit.floorAt,z0);R.high.value.set(x1,a.kit.high,z1);R.inside.value=within?1:0;R.doors.value=Math.min(DOORS,a.doors.length);R.openings.value=a.openings.length;
    a.openings.forEach((o,i)=>{const d=o.door;R.at.array[i].set(...o.at,o.hu);R.way.array[i].set(...o.way,o.hv);R.kind.array[i].set(o.shape,o.open,a.shade.get(o),d&&d.leaf!==null&&opened?Math.abs(d.z-(d.face===2?z0:z1))+.03:0);});
    R.boxes.value=a.shadows.length;a.shadows.forEach((q,i)=>{R.lo.array[i].set(q[0],q[1],q[2],0);R.hi.array[i].set(q[3],q[4],q[5],0);});
    R.lamps.value=a.lamps.length;lamps.forEach((l,i)=>{R.lamp.array[i].set(...l.at,l.size);R.glow.array[i].set(...l.colour,l.flicker);});
    const first=a.plan.doors[0];R.boards.value=Math.abs(first.z-(first.leaf??first.z))+.024;R.sun.value.fromArray(way);R.beam.value.setRGB(...beam);R.outside.value.setRGB(...r.out);R.fill.value.setRGB(...r.fill);
    const want=within?r.gain:Math.min(r.gain,1.7);adapt+=(want-adapt)*Math.min(1,dt*(want>adapt?2.2:4));R.gain.value=adapt;a.reckoned=r;
  }
  return {
    /** Draws the surface of all rooms once, while the curtain is still down. */
    prepare(){const kit=new Kit({x0:0,x1:1,z0:0,z1:1});kit.block(.001,.001,.001,M.wood,0,-9,0,0,0,0,0);const o=new T.Mesh(kit.geometry(),surface);o.frustumCulled=false;group.add(o);first=o;},
    /** x,y: where the player stands; null when nobody looks out of a man's eyes any more. */
    frame(state,at,dt){
      if(first?.userData.shown){group.remove(first);first=null;}else if(first)first.userData.shown=1;
      if(state!==last){release(active);active=null;last=state;}
      if(!at){if(active){release(active);active=null;}within=false;return;}
      let best=null,bd=3.4,cx=Math.floor(at.x),cy=Math.floor(at.y);const seen=new Set();
      for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
        const id=state.map.occ[(cy+j)*MAP_W+cx+i];if(!id||seen.has(id))continue;seen.add(id);const b=state.buildings.get(id);if(!welcome(state,b)||!meshes(b).length)continue;
        const [x,z]=intoHouse(b,at.x,at.y);if(Math.max(Math.abs(x)-b.w/2,Math.abs(z)-b.h/2)<2.2)gridOf(b,9000);
        const plan=planOf(b,records.get(id).mk);if(!plan)continue;
        for(const d of plan.doors){const dist=Math.hypot(x-d.x,z-d.z)-(active?.b===b?.6:0);if(dist<bd){bd=dist;best={b,plan};}}
      }
      if(active&&(!state.buildings.has(active.b.id)||!welcome(state,active.b)||planOf(active.b,records.get(active.b.id)?.mk)!==active.plan)){release(active);active=null;within=false;}
      if(!within&&best?.b!==active?.b){release(active);active=best?build(best.b,best.plan):null;if(active)adapt=1.5;}
      const a=active;if(!a)return;
      const [x,z]=intoHouse(a.b,at.x,at.y);within=indoors(a.walk,x,z);let opened=within;
      a.plan.doors.forEach((d,i)=>{
        if(d.leaf===null){opened=true;return;}
        const [u,v]=fromDoor(a.walk.doors[i],x,z),near=Math.hypot(u,v)<(a.swing[i]>0?1.35:1.05)&&(v>-.75||a.swing[i]>0),was=a.swing[i];
        a.swing[i]=clamp(was+(near&&a.set?dt/.75:-dt/.9),0,1);if(!was&&a.swing[i]||was===1&&a.swing[i]<1)a.heard=(a.heard||0)+1;if(a.swing[i]>0)opened=true;
      });
      // Behind the closed door everything is drawn already, one thing more in every frame: so nothing is left to do when it opens.
      a.age++;{const o=a.late.pop();if(o)o.visible=true;}if(within)while(a.late.length)a.late.pop().visible=true;a.leaves.forEach((l,i)=>{l.pivot.visible=opened||a.age>8+i*3;});for(const l of a.leaves){const s=a.swing[l.i],e=s*s*(3-2*s);l.pivot.rotation.y=l.turn*e*SWING;}
      if(!a.set&&a.age>4){dress(a,false);a.set=rehearse(a)||a.age>600;}dress(a,a.set);light_(a,state,dt,opened);
    },
    /** One step of the player. Null where the open country begins and the rules of the battle hold (woodcraft.js pace). */
    walk(state,x,y,dx,dy,feet){
      const house=(px,py)=>{for(const [i,j] of [[0,0],[BODY,0],[-BODY,0],[0,BODY],[0,-BODY]]){const id=state.map.occ[Math.floor(py+j)*MAP_W+Math.floor(px+i)];if(id){const b=state.buildings.get(id);if(b&&!SHUT.has(b.type))return b;}}return null;};
      const b=house(x+dx,y+dy)||house(x,y);if(!b||!welcome(state,b))return null;
      const a=active?.b===b?active:null,g=gridOf(b,60000);if(!g?.done)return {x,y,h:feet,b};
      const open=i=>a.swing[i];
      const spot=(px,py)=>{                                                // the height of the ground there, or null
        const [u,v]=intoHouse(b,px,py);
        if(a){
          if(indoors(a.walk,u,v)||a.walk.doors.some((d,i)=>{const [p,q]=fromDoor(d,u,v);return Math.abs(p)<d.half&&q>-.02&&q<.2&&open(i)>.55;})){
            if(!roomFree(a.walk,u,v,open))return null;let h=a.walk.floor;const gate=inRoom(a.walk.room,u,v,-.02)?null:a.walk.doors.find(d=>{const [p,q]=fromDoor(d,u,v);return Math.abs(p)<=d.half&&q<.2;});for(const r of a.kit.raised)if(u>r.x0&&u<r.x1&&v>r.z0&&v<r.z1)h+=r.h*clamp((r.z1-v)/.12,0,1);return {h,roof:gate?gate.roof:a.walk.floor+a.plan.h};
          }
        }
        for(const [i,j] of [[BODY,0],[-BODY,0],[0,BODY],[0,-BODY]]){const tx=Math.floor(px+i),ty=Math.floor(py+j),id=state.map.occ[ty*MAP_W+tx];if(id&&id!==b.id||!id&&!clear(state,tx,ty))return null;}
        const s=standing(g,u,v,feet);return s&&{h:s.floor,roof:s.roof};
      };
      // a narrow door draws him to its middle
      if(a)for(const [i,d] of a.walk.doors.entries()){
        const [u,v]=intoHouse(b,x,y),[p,q]=fromDoor(d,u,v),[nx,nz]=outward(d.face),[ox,oz]=outOfHouse(b,nx,nz),[cx,cz]=outOfHouse(b,0,0),wx=ox-cx,wz=oz-cz,along=dx*wx+dy*wz,go=Math.hypot(dx,dy);
        if(open(i)>.3&&Math.abs(p)<d.half+.12&&q<.42&&q>-d.deep-.2&&Math.abs(along)>go*.45){const k=clamp(-p,-go*.75,go*.75),sx=wz*k,sz=-wx*k;if(spot(x+sx,y+sz)){x+=sx;y+=sz;}}
      }
      for(const [px,py] of [[x+dx,y+dy],[x+dx,y],[x,y+dy]]){if(px===x&&py===y)continue;const s=spot(px,py);if(s)return {x:px,y:py,h:s.h,roof:s.roof,b};}
      const here=spot(x,y);if(here)return {x,y,h:here.h,roof:here.roof,b};
      // something has been set down where he stands: out by the nearest way
      for(let r=.08;r<2.4;r+=.08)for(let k=0;k<16;k++){const px=x+Math.cos(k*Math.PI/8)*r,py=y+Math.sin(k*Math.PI/8)*r;if(!house(px,py)&&clear(state,Math.floor(px),Math.floor(py))||house(px,py)===b&&spot(px,py))return {x:px,y:py,h:feet,b};}
      return {x,y,h:feet,b};
    },
    /** Is this place on the plot of a building one may enter? */
    plot(state,x,y){const b=state.buildings.get(state.map.occ[Math.floor(y)*MAP_W+Math.floor(x)]);return welcome(state,b)?b:null;},
    get within(){return within?active:null;},get active(){return active;},
    /** How often a door has begun to move since one asked last. */
    doors(){const n=active?.heard||0;if(active)active.heard=0;return n;},
    get fill(){return within?active.reckoned:null;},
    clear(){release(active);active=null;within=false;},group,
  };
}
