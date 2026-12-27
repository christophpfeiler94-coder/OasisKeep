import { purseOf, isHuman, capOf } from './core.js';

// What lies in the stockpile and the granary: nothing but the goods that were brought to that very one. Ten units of a good make one piece
// (tools/civic/stores.py); every good has a bay of its own and spreads to free bays beside it before the piles grow taller.
export const PIECE=10,LAYERS=4;
const bays=(rows,floor)=>({floor,pads:rows.flatMap((y,i)=>[-6.45,-2.15,2.15,6.45].filter(x=>i<rows.length-1||Math.abs(x)>3).map(x=>[x/10,-y/10]))});
// The bays of tools/civic/stockpile.py and granary.py, back to front and left to right, in tiles from the middle of the plot.
export const YARDS={
  stockpile:{...bays([6.35,2.05,-2.25,-6.55],.062),home:{wood:0,stone:3,iron:7,wheat:5,flour:8,tea:12,leather:13,marble:1}},
  granary:{...bays([1.15,-2.95,-7.05],.08),home:{bread:0,dates:3,cheese:8,fish:9,spice:5}},
};
// How far one piece raises the next, and how far that one is turned.
export const RISE={wood:.07,stone:.113,iron:.074,wheat:.092,flour:.086,tea:.142,leather:.074,marble:.113,spice:.084,bread:.062,dates:.124,cheese:.08,fish:.07};
const nearby=new WeakMap();                                // yard -> good -> the free bays, the nearest to its own first
const nearOf=yard=>{
  if(nearby.has(yard))return nearby.get(yard);
  const {pads,home}=yard,taken=new Set(Object.values(home));
  const near=Object.fromEntries(Object.entries(home).map(([good,h])=>[good,pads.map((_,i)=>i).filter(i=>!taken.has(i))
    .sort((a,b)=>Math.hypot(pads[a][0]-pads[h][0],pads[a][1]-pads[h][1])-Math.hypot(pads[b][0]-pads[h][0],pads[b][1]-pads[h][1])||a-b)]));
  nearby.set(yard,near);return near;
};

// ---------- what lies in which store ----------
// The lord's purse stays the one true count (what he can spend, how full his stores are). Beside it every store keeps b.goods, its
// own part of it: workers add and take where they stand (economy.js), and once a step keepStores() settles the rest. Costs, sales
// and meals come out of the fullest store; goods that no worker carried in (the first supplies, the market) go where their like lies.
const EPS=1e-6;
export const heldIn=b=>{let n=0;for(const good in b.goods)n+=b.goods[good];return n;};
export const roomIn=(state,b)=>capOf(state,b)-heldIn(b);
export function putIn(b,good,n){
  if(!YARDS[b.type]||!(good in YARDS[b.type].home)||!(n>0))return;
  (b.goods||={})[good]=(b.goods[good]||0)+n;
}
export function takeFrom(b,good,n){
  const left=(b.goods?.[good]||0)-n;
  if(!b.goods?.[good])return;
  if(left>EPS)b.goods[good]=left;else delete b.goods[good];
}
// a rival counts his food in one sum: any food will do for it
const kinds=(state,type,owner)=>{
  const goods=Object.keys(YARDS[type].home);
  return !isHuman(state,owner)&&type==='granary'?[goods.filter(good=>good!=='spice')]:goods.map(good=>[good]);
};
const totalOf=(state,owner,goods)=>{
  const res=isHuman(state,owner)?purseOf(state,owner)?.res:state.ais?.[owner]?.res;
  return Math.max(0,res?.[goods.length>1?'food':goods[0]]||0);
};
function settle(state,stores,goods,total){
  let d=total;for(const b of stores)for(const good of goods)d-=b.goods?.[good]||0;
  while(d<-EPS){                                            // too much lies here: off the highest pile
    let best=null,kind='',most=0;
    for(const b of stores)for(const good of goods)if((b.goods?.[good]||0)>most){most=b.goods[good];best=b;kind=good;}
    if(!best)return;
    const n=Math.min(-d,most);takeFrom(best,kind,n);d+=n;
  }
  for(const good of goods){
    for(let left=goods.length>1?d/goods.length:d,k=0;left>EPS;k++){
      let best=stores[0],score=-Infinity,free=0;
      for(const b of stores){
        const room=roomIn(state,b),v=(room>EPS?1e6:0)+(b.goods?.[good]?1e5:0)+room;
        if(v>score){score=v;best=b;free=room;}
      }
      const n=free>EPS&&k<stores.length?Math.min(left,free):left;
      putIn(best,good,n);left-=n;
    }
  }
}
export function keepStores(state){
  const yards=new Map();
  for(const b of state.buildings.values())if(YARDS[b.type]){
    const key=b.type+b.owner,list=yards.get(key);
    if(list)list.push(b);else yards.set(key,[b]);
  }
  for(const stores of yards.values()){
    const {type,owner}=stores[0];
    for(const goods of kinds(state,type,owner))settle(state,stores,goods,totalOf(state,owner,goods));
  }
}
// Pieces of each good in a store that holds `stock`.
export function shareOf(type,stock={}){
  const out={};
  for(const good in YARDS[type].home){
    const n=Math.ceil(Math.max(0,Math.floor((stock[good]||0)+EPS))/PIECE);
    if(n)out[good]=n;
  }
  return out;
}
// -> [[good, bay, layer], ...]; yard: the bays of a joined yard (yard-model.js)
export function layOut(type,share,yard=YARDS[type]){
  const {pads,home}=yard,free=pads.length-Object.keys(home).length,goods=Object.keys(share);
  let layers=LAYERS;
  while(layers<12&&goods.reduce((n,g)=>n+Math.ceil(share[g]/layers)-1,0)>free)layers++;
  const taken=new Set(),out=[];
  for(const good of goods){
    let bay=home[good];
    for(let k=0;k<share[good];k++){
      if(k&&k%layers===0){
        const next=nearOf(yard)[good].find(i=>!taken.has(i));
        if(next===undefined)break;
        taken.add(bay=next);
      }
      out.push([good,bay,k%layers]);
    }
  }
  return out;
}
