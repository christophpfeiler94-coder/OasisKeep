import { DEFAULT_MAP, skirmishMaps } from './maps.js';
import { houseId } from './civilizations.js';
import { readRules } from './mods.js';
import { decodeChart, encodeChart } from './cartography.js';
import { DEFAULT_DIFFICULTY, DIFFICULTIES, TRAITS } from './enemy-ai.js';

// Skirmish setup is also present in saves and replays. Only restore known
// values, and rebuild imported charts before displaying their names.
export function setupOf(v,fallback=DEFAULT_DIFFICULTY){
  const chart=v?.chart?encodeChart(decodeChart(v.chart)):null;
  const catalog=skirmishMaps(chart);
  const map=typeof v?.map==='string' && Object.hasOwn(catalog,v.map)?v.map:DEFAULT_MAP;
  const valid=d=>typeof d==='string' && Object.hasOwn(DIFFICULTIES,d) && !DIFFICULTIES[d].campaign;
  const rivals=Array.isArray(v?.rivals)?v.rivals.filter(valid).slice(0,catalog[map].rivals):[];
  if(!rivals.length)rivals.push(valid(fallback)?fallback:DEFAULT_DIFFICULTY);
  const policies=rivals.map((_,i)=>Number.isInteger(v?.policies?.[i]) && TRAITS[v.policies[i]] ? v.policies[i] : i+1);
  const houses=Array.from({length:rivals.length+1},(_,i)=>houseId(v?.houses?.[i]));
  const mod=v?.mod==null?null:readRules(v.mod);
  return {map,chart,mod,rivals,policies,houses,ffa:!!v?.ffa,wonder:v?.wonder!==false,desert:v?.desert!==false};
}
export function gameOptions(sk) {
  return {map:sk.map,chart:sk.map==='workshop'?sk.chart:undefined,mod:sk.mod,policies:sk.policies,houses:sk.houses,
    teams:sk.ffa?Array.from({length:sk.rivals.length+1},(_,i)=>i):undefined,
    rules:{wonder:sk.wonder,desert:sk.desert}};
}
