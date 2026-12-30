import { isRoad } from './paving.js';
import { gatePose } from './gate-join.js';
import { isHome } from './homes.js';
import { dynasticPier } from './regalia.js';
import { houseId } from './civilizations.js';
import { createRoads } from './render-road.js';
import { civicPreview, civicDetail } from './civic-materials.js';
import { basinSheet, basinWater, fallingWater, channelSheet, spoutFall, splashSheet, splashWater, FLOORS } from './render-basin.js';
import { createHomePools } from './home-pools.js';
import { construction } from './street-life.js';
import { RAMPART } from './siege.js';
import { masonryMaterial, waterworksMaterial, waterworksStone } from './building-detail.js';
import { scanPreview, scanDetail } from './scan-library.js';
import { createLifts, clad, stoneClad } from './render-waterworks.js';
import { SETS } from './ark-marble.js';
import { cistern, fount, TANK, FOUNT } from './cistern-kit.js';
import { layWater, course, SIDES, bathFeeds } from './waterworks.js';
import { pier, richPier, span, arch1, arch2, crown, beam, stopEnd, gate, inlet, wellLift, tankLift, intake, tap, bathInFront, bathInBack, bathInSide, bathLiftFront, bathLiftBack, bathLiftSide, BATH, WATERLINE, WHEEL, LIFT, INLET, TAP, UP } from './aqueduct-kit.js';
import { BATH_FOUNT } from './bath-fount.js';
import { shelterBake } from './occlusion.js';
import * as THREE from 'three';
import { merge } from './render-models.js';
import { BUILDINGS, GATES, MAP_W, MAP_H } from './defs.js';
import { DEPOTS, tankCapacity } from './water.js';
import { stageOf } from './town.js';
import { tileHash, rlvl } from './core.js';
import { STONEWORK, crownModel, keepModel } from './dimensions.js';
import { frontage, gardenPot, shadeCanopy, finial } from './architecture.js';

