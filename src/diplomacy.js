// Envoys are simulation orders. Local and network games both settle a
// contract against the two named treasuries on the same fixed tick.
import { PLAYER, MONTH_SECONDS } from './defs.js';
import { alive, ally, purseOf, isHuman, pushMsg, emit } from './core.js';
import { orderMove, stopUnits } from './military.js';

export const ENVOYS = {
  trade: { label: 'Trade agreement', gold: 30, months: 10, text: 'Markets receive 6 gold each month and better prices.' },
  water: { label: 'Water convoy', gold: 45, months: 6, text: 'Import up to 10 spare measures per month at your keep.' },
  tribute: { label: 'Pay tribute', gold: 120, months: 6, text: 'Both sides cease fire. Troops already attacking stand down.' },
  alliance: { label: 'Join forces', gold: 160, text: 'Share victory, defence and gate access for the rest of the battle.' },
  aid: { label: 'Send aid', gold: 60, text: 'Give an ally 60 gold from your treasury.' },
};
const wallet = (s,o) => isHuman(s,o) ? purseOf(s,o) : s.ais?.[o];
const isLord = (s,o) => Number.isInteger(o) && o >= 0 && o < s.lords.length && alive(s,o);
const paired = (p,a,b) => p.from===a && p.to===b || p.from===b && p.to===a;
const market = (s,o) => {
  for (const b of s.buildings.values()) if (b.owner===o && (b.type==='market'||b.type==='bazaar')) return b;
};
const invalid = reason => ({ok:false,reason});
const now = s => s.time + 1e-8;
export function compact(s,a,b,kind) {
  return s.pacts?.find(p=>p.kind===kind && paired(p,a,b) && p.end>now(s));
}
export function envoyInfo(s,to,kind,from=PLAYER) {
  if (s.mission || s.over || !isLord(s,from) || !isLord(s,to) || to===from || typeof kind!=='string' || !Object.hasOwn(ENVOYS,kind)) return invalid('Select another standing lord in a skirmish.');
  const info=ENVOYS[kind], united=ally(s,from,to), target=s.ais?.[to];
  if (compact(s,from,to,kind)) return invalid('This treaty is still in effect.');
  if (kind==='trade' && !market(s,from)) return invalid('Build a market to open a trade route.');
  if (kind==='water') {
    const report=s.water?.[to];
    if (!report || report.wells<1 || report.supply-report.demand < 5) return invalid('Their wells have too little water to spare.');
  }
  if (kind==='aid' && !united) return invalid('Aid is for allies.');
  if (kind==='alliance' || kind==='tribute') {
    if (united) return invalid('Already allied.');
    if (s.wonders?.[from] || s.wonders?.[to]) return invalid('A contest for the Pearl is underway.');
  }
  if (kind==='alliance') {
    if (!s.lords.some(l=>l.owner!==to && alive(s,l.owner) && !ally(s,l.owner,from))) return invalid('An alliance needs another rival on the map.');
    if (s.lords.some(l=>l.owner!==to && isHuman(s,l.owner) && alive(s,l.owner) && ally(s,to,l.owner))) return invalid('They have already pledged to a player.');
    const agreement=compact(s,from,to,'trade');
    if (!agreement || now(s)-agreement.start < 2*MONTH_SECONDS) return invalid('Keep a trade agreement for two months first.');
    if (target?.raid && !compact(s,from,to,'tribute')) return invalid('They will discuss an alliance after the fighting stops.');
  }
  if (wallet(s,from).res.gold<info.gold) return invalid('Need '+info.gold+' gold.');
  return {ok:true,...info};
}

