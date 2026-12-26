// What is ordered at the siege workshop, seen growing in its lane (tools/civic/siegeworks.py): sills and wheels first, then the frame,
// then what hangs on it, each lot of timbers lowered into place. The game knows only an order and how long its crew has worked on it
// (siegeBuilds in military.js); the crew is drawn beside the engine here, and the finished engine rolls out from where it was built.
import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { snapshot } from './engine-parts.js';
import { UNITS } from './defs.js';
import { siegeBuilds, SIEGE_BUILD_T } from './military.js';

export const LANE={x:-.63,z:.5};           // the middle of the engine, in tiles from the middle of the plot; it faces the street
export const LOTS=26;
const SCALE=1.3,FLOOR=.012;                // units are drawn this much larger than life (US in render.js)
const smooth=x=>x*x*(3-2*x),unit=x=>Math.max(0,Math.min(1,x));

// Cut a finished engine into its separate timbers and put them in the order in which they are raised. Returns the same
// triangles in that order, and where in the index each lot begins; lots.at(-1) is the end.
export function assembly(geo,count=LOTS){
  const p=geo.attributes.position,index=geo.index?.array||Uint32Array.from({length:p.count},(_,i)=>i),n=p.count;
  const parent=Uint32Array.from({length:n},(_,i)=>i),root=i=>{while(parent[i]!==i)i=parent[i]=parent[parent[i]];return i;};
  const at=new Map();                      // corners that lie on one another belong to one piece, also across a seam of the texture
  for(let i=0;i<n;i++){
    const key=Math.round(p.getX(i)*2e4)+','+Math.round(p.getY(i)*2e4)+','+Math.round(p.getZ(i)*2e4),first=at.get(key);
    if(first===undefined)at.set(key,i);else parent[root(i)]=root(first);
  }
  for(let i=0;i<index.length;i+=3){parent[root(index[i])]=root(index[i+1]);parent[root(index[i+1])]=root(index[i+2]);}
  const pieces=new Map();
  for(let i=0;i<index.length;i+=3){
    const r=root(index[i]);let q=pieces.get(r);
    if(!q)pieces.set(r,q={low:Infinity,high:-Infinity,x:p.getX(index[i]),faces:[]});
    for(let k=0;k<3;k++){const y=p.getY(index[i+k]);if(y<q.low)q.low=y;if(y>q.high)q.high=y;}
    q.faces.push(i);
  }
  const order=[...pieces.values()].sort((a,b)=>a.low*.7+a.high*.3-b.low*.7-b.high*.3||a.x-b.x);
  const out=new Uint32Array(index.length),lots=[0];let o=0;
  order.forEach((q,i)=>{
    for(const f of q.faces){out[o++]=index[f];out[o++]=index[f+1];out[o++]=index[f+2];}
    if(i+1>=order.length*lots.length/count)lots.push(o);
  });
  const sorted=new BufferGeometry();
  for(const name in geo.attributes)sorted.setAttribute(name,geo.attributes[name]);
  sorted.setIndex(new BufferAttribute(out,1));sorted.computeBoundingSphere();
  return {geo:sorted,lots,pieces:order.length};
}
// Seconds of work done: how many lots stand, and how far above its place the next one hangs (1 to 0).
export function raised(t,lots=LOTS){
  const k=unit(t/SIEGE_BUILD_T)*lots,done=Math.min(lots,Math.floor(k+1e-9));
  return {done,hang:done<lots?1-smooth(unit((k-done)*1.35)):0};
}

const turned=(b,x,z,out)=>{
  const a=(b.rot||0)*Math.PI/2,c=Math.cos(a),n=Math.sin(a);
  out.x=b.x+b.w/2+x*c+z*n;out.y=b.y+b.h/2-x*n+z*c;return a;
};
export function lanePlace(b,out){out.dir=Math.PI/2-turned(b,LANE.x,LANE.z,out);return out;}
// Half the width of each engine and how far it reaches toward the street, in tiles as drawn; then where its crew works, from the
// east side round the front to the west. The great beam lies close on the east, so beside a wide engine nobody stands there.
const REACH={ram:[.70,.84],catapult:[.46,.64],siegetower:[.81,.86],trebuchet:[.56,.89]};
const east=(w,f,z)=>[w+.17,z-LANE.z,Math.PI],west=(w,f,z)=>[-w-.17,z-LANE.z,0],front=x=>(w,f)=>[x,f+.19,-Math.PI/2];
const CREW={2:[(w,f)=>east(w,f,.75),(w,f)=>west(w,f,.6)],3:[(w,f)=>east(w,f,.8),front(-.1),(w,f)=>west(w,f,.45)],
  4:[front(.38),front(-.34),(w,f)=>west(w,f,.95),(w,f)=>west(w,f,.2)]};