const TURN = Math.PI / 2;
const DIRECTIONS = [[1,0,0], [0,-1,TURN], [-1,0,2*TURN], [0,1,-TURN]];
const at = (s, x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H ? s.buildings.get(s.map.occ[y * MAP_W + x]) : null;
const works = { pier, richPier, span, arch1, arch2, crown, beam, stopEnd, gate, inlet, wellLift, tankLift, intake, tap, cistern, fount, bathInFront, bathInBack, bathInSide, bathLiftFront, bathLiftBack, bathLiftSide }; // of the aqueducts and cisterns
const make = { ...works, frontage, gardenPot, shadeCanopy,
  plantedPot:lo=>gardenPot(lo,false),
  samanid:lo=>dynasticPier('samanid',lo),seljuk:lo=>dynasticPier('seljuk',lo),
  balustrade: lo => frontage(lo,true), pavilion: lo => shadeCanopy(lo,true), turret: lo => finial(lo,true) };
export function createCivicView(scene, ChunkInst, clock) {
  const pools = new Map(), roads = createRoads(scene, ChunkInst, pools), surfaces = masonryMaterial();
  let greenery;
  const homePools = createHomePools(scene, ChunkInst, clock, pools);
  const channel = basinWater(clock,{floor:FLOORS.lime,depth:.06,shore:false,flow:true}), fall = fallingWater(clock);
  const sheets = { still:() => channelSheet([0,0]), spout:spoutFall, splash:splashSheet, basin:() => basinSheet({w:TANK.w,d:TANK.w}) };
  SIDES.forEach((way,i) => { sheets['run'+i] = () => channelSheet(way); });
  const waters = { still:channel, run0:channel, run1:channel, run2:channel, run3:channel, spout:fall, splash:splashWater(clock), basin:basinWater(clock,{floor:FLOORS.lime,depth:.1}) };
  let bricks, lifts;
  const masonry = () => { if (!bricks) { scanPreview(); scanDetail(); bricks = waterworksMaterial(); lifts = createLifts(scene,clock,bricks); } return bricks; };
  // Aqueducts and cisterns also come in the stone of the keep's upper levels, a rival's with red for blue: 'pier@2', 'pier@3!'.
  const stones = {}, stone = tag => stones[tag] ||= waterworksStone(+tag[0], tag[1] === '!');
  const levelSet = level => SETS[level > 2 ? 'ark' : 'honey'];
  // The level a lord's waterworks show: that of his study, as soon as the sheets for it are here.
  function standing(level) {
    for (; level > 1; level--) { const set = levelSet(level); if (set.resolution() > 1) { set.detail(); return level; } civicPreview(); civicDetail(); set.preview(); }
    return 1;
  }
  const dressed = (key,level,owner) => level > 1 ? `${key}@${level}${owner ? '!' : ''}` : key;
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
    const [name,tag] = key.split('@'), level = tag ? +tag[0] : 1;
    const own = Object.hasOwn(works,name), shape = lo => tag ? stoneClad(make[name](lo,level),level) : own ? clad(make[name](lo)) : surface(make[name](lo));
    const geo = wet ? sheets[key]() : shape(false);
    const set = new ChunkInst(scene, geo, wet ? waters[key] : tag ? stone(tag) : own ? masonry() : surfaces, 32, {
      cast: !wet, receive: true,
    });
    if (!wet) set.setLod(shape(true));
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
      return o?.owner === b.owner && (isRoad(o) || !!o.bridge || DEPOTS.has(o.type) || !!BUILDINGS[o.type].workers);
    };
    // The royal roads have low walls: those must also leave gates and the front doors of houses free.
    const mine = (x,y) => { const o = at(s,x,y); return o?.owner === b.owner ? o : null; };
    const way = {
      road:(x,y) => isRoad(mine(x,y)),
      open(x,y,dx,dz) {
        const o = mine(x+dx,y+dz); if (!o) return false;
        if (isRoad(o) || o.bridge || GATES[o.type] || DEPOTS.has(o.type) || BUILDINGS[o.type].workers) return true;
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
    const next = o => gatePose(o, (x,y) => at(s,x,y)), pose = next(b), across = pose.turn;
    const [ux,uy] = across ? [1,0] : [0,1], n = across ? b.w : b.h, x0 = across ? b.x : mx, y0 = across ? my : b.y;     // as the gate itself stands (render.js)
    const road = (x,y) => isRoad(own(x,y)), kin = new Set([b]);
    for (const way of ['back','front']) for (let o = pose[way]; o; o = next(o)[way]) kin.add(o);                               // one passage goes through all the gates that are joined
    const ends = [...kin].flatMap(o => { const a = across ? o.x : o.x + (o.w >> 1), c = across ? o.y + (o.h >> 1) : o.y; return [[a-ux,c-uy],[a+n*ux,c+n*uy]]; }).map(p => own(...p)).filter(isRoad);
    if (!ends.length) return;
    const way = { road, open:(x,y,dx,dy) => !!dx === across && (kin.has(own(x+dx,y+dy)) || road(x+dx,y+dy)) };
    for (let i = 0; i < n; i++) roads.tile({x:x0+i*ux,y:y0+i*uy,linked:ends.some(o => o.road),way,bare:true}, level);
  }
  // A stretch of channel from u0 to u1 out of the pier, its water running toward a side, or still.
  function water(x,z,side,u0,u1,way) {
    const [dx,dz] = SIDES[side], m = (u0+u1)/2, len = u1-u0, wide = .222;
    put(way<0 ? 'still' : 'run'+way, x+m*dx,WATERLINE,z+m*dz,0, dx ? len : wide,1,dx ? wide : len);
  }
  // Water that leaves a lip u from the pier at height y and comes down on `floor`, `run` further on.
  function pour(x,z,side,u,y,floor,run,wide,foam) {
    const [dx,dz,yaw] = DIRECTIONS[side];
    put('spout',x+u*dx,y,z+u*dz,yaw,run,y-floor,wide);
    if (foam) put('splash',x+(u+run)*dx,floor+.004,z+(u+run)*dz,yaw,foam,1,foam);
  }
  const tankLevel = b => TANK.low+(TANK.full-TANK.low)*Math.min(1,(b.stored||0)/tankCapacity(b));
  function aqueduct(s,plan,all) {
    const { b, links, flowing, over } = plan, level = waterLevel(s,b.owner), own = key => dressed(key,level,b.owner), x = b.x+.5, z = b.y+.5, joined = links.filter(l => l.kind !== 'tap');
    const straight = joined.length === 2 && (joined[0].side+joined[1].side)%2 === 0;
    if (!over) put(own(straight && (b.x+b.y)%4 && !links.some(l => l.kind === 'span' && l.o.paved) ? 'pier' : 'richPier'),x,0,z);
    else if (over.kind === 'crown') put(own('crown'),x,0,z);
    else if (over.first) { // the arches of the whole street, from the lane that comes first
      const [dx,dz,yaw] = DIRECTIONS[over.side], reach = (u,key) => put(own(key),x+u*dx,0,z+u*dz,yaw);
      if (over.lanes === 1) reach(0,'arch1'); else { reach(-.25,'arch2'); reach(1.25,'arch2'); reach(.5,'pier'); for (const turn of [-TURN,TURN]) put(own('stopEnd'),x+.5*dx,0,z+.5*dz,yaw+turn); }
    }
    if (flowing) { const way = course(plan); put(way<0 ? 'still' : 'run'+way,x,WATERLINE,z,0,.222,1,.222); }
    DIRECTIONS.forEach(([dx,dz,yaw],side) => {
      const l = links.find(l => l.side === side);
      if (!l) { if (over?.kind !== 'arch') put(own('stopEnd'),x,0,z,yaw); return; }
      const way = !l.flow ? -1 : l.flow > 0 ? side : (side+2)%4, place = (key,u=0) => put(own(key),x+u*dx,0,z+u*dz,yaw);
      if (l.kind === 'span') {
        if (dx+dz < 0) return;
        const far = all.get(l.o.id).over;
        if (over?.kind !== 'arch' && far?.kind !== 'arch') place(over || far ? 'beam' : 'span');
        if (flowing && l.o.pressure > 0) water(x,z,side,.111,.889,way);
      } else if (l.kind === 'gate') {
        place('gate'); if (flowing) water(x,z,side,.111,.62,way);
      } else if (l.kind === 'inlet') {
        place('inlet');
        if (flowing && l.flow > 0) { // the higher the cistern stands, the shorter the fall
          const y = tankLevel(l.o), run = .21*Math.sqrt((WATERLINE-y)/.42);
          water(x,z,side,.111,INLET,way); pour(x,z,side,INLET,WATERLINE,y,run,.18,.17);
        }
      } else if (l.kind === 'bath') {
        const wall = bathWall(l.o,side), end = 1.5-BATH.at[wall.toLowerCase()]-BATH.lip;
        place('bathIn'+wall);
        if (l.flow > 0) { water(x,z,side,.111,end+.01,way); pour(x,z,side,end+.01,WATERLINE,BATH.y,BATH.run,BATH.w,.1); }
      } else if (l.kind === 'lift') {
        const tank = l.o.type === 'reservoir', at = LIFT[tank ? 'tank' : 'well'], end = tank ? .79 : .318, turning = flowing && l.flow < 0;
        place(tank ? 'tankLift' : 'wellLift'); lifts.chain(x+at.x*dx,z+at.x*dz,yaw,at.foot,turning);
        if (!tank) put('still',x+.4*dx,.092,z+.4*dz,0,dx ? .27 : .35,1,dx ? .35 : .27);
        if (turning) { water(x,z,side,.111,end,way); pour(x,z,(side+2)%4,-(at.x-.028),LIFT.y+LIFT.r+.012,WATERLINE,at.x-end+.03,.07,.06); }
      } else if (l.kind === 'wheel') {
        place('intake'); lifts.wheel(x+WHEEL.x*dx,z+WHEEL.x*dz,yaw,l.flow < 0);
        if (l.flow < 0) {
          put('splash',x+WHEEL.x*dx,.03,z+WHEEL.x*dz,yaw,.13,1,.34);
          if (flowing) { water(x,z,side,.111,.655,way); pour(x,z,(side+2)%4,-(WHEEL.x-.07),WHEEL.y+WHEEL.r+.02,WATERLINE,.085,.15,.09); }
        }
      } else {
        place('tap');
        if (flowing) {
          put('still',x+TAP.x*dx,TAP.y,z+TAP.x*dz,0,dx ? .21 : .27,1,dx ? .27 : .21);
          pour(x,z,side,TAP.lip,.88+UP,TAP.y,TAP.x-TAP.lip,.055,.075);
        }
      }
    });
  }
  // Which wall of the bathhouse the water meets that comes toward it by this side.
  const bathWall = (b,side) => ['Back','Side','Front','Side'][(side-(b.rot||0)-3+8)%4];
  // What a bathhouse shows of its water: the basin on the parapet, the chain of pots out of a cistern beside it, the fountain at its front.
  function bath(b,feed) {
    const x = b.x+1, z = b.y+1;
    if (feed) {
      const [dx,dz] = SIDES[feed.side], wall = bathWall(b,feed.side), at = BATH.at[wall.toLowerCase()], u = (feed.x+.5-x)*Math.abs(dz), v = (feed.y+.5-z)*Math.abs(dx);
      if (feed.o.type === 'reservoir') { // from half a tile inside the plot out to the tank
        const back = (feed.side+2)%4, [ox,oz,yaw] = DIRECTIONS[back], cx = x+u+.5*ox, cz = z+v+.5*oz, end = at-.5+BATH.lip-.01;
        put(dressed('bathLift'+wall,waterLevel(state,b.owner),b.owner),cx,0,cz,yaw); lifts.chain(cx+LIFT.tank.x*ox,cz+LIFT.tank.x*oz,yaw,LIFT.tank.foot,feed.flowing);
        if (feed.flowing) {
          water(cx,cz,back,end,.79,feed.side); pour(cx,cz,feed.side,-(LIFT.tank.x-.028),LIFT.y+LIFT.r+.012,WATERLINE,LIFT.tank.x-.76,.07,.06);
          pour(cx,cz,feed.side,-end,WATERLINE,BATH.y,BATH.run,BATH.w,.1);
        }
      }
      if (feed.flowing) put('still',x+u-at*dx,BATH.y,z+v-at*dz,0,dx ? .2 : .22,1,dx ? .22 : .2);
    }
    if (b.running) { // as the baths of a town were known by it: water for whoever passes
      const side = ((b.rot||0)+3)%4, [dx,dz] = DIRECTIONS[side], f = BATH_FOUNT, [px,pz] = [x+f.x*dz+f.z*dx, z-f.x*dx+f.z*dz];
      put('still',px,f.y,pz,0,dx ? f.d : f.w,1,dx ? f.w : f.d);
      pour(px-f.z*dx,pz-f.z*dz,side,f.lip,f.up,f.y,.03,.035,.06);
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
      const gate=b.type==='keep'&&b.w===3; // between its gate and its round towers
      if(house!=='timurid')for(const u of [-1,1])side(house,u*(gate?.63:w/2-inset),0,gate?1.40:d/2-inset*.48,0,size,size*(1+(stage-1)*.116),size);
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
  const waterLevel = (s,owner) => standing(1 + Math.min(2,rlvl(s,owner,'roads')));
  let state, previous, nav = -1, laid = 0, ditches;
  function rebuild(s) {
    greenery?.begin();
    for (const set of pools.values()) set.begin();
    roads.begin(); lifts?.begin();
    state = s;
    const plan = layWater(s), fed = new Set(), feeds = bathFeeds(s);
    if (plan.size || feeds.size) masonry();
    for (const { flowing, links } of plan.values()) if (flowing) for (const l of links) if (l.kind === 'inlet' && l.flow > 0) fed.add(l.o.id);
    for (const b of s.buildings.values()) {
      if (isRoad(b)) road(s,b);
      if (GATES[b.type]) passage(s,b);
      else if (b.type === 'aqueduct') aqueduct(s,plan.get(b.id),plan);
      else if (b.type === 'reservoir') {
        const x = b.x + 1, z = b.y + 1, stage = stageOf(b), level = standing(stage), side = ((b.rot||0)+3)%4, [dx,dz] = DIRECTIONS[side], yaw = (b.rot||0)*TURN;
        put(dressed('cistern',level,b.owner),x,0,z,yaw);
        if (stage < 2) put('fount',x,0,z,yaw);                                                   // the crowns have one of their own
        if (b.stored > 0 || fed.has(b.id)) {
          put('basin',x,tankLevel(b),z);
          const f = FOUNT[stage < 2 ? 1 : 2];
          put('still',x+f.z*dx,f.y,z+f.z*dz,0,dx ? f.d : f.w,1,dx ? f.w : f.d);
          pour(x,z,side,f.lip,f.up,f.y,.02,.03,.05);
        }
      }
      const progress=construction(b,s.time);
      if (b.type === 'bathhouse' && progress >= 1) bath(b,feeds.get(b.id));
      if (progress>=1) homePools.put(b);
      const house=houseId(s.lords?.[b.owner]?.house);
      if (b.w >= 2 && (house!=='oasis' || stageOf(b) > 1 || b.wealth >= 56))
        fittings(b,stageOf(b),progress,house);
    }
    for (const set of pools.values()) set.end();
    roads.end(); lifts?.end();
    greenery?.end();
    previous = s; nav = s.navVersion; ditches = s.irrVersion;
  }
  function frame(s, records, eye, range) {
    let dirty = previous !== s || nav !== s.navVersion || ditches !== s.irrVersion, finish = 0;
    for (const owner in s.research) finish = finish * 9 + fine(s,owner) * 3 + waterLevel(s,owner) - 1;
    if (finish !== laid) { laid = finish; dirty = true; }
    for (const rec of records.values()) {
      const b = rec.b;
      if (b.w === 1 && b.type !== 'aqueduct') continue;
      const signature = (construction(b,s.time)>=1 ? 32768 : 0) + (b.type === 'aqueduct' && b.pressure > 0 || b.type === 'bathhouse' && b.running ? 1 : 0) + (b.wealth >= 56 ? 2 : 0)
        + 4*stageOf(b)
        + (b.type === 'reservoir' ? Math.ceil((b.stored||0)*2) * 128 + standing(stageOf(b)) * 1048576 : 0);
      if (rec.civic !== signature) { rec.civic = signature; dirty = true; }
    }
    if (homePools.arrived()) dirty = true;
    if (dirty) rebuild(s);
    for (const set of pools.values()) set.lodPick(eye,range);
    lifts?.frame(eye,range);
  }
  return {frame,pools,surfaces,water:channel,sharpen:roads.sharpen,
    setPlanters(plants){greenery=plants;previous=null;},
    get greenery(){return greenery;},
    get meshes(){return [...pools.values()].flatMap(set=>set.meshes).concat(greenery?.meshes||[],lifts?.meshes||[]);}
  };
}
