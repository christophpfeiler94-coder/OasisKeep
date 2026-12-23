import { FOODS } from './defs.js';
import { purseOf, isHuman } from './core.js';

// What lies in the stockpile and the granary: nothing but the goods the lord really has. Ten units of a good make one piece
// (tools/civic/stores.py); every good has a bay of its own and spreads to free bays beside it before the piles grow taller.
export const PIECE=10,LAYERS=4;
const bays=(rows,floor)=>({floor,pads:rows.flatMap((y,i)=>[-6.45,-2.15,2.15,6.45].filter(x=>i<rows.length-1||Math.abs(x)>3).map(x=>[x/10,-y/10]))});
// The bays of tools/civic/stockpile.py and granary.py, back to front and left to right, in tiles from the middle of the plot.
export const YARDS={
  stockpile:{...bays([6.35,2.05,-2.25,-6.55],.062),home:{wood:0,stone:3,iron:7,wheat:5,flour:8,tea:12,leather:13}},
  granary:{...bays([1.15,-2.95,-7.05],.08),home:{bread:0,dates:3,cheese:8,fish:9}},
};
// How far one piece raises the next, and how far that one is turned.
export const RISE={wood:.07,stone:.113,iron:.062,wheat:.092,flour:.086,tea:.142,leather:.074,bread:.062,dates:.124,cheese:.08,fish:.07};
const near=Object.fromEntries(Object.entries(YARDS).map(([type,{pads,home}])=>{
  const taken=new Set(Object.values(home));
  return [type,Object.fromEntries(Object.entries(home).map(([good,h])=>[good,pads.map((_,i)=>i).filter(i=>!taken.has(i))
    .sort((a,b)=>Math.hypot(pads[a][0]-pads[h][0],pads[a][1]-pads[h][1])-Math.hypot(pads[b][0]-pads[h][0],pads[b][1]-pads[h][1])||a-b)]))];
}));

// The goods of whoever owns the building. A rival lord counts his food in one sum: it is laid out in equal parts.
export function stockOf(state,owner){
  if(isHuman(state,owner))return purseOf(state,owner)?.res||{};
  const res=state.ais?.[owner]?.res;
  if(!res)return {};
  const out={...res};
  for(const food of FOODS)out[food]=(res.food||0)/FOODS.length;
  return out;
}
// Pieces of each good in store number `index` of `count`; the first stores take what cannot be divided.
export function shareOf(type,stock,index=0,count=1){
  const out={};
  for(const good in YARDS[type].home){
    const pieces=Math.ceil(Math.max(0,Math.floor(stock[good]||0))/PIECE),n=Math.floor(pieces/count)+(index<pieces%count?1:0);
    if(n)out[good]=n;
  }
  return out;
}
// -> [[good, bay, layer], ...]
export function layOut(type,share){
  const {pads,home}=YARDS[type],free=pads.length-Object.keys(home).length,goods=Object.keys(share);
  let layers=LAYERS;
  while(layers<12&&goods.reduce((n,g)=>n+Math.ceil(share[g]/layers)-1,0)>free)layers++;
  const taken=new Set(),out=[];
  for(const good of goods){
    let bay=home[good];
    for(let k=0;k<share[good];k++){
      if(k&&k%layers===0){
        const next=near[type][good].find(i=>!taken.has(i));
        if(next===undefined)break;
        taken.add(bay=next);
      }
      out.push([good,bay,k%layers]);
    }
  }
  return out;
}
