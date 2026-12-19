// A campaign record contains only the best time and most stars won in
// each battle. Neither army state nor the option to unlock missions travels
// with it. Cosmetic standards are derived from these scores.
export const RECORD_LIMIT=16*1024;
export const HONOURS=[
  {id:'palm',name:'First Light',goal:'Win a campaign battle.',field:'#07595b',won:r=>r.wins>0},
  {id:'lotus',name:'Lotus of the Wells',goal:'Complete every side goal in one victory.',field:'#64416c',won:r=>r.perfect>0},
  {id:'caravan',name:'Silk Road',goal:'Collect 12 campaign stars.',field:'#803720',won:r=>r.stars>=12},
  {id:'fortress',name:'The Red Keep',goal:'Win all seven Blue Banner battles.',field:'#143f79',won:r=>r.chapters['blue-banner'].complete},
  {id:'cypress',name:'Garden of Kings',goal:'Win all eight King of Kings battles.',field:'#165233',won:r=>r.chapters.persia.complete},
  {id:'solar',name:'Crown of the Sun',goal:'Earn every star in both campaigns.',field:'#82212d',won:r=>r.stars===r.total}
];
export const possibleStars=m=>1+m.objectives.filter(o=>o.bonus).length;
const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v,allowed)=>object(v)&&Object.keys(v).every(k=>allowed.includes(k));
const validTime=n=>Number.isSafeInteger(n)&&n>=0&&n<=31536000;
const invalid=()=>{throw Error('Choose an Oasis Keep campaign record exported by this version.');};

export function scores(c,source,strict=false){
  const done={};
  if(!object(source)){
    if(strict)invalid();
    return done;
  }
  for(const [id,value] of Object.entries(source)){
    const m=c.missions.find(x=>x.id===id);
    const stars=!strict&&value?.stars==null?1:value?.stars;
    if(!m||!keys(value,['t','stars'])||!validTime(value.t)||!Number.isInteger(stars)||stars<1||stars>possibleStars(m)){
      if(strict)invalid();
      continue;
    }
    done[id]={t:value.t,stars};
  }
  return done;
}

export function career(campaigns,memory){
  const result={wins:0,stars:0,total:0,perfect:0,chapters:{}};
  for(const c of campaigns){
    const done=memory[c.id].done;
    const chapter={wins:0,stars:0,total:0,battles:c.missions.length};
    for(const m of c.missions){
      const max=possibleStars(m),score=done[m.id];
      chapter.total+=max;
      if(!score)continue;
      chapter.wins++;chapter.stars+=score.stars;
      if(max>1&&score.stars===max)result.perfect++;
    }
    chapter.complete=chapter.wins===chapter.battles;
    result.chapters[c.id]=chapter;
    for(const key of ['wins','stars','total'])result[key]+=chapter[key];
  }
  result.unlocked=HONOURS.filter(h=>h.won(result)).map(h=>h.id);
  return result;
}

export function better(a,b){
  return a?{t:Math.min(a.t,b.t),stars:Math.max(a.stars,b.stars)}:{...b};
}
export function archive(campaigns,memory,standard){
  const chapters=Object.fromEntries(campaigns.map(c=>[c.id,scores(c,memory[c.id].done)]));
  return JSON.stringify({format:'OasisKeep.Campaigns',version:1,chapters,standard},null,2);
}
export function combine(text,campaigns,memory,selected){
  if(typeof text!=='string'||text.length>RECORD_LIMIT)invalid();
  let src;
  try {src=JSON.parse(text);}catch{invalid();}
  const ids=campaigns.map(c=>c.id);
  if(!keys(src,['format','version','chapters','standard'])||src.format!=='OasisKeep.Campaigns'||src.version!==1||
    !keys(src.chapters,ids)||!ids.every(id=>Object.hasOwn(src.chapters,id)))invalid();
  // Validate both campaigns before touching the local record. Merging
  // never removes victories, changes options or lowers a personal best.
  const incoming={},merged={};
  let wins=0,improved=0;
  for(const c of campaigns){
    const done=scores(c,src.chapters[c.id],true);
    incoming[c.id]={done};
    const chapter={...memory[c.id].done};
    for(const [id,value] of Object.entries(done)){
      const prev=chapter[id];
      if(!prev)wins++;
      else if(value.t<prev.t||value.stars>prev.stars)improved++;
      chapter[id]=better(prev,value);
    }
    merged[c.id]={done:chapter};
  }
  if(src.standard!==null&&!career(campaigns,incoming).unlocked.includes(src.standard))invalid();
  return {merged,wins,improved,standard:selected||src.standard};
}
