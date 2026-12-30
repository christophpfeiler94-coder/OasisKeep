// Only accept compact, bounded gameplay commands. This format is shared
// by replay files and human peers. No serialized world or code is imported.
const token=s=>typeof s==='string' && /^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/.test(s) &&
  !Object.hasOwn(Object.prototype,s) && s!=='prototype';
const finite=x=>Number.isFinite(x) && Math.abs(x)<10000;
const id=x=>Number.isInteger(x) && x>0 && x<0x40000000;
const list=x=>Array.isArray(x)&&x.length<=2048;
function packed(a){
  if(!list(a))return false;
  let n=0;
  const seen=new Set();
  for(const d of a){
    if(!Number.isInteger(d)||!id(n+=d)||seen.has(n))return false;
    seen.add(n);
  }
  return true;
}
const xy=(x,y)=>finite(x)&&finite(y);
const fields=(o,names)=>o && typeof o==='object' && !Array.isArray(o) &&
  Object.keys(o).every(k=>names.includes(k));
function formation(o){
  return fields(o,['formation','width','face','single']) &&
    (o.formation===undefined || token(o.formation)) && (o.face===undefined || finite(o.face)) &&
    (o.width===undefined || finite(o.width) && o.width>=0) && (o.single===undefined||typeof o.single==='boolean');
}
function target(o){
  if(o==null)return true;
  return fields(o,['unit']) && id(o.unit) || fields(o,['b']) && id(o.b)
    || fields(o,['x','y']) && xy(o.x,o.y);
}
// A waypoint has a single destination and no nested selection. Never
// recurse into an arbitrary command supplied by a peer or a replay.
export function validWaypoint(b){
  if(!Array.isArray(b))return false;
  const [name,x,y,options]=b;
  if(name==='attack')return b.length===2&&id(x);
  if(!xy(x,y))return false;
  if(name==='amove')return b.length===3;
  return name==='move'&&(b.length===3||b.length===4&&formation(options));
}
export function validOrder(cmd){
  if(!Array.isArray(cmd)||!token(cmd[0])||cmd.length>5)return false;
  const [name,a,b,c,d]=cmd,n=cmd.length;
  switch(name){
    case 'place':return n===4&&token(a)&&list(b)&&b.length>0&&!(b.length%2)&&b.length<=800&&
      b.every(x=>Number.isInteger(x)&&x>=0&&x<128)&&Number.isInteger(c)&&Math.abs(c)<1000;
    case 'move':return (n===4||n===5&&formation(d))&&packed(a)&&xy(b,c);
    case 'amove':return n===4&&packed(a)&&xy(b,c);
    case 'queue':return n===3&&packed(a)&&a.length>0&&validWaypoint(b);
    case 'unqueue':return n===2&&packed(a);
    case 'attack':case 'board':case 'follow':return n===3&&packed(a)&&id(b);
    case 'cry':case 'sap':case 'stance':case 'form':return n===3&&packed(a)&&token(b);
    case 'pack':return n===3&&packed(a)&&(b===1||b===0);
    case 'horn':case 'stop':case 'disband':case 'unload':return n===2&&packed(a);
    case 'join':return n===2&&list(a)&&a.length>1&&a.length<=16&&a.every(id);
    case 'supply':return n===2&&list(a)&&a.every(id);
    case 'rally':return id(a)&&(n===3&&b===null||n===4&&xy(b,c));
    case 'aim':return n===3&&id(a)&&target(b);
    case 'recruit':return n===4&&token(a)&&(b===0||typeof b==='boolean'||token(b))&&(c===0||id(c));
    case 'raze':case 'unbridge':case 'treb':case 'develop':case 'split':case 'unstudy':case 'repair':case 'pitch':
      return n===2&&id(a);
    case 'study':case 'defend':case 'make':return n===3&&id(a)&&token(b);
    case 'reply':return n===3&&id(a)&&typeof b==='boolean';
    case 'lead':return n===3&&id(a)&&(b===0||b===1||b===2||b===3);
    case 'lift':return n===3&&id(a)&&(b===0||b===1);
    case 'stride':return n===5&&id(a)&&xy(b,c)&&finite(d);
    case 'through':return n===4&&id(a)&&xy(b,c);
    case 'hew':return n===4&&id(a)&&Number.isInteger(b)&&b>=0&&b<16384&&(c===0||c===1);
    case 'hone':return n===2&&token(a);
    case 'answer':return n===2&&typeof a==='boolean';
    case 'envoy':return n===3&&Number.isInteger(a)&&a>=0&&a<4&&token(b);
    case 'levy':case 'trade':return n===3&&token(a)&&Number.isInteger(b)&&finite(b);
    case 'rations':case 'tax':case 'merchant':return n===2&&Number.isInteger(a)&&finite(a);
    case 'caravan':return n===4&&token(a)&&Number.isInteger(b)&&finite(b)&&token(c);
    case 'ark':case 'repairAll':case 'proclaim':case 'bye':case 'dunes':case 'keeps':case 'fletchers':case 'spears':case 'buckets':case 'marble':case 'beasts':case 'retire':case 'facing':case 'cries':case 'moats':case 'relics':case 'posts':case 'trenches':case 'streams':return n===1;
    case 'exchange':return n===2&&Number.isInteger(a)&&a>=0&&a<16;
    case 'burrow':case 'dig':return n===4&&packed(a)&&xy(b,c);
    case 'crawl':return n===4&&packed(a)&&id(b)&&(c===0||c===1);
    default:return false;
  }
}
