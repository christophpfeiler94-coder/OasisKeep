// The AI pays for construction, upgrades and market purchases from the
// same stores that its porters fill. Pave only complete, short connections.
import { isRoad } from './paving.js';
import { BUILDINGS, PRICES, MAP_W } from './defs.js';
import { canPlace, placeBuilding, idx, rlvl, inBounds } from './core.js';
import { declined } from './config.js';
import { develop, developmentInfo, stageOf } from './town.js';
import { arkCost, asksMarble } from './marble.js';
import { DEPOTS } from './water.js';
import { openWar } from './enemy-ai.js';

function around(b,visit) {
  for (let x=b.x;x<b.x+b.w;x++) { visit(x,b.y-1); visit(x,b.y+b.h); }
  for (let y=b.y;y<b.y+b.h;y++) { visit(b.x-1,y); visit(b.x+b.w,y); }
}

export function linkRoad(s,ai) {
  if (declined('buildings','road') || ai.res.gold<30) return false;
  const from=new Map(), queue=[], dest=new Set(), own=ai.owner;
  const add=(x,y,p=-1)=>{
    if (!inBounds(x,y)) return;
    const i=idx(x,y);
    if (!from.has(i) && !s.map.occ[i] && canPlace(s,'road',x,y,own).ok) {
      from.set(i,p); queue.push(i);
    }
  };
  for (const b of s.buildings.values()) if (b.owner===own) {
    if (DEPOTS.has(b.type) || isRoad(b) && b.road) around(b,add);
    if ((BUILDINGS[b.type].workers || b.type==='hovel') && !b.road) around(b,(x,y)=>{ if (inBounds(x,y)) dest.add(idx(x,y)); });
  }
  if (!dest.size) return false;
  for (let j=0;j<queue.length && j<500;j++) {
    const i=queue[j], x=i%MAP_W, y=(i/MAP_W)|0;
    if (dest.has(i)) {
      const tiles=[];
      for (let p=i;p!==-1;p=from.get(p)) tiles.push(p);
      const cost=BUILDINGS.road.cost.gold;
      if (tiles.length>14 || cost*tiles.length>ai.res.gold-20) return false;
      for (const p of tiles) if (placeBuilding(s,'road',p%MAP_W,(p/MAP_W)|0,own,{free:true})) ai.res.gold-=cost;
      return true;
    }
    add(x+1,y,i); add(x-1,y,i); add(x,y+1,i); add(x,y-1,i);
  }
  return false;
}

const FAVOUR = {
  1:['siegeworks','quarry','spearmaker','blacksmith'],
  2:['woodcutter','datefarm','market'],
  3:['fletcher','spearmaker','stables','ironmine'],
  4:['tower','keep','quarry','datefarm'],
  5:['observatory','university','ironmine','blacksmith','wheatfarm'],
};
export function steward(s,ai) {
  if (s.time<(ai.stewardT||42)) return;
  ai.stewardT=s.time+(ai.policy===2?10:17);
  let market=false;
  const res=ai.res, wants=ai.saveFor==='ark'?arkCost(s,ai.owner):BUILDINGS[ai.saveFor]?.cost;
  const fav=FAVOUR[ai.policy]||FAVOUR[1], candidates=[];
  for (const b of s.buildings.values()) {
    if (b.owner!==ai.owner) continue;
    if (b.type==='market') market=true;
    if (fav.includes(b.type) && !b.development && stageOf(b)<3) candidates.push(b);
  }
  candidates.sort((a,b)=>stageOf(a)-stageOf(b) || fav.indexOf(a.type)-fav.indexOf(b.type));
  if (market) {
    const discount=1-.05*rlvl(s,ai.owner,'trade');
    for (const k of ['wood','stone','iron','food']) {
      const short=(wants?.[k]||0)>res[k] || k==='food' && res.food<12 || k==='iron' && res.iron<6;
      const price=Math.round(PRICES[k==='food'?'dates':k][0]*discount);
      if (short && res.gold>=price+(wants?.gold||0)+25) {
        res[k]+=5; res.gold-=price; ai.purchases=(ai.purchases||0)+1; break;
      }
    }
    // He sends out no prospectors: the marble for his citadel, and for the next workshop on its way to the third level, comes from the
    // market. For the citadel it is bought before he saves up the gold.
    if (asksMarble(s,ai.owner)) {
      const ark=wants?.marble||0, next=!ark && !wants && s.time>=225 && candidates.find(b=>developmentInfo(s,b,ai.owner).ok);
      const price=Math.round(PRICES.marble[0]*discount), need=ark || next && developmentInfo(s,next,ai.owner).cost.marble || 0;
      if ((res.marble||0)<need && res.gold>=price+(ark?25:120)) { res.marble=(res.marble||0)+5; res.gold-=price; ai.purchases=(ai.purchases||0)+1; }
    }
    if (ai.policy===2 && res.gold<260) {
      const k=['iron','stone','wood'].find(k=>res[k]>(wants?.[k]||0)+70);
      if (k) { res[k]-=5; res.gold+=PRICES[k][1]; }
    } else if (ai.policy!==2 && res.gold<260 && openWar(s,ai)) { // the others sell only what lies about in heaps, once the war is on
      const k=['iron','stone','wood'].find(k=>res[k]>(wants?.[k]||0)+400);
      if (k) { res[k]-=5; res.gold+=PRICES[k][1]; }
    }
  }
  if (ai.raid) return;
  if (ai.built>=6 && res.gold>(wants?.gold||0)+40 && (ai.paved||0)<18 && linkRoad(s,ai)) ai.paved=(ai.paved||0)+1;
  if (s.time<(ai.policy===4?120:225) || res.gold<(wants?.gold||0)+120 || res.stone<(wants?.stone||0)+25 || res.wood<(wants?.wood||0)+25) return;
  for (const b of candidates) if (develop(s,b,ai.owner).ok) break;
}
