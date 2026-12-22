// Skirmish rules are declarative and scoped to one world. Nothing supplied
// by a player is imported as JS, assigned onto shared definitions or fetched.
import { BUILDINGS, UNITS } from './defs.js';
export const RULE_FORMAT='oasis-keep-rules',RULE_VERSION=1,MAX_RULE_BYTES=32*1024;
export const goods=['gold','wood','stone','iron','bread','dates','fish','cheese','bows','spears','swords','leather','crossbows','armour'];
export const troops=Object.keys(UNITS).filter(k=>k!=='peasant'&&!UNITS[k].siege);
export const workshops=Object.keys(BUILDINGS).filter(k=>BUILDINGS[k].workers||BUILDINGS[k].fields);
export const seasons=['spring','summer','autumn','winter'];
export const fronts=['rain','storm','locusts','snow'];
export const factors={
  research:['Research speed',.25,4],
  spoilage:['Food spoilage',0,3],
  damage:['Damage to buildings',.25,3]
};
const keys=['format','version','name','description','season','supplies','army','production','health','weather',...Object.keys(factors)];
const object=(o,label)=>{
  if(!o||typeof o!=='object'||Array.isArray(o))throw Error('Use an object for '+label+'.');
  return o;
};
function fields(o,known){
  for(const key of Object.keys(o))if(!known.includes(key))throw Error('Unknown rule “'+key.slice(0,40)+'”.');
}
function number(v,label,min,max,int=false){
  if(!Number.isFinite(v)||v<min||v>max||int&&!Number.isInteger(v))
    throw Error(label+' needs '+(int?'a whole number':'a value')+' from '+min+' to '+max+'.');
  return v;
}
function string(v,label,max){
  if(typeof v!=='string'||!v.trim()||v.length>max||/[<>&\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(v))
    throw Error('Use plain text for '+label+' (1–'+max+' characters).');
  return v.trim();
}
function values(input,key,choices,min,max,int=false){
  if(input[key]===undefined)return {};
  const data=object(input[key],key);
  fields(data,choices);
  const out={};
  // Canonical key order also fixes the order of spawned units.
  for(const label of choices)if(Object.hasOwn(data,label))
    out[label]=number(data[label],label,min,max,int);
  return out;
}

export function readRules(value){
  if(typeof value==='string'){
    if(value.length>MAX_RULE_BYTES)throw Error('Choose a rules file under 32 KiB.');
    try{value=JSON.parse(value);}catch{throw Error('Choose a valid JSON rules file.');}
  }
  object(value,'battle rules');
  if(value.format!==RULE_FORMAT||value.version!==RULE_VERSION)throw Error('Choose an Oasis Keep rules file, version 1.');
  fields(value,keys);
  const out={format:RULE_FORMAT,version:RULE_VERSION,name:string(value.name,'the title',48)};
  if(value.description!==undefined)out.description=string(value.description,'the description',240);
  if(value.season!==undefined){
    if(!seasons.includes(value.season))throw Error('Choose spring, summer, autumn or winter.');
    out.season=value.season;
  }
  for(const [key,[title,lo,hi]] of Object.entries(factors)){
    if(value[key]!==undefined)out[key]=number(value[key],title,lo,hi);
  }
  const dict={
    supplies:values(value,'supplies',goods,0,5000,true),
    army:values(value,'army',troops,0,32,true),
    production:values(value,'production',workshops,.25,4),
    health:values(value,'health',Object.keys(UNITS),.25,3),
  };
  if(Object.values(dict.army).reduce((a,b)=>a+b,0)>48)throw Error('Add at most 48 soldiers per lord.');
  for(const [k,v] of Object.entries(dict))if(Object.keys(v).length)out[k]=v;
  if(value.weather!==undefined){
    if(!Array.isArray(value.weather)||value.weather.length>32)throw Error('Schedule at most 32 weather events.');
    let last=-1;
    out.weather=value.weather.map(row=>{
      fields(object(row,'each weather event'),['at','type']);
      const at=number(row.at,'Weather time',0,43200,true);
      if(at<=last)throw Error('Schedule weather events in increasing order.');
      if(!fronts.includes(row.type))throw Error('Weather must be rain, storm, locusts or snow.');
      last=at;
      return {at,type:row.type};
    });
  }
  return out;
}
export function makeRules(name,values={}){
  return readRules({format:RULE_FORMAT,version:RULE_VERSION,name,...values});
}
export const PRESETS=[
  makeRules('The Silk Road',{
    description:'Rich caravans arrive at every keep. Build a trading town through two early rains and a summer sandstorm.',
    supplies:{wood:80,stone:40,gold:320,dates:20},production:{datefarm:1.5,teafarm:1.5,chaikhana:1.5},
    research:1.3,weather:[{at:16,type:'rain'},{at:78,type:'rain'},{at:145,type:'storm'}]
  }),
  makeRules('Winter siege',{
    description:'Snow settles over the valley. Companies of archers and spearmen defend stone ramparts while crops grow slowly.',
    season:'winter',army:{archer:8,spearman:10},supplies:{wood:90,stone:160,bread:55},
    damage:.7,production:{wheatfarm:.8},spoilage:.5,weather:[{at:0,type:'snow'},{at:70,type:'snow'},{at:165,type:'snow'}]
  }),
  makeRules('Riders at dawn',{
    description:'All lords begin with cavalry and a field healer. Fortifications fall faster. A sandstorm covers the first march.',
    season:'summer',army:{horsearcher:6,camelknight:4,hakim:1},supplies:{gold:100},
    damage:1.35,health:{horsearcher:1.2,camelknight:1.2},weather:[{at:9,type:'storm'}]
  })
];