export function crewPlace(b,kind,i,out){
  const list=REACH[kind]&&CREW[kind==='catapult'?2:kind==='trebuchet'?3:4];
  if(!list?.[i])return false;
  const [x,z,dir]=list[i](...REACH[kind]);
  out.dir=dir-turned(b,LANE.x+x,LANE.z+z,out);
  return true;
}
// The order being worked on in this yard. Others wait their turn unseen.
export const inHand=(state,id)=>siegeBuilds(state,id)[0];
export const underWay=job=>!!job&&job.t>0;
// Whether an engine still stands so close before the lane that its crew, who walk behind it, are in there.
export function laneTaken(state,b){
  const at=lanePlace(b,{}),c=Math.cos(at.dir),n=Math.sin(at.dir);
  for(const u of state.units.values()){
    if(!UNITS[u.kind]?.siege)continue;
    const dx=u.x-at.x,dy=u.y-at.y,ahead=dx*c+dy*n;
    if(ahead>-1&&ahead<2.4&&Math.abs(dy*c-dx*n)<1.2)return true;
  }
  return false;
}

export function engineYards(scene,{model,want,side}){
  const yards=new Map(),cut=new Map(),here={};
  const plan=kind=>{
    if(cut.has(kind))return cut.get(kind);
    const gear=model(kind)?.gear;if(!gear)return want(kind),null;
    const a=assembly(snapshot(gear,1));cut.set(kind,a);return a;
  };
  const view=(plan,mat)=>{                 // its own range of the shared corners
    const g=new BufferGeometry();for(const n in plan.geo.attributes)g.setAttribute(n,plan.geo.attributes[n]);
    g.setIndex(plan.geo.index);g.boundingSphere=plan.geo.boundingSphere;
    const m=new Mesh(g,mat);m.castShadow=m.receiveShadow=true;m.scale.setScalar(SCALE);return m;
  };
  const clear=(id,y)=>{for(const m of [y.body,y.next]){scene.remove(m);m.geometry.dispose();}yards.delete(id);};
  return {
    yards,
    // Where a crewman of an engine is drawn while he works on it.
    place(state,u,out){
      const job=siegeBuilds(state).find(j=>j.id===u.sj),b=job&&state.buildings.get(job.ws);
      return !!b&&inHand(state,b.id)===job&&crewPlace(b,job.kind,job.crew.indexOf(u.id),out);
    },
    // A new engine: is it one of ours? Then it starts in the lane it was built in and rolls to where the game has put it.
    launch(state,u,r){
      for(const y of yards.values()){
        const b=y.b;if(y.kind!==u.kind||b.owner!==u.owner||y.t<SIEGE_BUILD_T*.8||siegeBuilds(state).some(j=>j.id===y.job))continue;
        const a=(b.rot||0)*Math.PI/2,dx=u.x-b.x-b.w/2,dy=u.y-b.y-b.h/2;
        if(dx*Math.sin(a)+dy*Math.cos(a)<b.h/2)continue;   // it came out at the back: no way through the house
        lanePlace(b,here);r.x=here.x;r.y=here.y;r.ox=here.x-u.x;r.oy=here.y-u.y;r.dir=here.dir;r.rolls=true;
        return true;
      }
      return false;
    },
    // After the units, so that launch still finds the yard its engine has just left.
    frame(state,onSeat){
      for(const [id,y] of yards)if(state.buildings.get(id)!==y.b||inHand(state,id)?.id!==y.job)clear(id,y);
      for(const job of siegeBuilds(state)){
        const b=state.buildings.get(job.ws);if(!b||inHand(state,b.id)!==job)continue;
        const p=plan(job.kind);if(!p||!underWay(job))continue;
        let y=yards.get(b.id);
        if(!y){
          const mat=model(job.kind).gear.mat[side(b.owner)];
          y={b,kind:job.kind,job:job.id,body:view(p,mat),next:view(p,mat)};yards.set(b.id,y);
          lanePlace(b,here);for(const m of [y.body,y.next]){m.position.set(here.x,FLOOR,here.y);m.rotation.y=-here.dir;scene.add(m);}
        }
        y.t=job.t;
        const {done,hang}=raised(job.t,p.lots.length-1);
        y.body.geometry.setDrawRange(0,p.lots[done]);y.body.visible=done>0;
        y.next.visible=done<p.lots.length-1;
        if(y.next.visible){y.next.geometry.setDrawRange(p.lots[done],p.lots[done+1]-p.lots[done]);y.next.position.y=FLOOR+.34*hang;}
        // A timber touches down just before the next one starts. Accent every
        // fourth landing, skipping any that happened before this view loaded.
        const seated=done+(y.next.visible&&hang===0?1:0);
        if(y.seated!==undefined&&Math.floor(seated/4)>Math.floor(y.seated/4))
          onSeat?.(y.body.position.x,y.body.position.z);
        y.seated=seated;
      }
    },
  };
}