function standDown(s,a,b) {
  const against = (owner,target) => owner===a && target===b || owner===b && target===a;
  const walkHome = new Map(), halt=[];
  for (const u of s.units.values()) {
    if (u.kind==='peasant' || u.owner!==a && u.owner!==b) continue;
    const target = s.units.get(u.ou) || s.units.get(u.tu);
    const building = s.buildings.get(u.ob) || s.buildings.get(u.blk) || s.buildings.get(u.alt);
    const withdraw = u.wave && against(u.owner,u.tko);
    if (!withdraw && !against(u.owner,target?.owner) && !against(u.owner,building?.owner)) continue;
    halt.push(u.id);
    u.strikeTarget=0; u.sk=null; u.lt=0; u.objective=0;
    if (withdraw && !isHuman(s,u.owner)) {
      if (!walkHome.has(u.owner)) walkHome.set(u.owner,[]);
      walkHome.get(u.owner).push(u.id);
      u.wave=0; u.tko=undefined; u.role='';
    }
  }
  stopUnits(s,halt,true); // stand down, then continue any non-hostile waypoints
  for (const [o,ids] of walkHome) {
    const ai=s.ais[o], point=s.mil.lord?.[o]?.spawn || s.lords[o];
    for (const id of ids) if (!ai.home.includes(id)) ai.home.push(id);
    orderMove(s,ids,point.x,point.y);
  }
  if (s.mil.waves) s.mil.waves=s.mil.waves.filter(w=>!against(w.owner,w.target));
  for (const ai of s.ais || []) if (ai && (ai.owner===a || ai.owner===b)) {
    if (against(ai.owner,ai.campaign?.target)) ai.campaign=null;
    if (against(ai.owner,ai.target)) ai.status='building';
    if (against(ai.owner,ai.focus)) delete ai.focus;
  }
  for (const wall of s.buildings.values()) {
    if (against(wall.owner,wall.sap?.owner)) delete wall.sap;
    if (against(wall.owner,wall.ladder?.owner)) delete wall.ladder;
    if (against(wall.owner,wall.dock?.owner)) delete wall.dock;
    if (wall.treb) {
      const t=wall.treb.target, dest=t && (s.units.get(t.unit)||s.buildings.get(t.b));
      if (dest && against(wall.owner,dest.owner)) wall.treb.target=null;
    }
  }
  s.navVersion++;
}
export function armistice(s,a,b,seconds) {
  const end=s.time+seconds;
  s.cease ||= [];
  (s.cease[a] ||= [])[b]=end;
  (s.cease[b] ||= [])[a]=end;
  standDown(s,a,b);
  return end;
}
export function breakArmistices(s,owner) {
  if (s.cease) for (const l of s.lords) {
    const o=l.owner;
    if (s.cease[owner]) s.cease[owner][o]=0;
    if (s.cease[o]) s.cease[o][owner]=0;
  }
  if (s.pacts) s.pacts=s.pacts.filter(p=>p.kind!=='tribute' || p.from!==owner && p.to!==owner);
}
function markets(s) {
  for (const l of s.lords) {
    const household=wallet(s,l.owner);
    if (household?.eco) household.eco.tradePacts=0;
  }
  for (const p of s.pacts) if (p.kind==='trade') {
    for (const o of [p.from,p.to]) {
      const eco=wallet(s,o)?.eco;
      if (eco && market(s,o)) eco.tradePacts++;
    }
  }
}
function settle(s,from,to,kind) {
  const info=envoyInfo(s,to,kind,from);
  if (!info.ok) return info;
  wallet(s,from).res.gold-=info.gold;
  if (kind!=='trade') wallet(s,to).res.gold+=info.gold;
  if (kind==='alliance') {
    s.team[to]=s.team[from];
    for (const l of s.lords) if (l.owner!==to && ally(s,l.owner,to)) standDown(s,to,l.owner);
    if (s.ask?.from===to) s.ask=null;
  } else if (info.months) {
    const end=s.time+info.months*MONTH_SECONDS;
    (s.pacts ||= []).push({from,to,kind,start:s.time,end,next:s.time+MONTH_SECONDS});
    if (kind==='tribute') armistice(s,from,to,info.months*MONTH_SECONDS);
    markets(s);
  }
  if (from===PLAYER || to===PLAYER) pushMsg(s,info.label+' agreed'+(info.months?' for '+info.months+' months.':'.'),'good');
  return {ok:true};
}
export function sendEnvoy(s,to,kind,from=PLAYER) {
  const info=envoyInfo(s,to,kind,from);
  if (!info.ok) return info;
  // A gift is unilateral. Agreements between human seats require a reply.
  if (!isHuman(s,to) || kind==='aid') return settle(s,from,to,kind);
  if (s.envoys?.some(p=>paired(p,from,to) && p.expires>s.time)) return invalid('An envoy is waiting for a reply.');
  const id=s.envoyId=(s.envoyId||0)+1;
  (s.envoys ||= []).push({id,from,to,kind,expires:s.time+45});
  return {ok:true,pending:true};
}
export function respond(s,id,yes,seat=PLAYER) {
  const p=s.envoys?.find(e=>e.id===id && e.to===seat && e.expires>s.time);
  if (!p || typeof yes!=='boolean') return invalid('That proposal has expired.');
  s.envoys=s.envoys.filter(e=>e!==p);
  return yes ? settle(s,p.from,p.to,p.kind) : {ok:true};
}
export function stepDiplomacy(s) {
  if (s.envoys?.length) s.envoys=s.envoys.filter(e=>e.expires>now(s) && isLord(s,e.from) && isLord(s,e.to));
  if (!s.pacts?.length) return;
  let changed=false;
  for (const p of s.pacts) {
    if (!alive(s,p.from) || !alive(s,p.to)) { p.end=0; changed=true; continue; }
    while (now(s)>=p.next && p.next<=p.end+1e-8) {
      if (p.kind==='trade') {
        for (const o of [p.from,p.to]) {
          const site=market(s,o);
          if (!site) continue;
          wallet(s,o).res.gold+=6;
          emit(s,{ type:'caravan', owner:o, x:site.x+site.w/2, y:site.y+site.h/2, gold:6 });
        }
        changed=true;
      }
      p.next+=MONTH_SECONDS;
    }
    if (now(s)>=p.end) {
      changed=true;
      if (p.kind==='tribute') s.navVersion++;
      if (p.from===PLAYER || p.to===PLAYER) pushMsg(s,ENVOYS[p.kind].label+' ended.','info');
    }
  }
  if (changed) {
    s.pacts=s.pacts.filter(p=>p.end>now(s));
    markets(s);
  }
}
