import { dynasticPier } from './regalia.js';
import { houseId } from './civilizations.js';
import { fountainMaterial, fountainGeometry, civicWater } from './render-fountain.js';
import { construction } from './street-life.js';
import { masonryMaterial } from './building-detail.js';
import { shelterBake } from './occlusion.js';
import * as THREE from 'three';
import { merge, BUILDING_H } from './render-models.js';
import { BUILDINGS, MAP_W, MAP_H } from './defs.js';
import { CONDUITS, DEPOTS, tankCapacity } from './water.js';
import { stageOf } from './town.js';
import { tileHash } from './core.js';
import { paving, kerb, pier, span, chute, stopEnd, reservoir, frontage, gardenPot, shadeCanopy, finial, stanchion } from './architecture.js';

const TURN = Math.PI / 2;
const DIRECTIONS = [[1,0,0], [0,-1,TURN], [-1,0,2*TURN], [0,1,-TURN]];
const at = (s, x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H ? s.buildings.get(s.map.occ[y * MAP_W + x]) : null;
const make = { paving, kerb, pier, span, chute, stopEnd, reservoir, frontage, gardenPot, shadeCanopy, finial, stanchion,
  plantedPot:lo=>gardenPot(lo,false),
  samanid:lo=>dynasticPier('samanid',lo),seljuk:lo=>dynasticPier('seljuk',lo),timurid:lo=>dynasticPier('timurid',lo),
  balustrade: lo => frontage(lo,true), pavilion: lo => shadeCanopy(lo,true), turret: lo => finial(lo,true) };
export function createCivicView(scene, ChunkInst, clock) {
  const pools = new Map(), surfaces = masonryMaterial();
  let greenery;
  const water = civicWater(clock,false), waters={water,basin:civicWater(clock,true),jet:fountainMaterial(clock)};
  function surface(parts) {
    const geo = merge(parts), a = geo.attributes;
    const mask = shelterBake(a.position.array, a.normal.array, Uint32Array.from({ length:a.position.count }, (_,i)=>i));
    geo.setAttribute('_shelter', new THREE.BufferAttribute(Float32Array.from(mask, x=>x/255), 1));
    return geo;
  }
  function pool(key) {
    if (pools.has(key)) return pools.get(key);
    const wet = !!waters[key];
    const geo = key==='jet'?fountainGeometry():wet ? new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2) : surface(make[key](false));
    const set = new ChunkInst(scene, geo, wet ? waters[key] : surfaces, 32, {
      cast: !wet && key !== 'paving' && key !== 'kerb', receive: true,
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
    const x = b.x + .5, z = b.y + .5;
    let h = 0, v = 0;
    for (const [dx,dz,yaw] of DIRECTIONS) {
      const o = at(s,b.x+dx,b.y+dz);
      const connected = o?.owner === b.owner && (o.type === 'road' || o.bridge || DEPOTS.has(o.type) || BUILDINGS[o.type].workers);
      if (!connected) put('kerb',x,0,z,yaw);
      else if (dx) h++; else v++;
    }
    put('paving',x,0,z,(h > v ? TURN : 0) + (tileHash(b.x,b.y) > .5 ? Math.PI : 0));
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
    if (b.type === 'keep' && b.ark) return; // the citadel model is complete: dressing on the keep's 3x3 would stand in its courtyard
    const x = b.x + b.w / 2, z = b.y + b.h / 2, def = BUILDINGS[b.type];
    const fort = def.cat === 'castle', commerce = def.workers || def.cat === 'industry' || b.type === 'market';
    const yaw = (b.rot || 0) * TURN;
    const co = Math.cos(yaw), si = Math.sin(yaw);
    const w = b.w - .14, d = b.h - .14;
    const side = (name,u,y,v,dir=0,sx=1,sy=1,sz=1) => put(name,x+u*co+v*si,y,z+v*co-u*si,yaw+dir,sx,sy,sz);
    const decorated=house!=='oasis' && work>=1 &&
      ['keep','stables','barracks','market','university','observatory','hovel','mercpost'].includes(b.type);
    if(decorated){
      const size=b.type==='keep'?1.05:b.type==='hovel'?.64:.84;
      const inset=b.type==='keep' && !b.ark?.22:.092;
      for(const u of [-1,1])side(house,u*(w/2-inset),0,d/2-inset*.48,0,size,size*(1+(stage-1)*.116),size);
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
        const piece = fort ? 'turret' : commerce ? 'gardenPot' : 'finial';
        if(!decorated)side(piece, u*(w/2-.066),0,d/2-.068);
        if (stage === 3) {
          side(fort ? 'turret' : 'finial', u*(w/2-.066),0,-d/2+.065,0,1,1.25,1);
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
    if (b.type === 'hovel' && b.wealth >= 56) {
      for (const u of [-1,1]) side('gardenPot',u*.61,0,.896,0,.79,1.03,.79);
    }
    if (b.development || work<1) {
      const layers = Math.ceil(Math.min(3,BUILDING_H[b.type] || 1.4) * (.44 + .55*(work<1?work:b.development.work/b.development.seconds)));
      for (let i=0;i<b.w;i++) for (let k=0;k<layers;k++) {
        side('stanchion', i-(b.w-1)*.5,k*.99,d*.5+.054);
      }
    }
  }
  let previous, nav = -1;
  function rebuild(s) {
    greenery?.begin();
    for (const set of pools.values()) set.begin();
    for (const b of s.buildings.values()) {
      if (b.type === 'road') road(s,b);
      else if (b.type === 'aqueduct') aqueduct(s,b);
      else if (b.type === 'reservoir') {
        const x = b.x + 1, z = b.y + 1;
        put('reservoir',x,0,z);
        if (b.stored > 0) {
          const y=.49+.237*Math.min(1,b.stored/tankCapacity(b)), h=.862-y;
          const horizontal=Math.sqrt(h/.23);
          put('basin',x,y,z,0,1.49,1,1.49);
          for(const [dx,dz,yaw] of DIRECTIONS)
            put('jet',x+dx*.158,y,z+dz*.158,yaw,horizontal,h,1);
        }
      }
      const progress=construction(b,s.time);
      const house=houseId(s.lords?.[b.owner]?.house);
      if (b.w >= 2 && (house!=='oasis' || stageOf(b) > 1 || b.development || b.wealth >= 56 || progress<1))
        fittings(b,stageOf(b),progress,house);
    }
    for (const set of pools.values()) set.end();
    greenery?.end();
    previous = s; nav = s.navVersion;
  }
  function frame(s, records, eye, range) {
    let dirty = previous !== s || nav !== s.navVersion;
    for (const rec of records.values()) {
      const b = rec.b;
      if (b.w === 1 && b.type !== 'aqueduct') continue;
      const signature = Math.floor(construction(b,s.time)*4)*32768 + (b.type === 'aqueduct' && b.pressure > 0 ? 1 : 0) + (b.wealth >= 56 ? 2 : 0)
        + 4*stageOf(b) + (b.development ? 16*(1+Math.floor(b.development.work/b.development.seconds*4)) : 0)
        + (b.type === 'reservoir' ? Math.ceil((b.stored||0)*2) * 128 : 0);
      if (rec.civic !== signature) { rec.civic = signature; dirty = true; }
    }
    if (dirty) rebuild(s);
    for (const set of pools.values()) set.lodPick(eye,range);
  }
  return {frame,pools,surfaces,water,
    setPlanters(plants){greenery=plants;previous=null;},
    get greenery(){return greenery;},
    get meshes(){return [...pools.values()].flatMap(set=>set.meshes).concat(greenery?.meshes||[]);}
  };
}
