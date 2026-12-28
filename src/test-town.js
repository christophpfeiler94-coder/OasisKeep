// The town that src/best-settings.js draws: a grown city by a lake with a battle at its edge, the same for every computer. It is a
// game state of its own that nothing advances, so the player's battle is not touched.
import { TERRAIN as T, MAP_W as W, MAP_H as H } from './defs.js';
import { newGame } from './game.js';
import { placeBuilding, canPlace, spawnUnit } from './core.js';
import { useRules } from './balance.js';

// The whole town as one plays it, and the fighting from close by.
export const VIEWS=[{x:63,y:63,dist:36,yaw:.6,pitch:.9},{x:60,y:85,dist:17,yaw:.5,pitch:.64}];
const RING=['hovel','hovel','market','hovel','bakery','hovel','well','blacksmith','hovel','fletcher','tannery','hovel','spearmaker',
  'armoury','hovel','chapel','bathhouse','garden','hovel','granary','stockpile'];
const ARMY=['spearman','swordsman','halberdier','archer','crossbowman','immortal'];
let edition=9e6;                               // the renderer knows a map by its number: never one of a real game
export function testTown(){
  const s=newGame(1234,['normal']);
  let seed=31;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  s.units.clear();s.buildings.clear();s.map.occ.fill(0);s.map.terrain.fill(T.SAND);s.map.trees.fill(0);s.map.ore.fill(0);
  delete s.map.rise;delete s.map.dune;delete s.map.marble;s.beasts=null;
  const near=(type,x,y,o={})=>{
    for(let r=0;r<7;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
      if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;
      const c=canPlace(s,type,x+i,y+j,0,{free:true});
      if(c!==true&&!c?.ok)continue;
      const b=placeBuilding(s,type,x+i,y+j,0,{free:true,rot:0});
      if(b)Object.assign(b,{raisedAt:null,works:1},o);
      return b;
    }
    return null;
  };
  const man=(kind,owner,x,y,dir,o)=>Object.assign(spawnUnit(s,kind,owner,x,y),{dir,face:dir,ord:0,hx:x,hy:y},o);
  for(let y=54;y<76;y++)for(let x=32;x<56;x++){                          // the lake and its green shore
    const a=Math.atan2(y-65,x-43),d=Math.hypot((x-43)/8,(y-65)/7)+.13*Math.sin(a*3+1)+.07*Math.sin(a*7);
    if(d<1.42)s.map.terrain[y*W+x]=d<1?T.WATER:rnd()<.2?T.PALM:T.FERTILE;
  }
  near('keep',62,62,{ark:true});
  for(const [k,x,y] of [['madrasa',51,48],['bazaar',72,48],['kalyan',60,74],['barracks',56,62],['stables',56,68],['observatory',80,60]])near(k,x,y);
  for(let i=0;i<80;i++){
    const a=i*2.39996,r=9+2*Math.sqrt(i);
    near(RING[i%RING.length],Math.round(63+Math.cos(a)*r),Math.round(62+Math.sin(a)*r),{stage:1+i%3});
  }
  for(let i=0;i<60;i++){const a=rnd()*6.28,r=6+rnd()*18;man('peasant',0,63+Math.cos(a)*r,62+Math.sin(a)*r,rnd()*6.28,{anim:i%3?'walk':'idle'});}
  for(let i=0;i<120;i++){
    const own=i%2,n=i>>1,row=n/15|0,x=53+(n%15)*1.02+(rnd()-.5)*.3,y=own?86.3+row*1.05:85.2-row*1.05;
    man(ARMY[(row+own*2)%ARMY.length],own,x,y,own?-1.57:1.57,row<2?{anim:'attack',cd:rnd()*1.2}:{anim:'walk'});
  }
  s.time=30;s.fires=[];s.events.length=0;s.navVersion=s.mapVersion=edition+=1000;
  return s;
}
// A new game puts its own rules in place (balance.js): back to those of the battle that goes on.
export const leaveTown=state=>useRules(state.roster);
