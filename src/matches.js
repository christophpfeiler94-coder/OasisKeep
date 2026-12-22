import { MAPS } from './maps.js';
import { newGame } from './game.js';
import { houseId } from './civilizations.js';

export const LORDS=['easy','normal','hard'];
export const slots=map=>Object.hasOwn(MAPS,map)?MAPS[map].rivals+1:2;
export const cleanName=s=>typeof s==='string' && s.replace(/[<>&"'`\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,16)||'Lord';

export function lobbyRules(c){
  if(!c||typeof c.map!=='string'||!Object.hasOwn(MAPS,c.map))return null;
  return {map:c.map,mode:c.mode==='coop'?'coop':'ffa',
    lords:(Array.isArray(c.lords)?c.lords:[]).filter(d=>LORDS.includes(d)).slice(0,3),
    speed:c.speed===2?2:1,wonder:c.wonder!==false,desert:c.desert!==false};
}

// Keep both sides of lockstep and the replay viewer on one match setup.
export function match(origin){
  const cfg=lobbyRules(origin?.rules),n=origin?.names?.length,me=origin?.me;
  if(!cfg||!Array.isArray(origin.names)||n<2||n>slots(cfg.map)||n>4||!Number.isInteger(me)||me<0||me>=n)
    throw Error('Invalid seats in the recorded battle.');
  const names=origin.names.map(cleanName);
  for(let i=0;i<n;i++){
    const stem=names[i].slice(0,13);
    for(let j=2;names.indexOf(names[i])<i;j++)names[i]=stem+' '+j;
  }
  const lords=cfg.lords.slice(0,slots(cfg.map)-n);
  const humans=names.map((_,i)=>i),total=n+lords.length;
  const coop=cfg.mode==='coop'&&lords.length>0;
  const teams=Array.from({length:total},(_,o)=>coop?(o<n?0:1):o);
  const houses=teams.map((_,i)=>houseId(origin.houses?.[i]));
  const rules={wonder:cfg.wonder,desert:cfg.desert};
  const opts={map:cfg.map,humans,me,teams,houses,names:names.concat(lords.map(()=>null)),rules};
  return {names,humans,lords,coop,setup:{...cfg,lords},houses,create:(more)=>newGame(origin.seed>>>0,lords,{...opts,...more})};
}
