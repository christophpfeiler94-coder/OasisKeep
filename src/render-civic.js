import { isHome } from './homes.js';
import { dynasticPier } from './regalia.js';
import { houseId } from './civilizations.js';
import { createRoads } from './render-road.js';
import { float, positionWorld } from 'three/tsl';
import { fountainGeometry } from './render-fountain.js';
import { civicPreview, civicDetail } from './civic-materials.js';
import { basinSheet, basinWater, fallingWater, FLOORS } from './render-basin.js';
import { createHomePools } from './home-pools.js';
import { construction } from './street-life.js';
import { RAMPART } from './siege.js';
import { masonryMaterial } from './building-detail.js';
import { shelterBake } from './occlusion.js';
import * as THREE from 'three';
import { merge } from './render-models.js';
import { BUILDINGS, GATES, MAP_W, MAP_H } from './defs.js';
import { CONDUITS, DEPOTS, tankCapacity } from './water.js';
import { stageOf } from './town.js';
import { tileHash, rlvl } from './core.js';
import { STONEWORK, crownModel, keepModel } from './dimensions.js';
import { pier, span, chute, stopEnd, reservoir, frontage, gardenPot, shadeCanopy, finial } from './architecture.js';

const TURN = Math.PI / 2;
const DIRECTIONS = [[1,0,0], [0,-1,TURN], [-1,0,2*TURN], [0,1,-TURN]];
const at = (s, x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H ? s.buildings.get(s.map.occ[y * MAP_W + x]) : null;
const make = { pier, span, chute, stopEnd, reservoir, frontage, gardenPot, shadeCanopy,
  plantedPot:lo=>gardenPot(lo,false),
  samanid:lo=>dynasticPier('samanid',lo),seljuk:lo=>dynasticPier('seljuk',lo),
  balustrade: lo => frontage(lo,true), pavilion: lo => shadeCanopy(lo,true), turret: lo => finial(lo,true) };
export function createCivicView(scene, ChunkInst, clock) {
  const pools = new Map(), roads = createRoads(scene, ChunkInst, pools), surfaces = masonryMaterial();
  let greenery;
  const homePools = createHomePools(scene, ChunkInst, clock, pools);
  // The jets reach further the lower the water stands: x = v·t, as in render-fountain.js.
  const foot = float(.862).sub(positionWorld.y).max(.01).div(.23).sqrt().mul(.23).add(.158);
  const waters = { water:basinWater(clock,{floor:FLOORS.lime,depth:.06,shore:false}), basin:basinWater(clock,{floor:FLOORS.glazed,depth:.2,jets:{r:foot,n:4}}), jet:fallingWater(clock) };
  function surface(parts) {
    const geo = merge(parts), a = geo.attributes;
    const mask = shelterBake(a.position.array, a.normal.array, Uint32Array.from({ length:a.position.count }, (_,i)=>i));
    geo.setAttribute('_shelter', new THREE.BufferAttribute(Float32Array.from(mask, x=>x/255), 1));
    return geo;
  }
  function pool(key) {
    if (pools.has(key)) return pools.get(key);
    const wet = !!waters[key];
    if (wet) { civicPreview(); civicDetail(); }   // the floors under it
    const geo = key==='jet'?fountainGeometry():key==='basin'?basinSheet({w:1.49,d:1.49}):wet ? new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2) : surface(make[key](false));
    const set = new ChunkInst(scene, geo, wet ? waters[key] : surfaces, 32, {
      cast: !wet, receive: true,
    });
    if (!wet) set.setLod(surface(make[key](true)));
    pools.set(key, set);
    return set;
  }
  function put(key,x,y,z,yaw=0,w=1,h=1,d=1) {
    if(key==='gardenPot'&&greenery){
      key='plantedPot';
      const variation=tileHash(Math.round(x*11),Math.round(z*13));
      greenery.put(greenery.next(),x,y+.151*h,z,yaw+variation*6.28,
        w*.486,h*(.92+variation*.29),d*.486);
    }
    const pieces = pool(key);
    pieces.put(pieces.next(),x,y,z,yaw,w,h,d);
  }
  function road(s,b) {
    const joined = (dx,dz) => {
      const o = at(s,b.x+dx,b.y+dz);
      return o?.owner === b.owner && (o.type === 'road' || !!o.bridge || DEPOTS.has(o.type) || !!BUILDINGS[o.type].workers);
    };
    // The royal roads have low walls: those must also leave gates and the front doors of houses free.
    const mine = (x,y) => { const o = at(s,x,y); return o?.owner === b.owner ? o : null; };
    const way = {
      road:(x,y) => mine(x,y)?.type === 'road',
      open(x,y,dx,dz) {
        const o = mine(x+dx,y+dz); if (!o) return false;
        if (o.type === 'road' || o.bridge || GATES[o.type] || DEPOTS.has(o.type) || BUILDINGS[o.type].workers) return true;
        if (o.w < 2 || BUILDINGS[o.type].cat === 'castle') return false;
        const a = (o.rot || 0) * TURN, fx = Math.round(Math.sin(a)), fz = Math.round(Math.cos(a));
        return dx === -fx && dz === -fz && Math.abs((x+.5-o.x-o.w/2)*fz+(y+.5-o.y-o.h/2)*fx) < .9;
      },
    };
    roads.tile({x:b.x,y:b.y,linked:!!b.road,joined,way}, fine(s,b.owner));
  }
  // A royal road goes on through the gate it leads to, instead of stopping in the sand before the arch.
  function passage(s,b) {
    const level = fine(s,b.owner); if (!level) return;
    const mx = b.x + (b.w >> 1), my = b.y + (b.h >> 1), own = (x,y) => { const o = at(s,x,y); return o?.owner === b.owner ? o : null; };
    const line = (x0,y0,x1,y1) => RAMPART(own(x0,y0)) || RAMPART(own(x1,y1)), across = line(mx,b.y-1,mx,b.y+b.h) && !line(b.x-1,my,b.x+b.w,my);
    const [ux,uy] = across ? [1,0] : [0,1], n = across ? b.w : b.h, x0 = across ? b.x : mx, y0 = across ? my : b.y;     // as the gate itself stands (render.js)
    const road = (x,y) => own(x,y)?.type === 'road', ends = [[x0-ux,y0-uy],[x0+n*ux,y0+n*uy]].map(p => own(...p)).filter(o => o?.type === 'road');
    if (!ends.length) return;
    const way = { road, open:(x,y,dx,dy) => !!dx === across && (own(x+dx,y+dy) === b || road(x+dx,y+dy)) };
    for (let i = 0; i < n; i++) roads.tile({x:x0+i*ux,y:y0+i*uy,linked:ends.some(o => o.road),way,bare:true}, level);
  }
  function aqueduct(s,b) {
    const x = b.x+.5, z = b.y+.5;
    put('pier',x,0,z);
    const flowing = b.pressure > 0;
    if (flowing) put('water',x,.913,z,0,.224,1,.224);
    for (const [dx,dz,yaw] of DIRECTIONS) {
      const o = at(s,b.x+dx,b.y+dz);
      if (o?.owner !== b.owner || !CONDUITS.has(o.type) && o.type !== 'keep') {
        put('stopEnd',x,0,z,yaw);
      } else if (o.type === 'aqueduct') {
        if (dx+dz < 0) continue;
        put('span', x,0,z,yaw);
        if (flowing && o.pressure > 0) put('water',x+.5*dx,.913,z+.5*dz,yaw,.777,1,.224);
      } else {
        put('chute', x,0,z,yaw);
        if (flowing) put('water',x+.35*dx,.913,z+.35*dz,yaw,.478,1,.224);
      }
    }
  }
  function fittings(b, stage, work,house) {
    if (b.type === 'keep' && keepModel(b) !== 'keep') return; // the upper levels have models of their own, complete as they are
    if (stage > 1 && (STONEWORK.has(b.type) || crownModel(b))) return; // the Stone Mason's too, and those that wear a crown (crowns.js)
    if (isHome(b)) return; // homes show their level and their wealth themselves
    const x = b.x + b.w / 2, z = b.y + b.h / 2, def = BUILDINGS[b.type];
    const fort = def.cat === 'castle', commerce = def.workers || def.cat === 'industry' || b.type === 'market';
    const yaw = (b.rot || 0) * TURN;
    const co = Math.cos(yaw), si = Math.sin(yaw);
    const w = b.w - .14, d = b.h - .14;
    const side = (name,u,y,v,dir=0,sx=1,sy=1,sz=1) => put(name,x+u*co+v*si,y,z+v*co-u*si,yaw+dir,sx,sy,sz);
    const decorated=house!=='oasis' && work>=1 &&
      ['keep','stables','barracks','market','university','observatory','mercpost'].includes(b.type);
    if(decorated){ // the Timurids have none: their blue domed posts were not liked
      const size=b.type==='keep'?1.05:.84;
      const inset=b.type==='keep'?.22:.092;
      if(house!=='timurid')for(const u of [-1,1])side(house,u*(w/2-inset),0,d/2-inset*.48,0,size,size*(1+(stage-1)*.116),size);
    }
    if (stage > 1) {
      for (let k=0;k<4;k++) {
        const a = k * TURN, len = k % 2 ? d : w;
        const r = (k % 2 ? w : d) / 2;
        if (b.type === 'fishinghut' && k === 0) continue;
        if (b.type === 'greatgate' && k % 2 === 0) continue;
        const count = Math.ceil(len) + (k === 0 && len < 2 ? 1 : 0);
        for (let i=0;i<count;i++) {
          const u = (i - (count-1)*.5)*len/count;
          if (Math.abs(u)<.45 && (k === 0 || def.passable)) continue;
          side(fort ? 'balustrade' : 'frontage', u*Math.cos(a)+r*Math.sin(a),0,r*Math.cos(a)-u*Math.sin(a),
            a, len/count,fort ? 1.65 : def.fields ? .62 : 1,1);
        }
      }
      for (const u of [-1,1]) {
        const piece = fort ? 'turret' : 'gardenPot';
        if(!decorated)side(piece, u*(w/2-.066),0,d/2-.068);
        if (stage === 3) {
          if (fort) side('turret', u*(w/2-.066),0,-d/2+.065,0,1,1.25,1);
          if (!fort && b.type !== 'reservoir') side('gardenPot',u*(w/2-.062),0,d/2-.382);
        }
      }
      if (stage === 3 && !fort && b.type !== 'reservoir' && b.type !== 'fishinghut') {
        side(commerce ? 'shadeCanopy' : 'pavilion', 0,0,d/2-.039,0,Math.min(1.7,w*.52),b.w > 2 ? 1.35 : .94,1);
      }
      if (stage === 3 && fort) {
        for (const dir of [-TURN,TURN]) side('pavilion',Math.sign(dir)*w/2,0,0,dir,1.15,1.5,1);
      }
    }
  }
  // How finely each lord's roads are drawn. A finished study shows at the next frame, as soon as its first sheets have arrived.
  const fine = (s,owner) => { const n = rlvl(s,owner,'roads'); return n ? roads.standing(n) : 0; };
  let previous, nav = -1, laid = 0;
  function rebuild(s) {
    greenery?.begin();
    for (const set of pools.values()) set.begin();
    roads.begin();
    for (const b of s.buildings.values()) {
      if (b.type === 'road') road(s,b);
      else if (GATES[b.type]) passage(s,b);
      else if (b.type === 'aqueduct') aqueduct(s,b);
      else if (b.type === 'reservoir') {
        const x = b.x + 1, z = b.y + 1;
        put('reservoir',x,0,z);
        if (b.stored > 0) {
          const y=.49+.237*Math.min(1,b.stored/tankCapacity(b)), h=.862-y;
          const horizontal=Math.sqrt(h/.23);
          put('basin',x,y,z);
          for(const [dx,dz,yaw] of DIRECTIONS)
            put('jet',x+dx*.158,y,z+dz*.158,yaw,horizontal,h,1);
        }
      }
      const progress=construction(b,s.time);
      if (progress>=1) homePools.put(b);
      const house=houseId(s.lords?.[b.owner]?.house);
      if (b.w >= 2 && (house!=='oasis' || stageOf(b) > 1 || b.wealth >= 56))
        fittings(b,stageOf(b),progress,house);
    }
    for (const set of pools.values()) set.end();
    roads.end();
    greenery?.end();
    previous = s; nav = s.navVersion;
  }
  function frame(s, records, eye, range) {
    let dirty = previous !== s || nav !== s.navVersion, finish = 0;
    for (const owner in s.research) finish = finish * 3 + fine(s,owner);
    if (finish !== laid) { laid = finish; dirty = true; }
    for (const rec of records.values()) {
      const b = rec.b;
      if (b.w === 1 && b.type !== 'aqueduct') continue;
      const signature = (construction(b,s.time)>=1 ? 32768 : 0) + (b.type === 'aqueduct' && b.pressure > 0 ? 1 : 0) + (b.wealth >= 56 ? 2 : 0)
        + 4*stageOf(b)
        + (b.type === 'reservoir' ? Math.ceil((b.stored||0)*2) * 128 : 0);
      if (rec.civic !== signature) { rec.civic = signature; dirty = true; }
    }
    if (homePools.arrived()) dirty = true;
    if (dirty) rebuild(s);
    for (const set of pools.values()) set.lodPick(eye,range);
  }
  return {frame,pools,surfaces,water:waters.water,sharpen:roads.sharpen,
    setPlanters(plants){greenery=plants;previous=null;},
    get greenery(){return greenery;},
    get meshes(){return [...pools.values()].flatMap(set=>set.meshes).concat(greenery?.meshes||[]);}
  };
}
