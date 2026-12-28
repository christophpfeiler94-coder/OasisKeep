// Options → Graphics → "Find my best settings": which look this computer draws at 60 frames a second in a grown town with a battle
// at its gate. Each look is drawn as fast as the machine can, so that a screen of 60 Hz does not hide how much room is left.
// Here are the rules and the applying; the renderer lends itself as R.trial and the scene is src/test-town.js.
import { PROFILES, sharpRatio } from './render-quality.js';
import { ULTRA_CHOICES, ultraOptions } from './fidelity.js';

export const TARGET=1000/60;
export const LIMIT=TARGET*.9;                  // a warm laptop is slower than one that has just begun
const GAME=2;                                  // ms the rules and the interface take of the processor, which the standing test town does not
const ROOM=.8;                                 // of the limit: with less left than this, a much heavier look is not worth fetching
const most=Object.fromEntries(Object.entries(ULTRA_CHOICES).map(([k,v])=>[k,k==='scale'?'smooth':v.includes('ultra')?'ultra':'high']));
export const LOOKS={
  low:{name:'Low',profile:'Low'},
  medium:{name:'Medium',profile:'Medium'},
  high:{name:'High',profile:'High'},
  ultra:{name:'Ultra',profile:'Ultra'},
  cinematic:{name:'Cinematic',profile:'Cinematic'},
  fidelity:{name:'Ultra Fidelity',options:ultraOptions()},
  fullest:{name:'Ultra Fidelity, everything at its highest',options:ultraOptions(most)},
};

// How sharp a look has to be to count: a quarter more than one pixel a point on a dense screen, all pixels of a plain one, and
// never more than those of a 1440p screen, below which "smooth" takes over by itself.
export function goodRatio(width,height,density){
  return Math.min(density>1?Math.min(density,1.25):density,Math.sqrt(2560*1440/Math.max(1,width*height)));
}
const middle=(list,p=.5)=>{const s=[...list].sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.floor(s.length*p))];};
// views: for each camera, the time and the processor's share per frame of every batch. The slower view decides. Another program
// at work only ever adds time, so the quicker third of the batches tells what the machine can do; uneven says that they differed a lot.
export function judge(views){
  let ms=0,cpu=0,uneven=false;
  for(const v of views){
    const t=v.map(b=>b.ms);
    ms=Math.max(ms,middle(t,.3));cpu=Math.max(cpu,middle(v.map(b=>b.cpu),.3));uneven||=middle(t,.75)>middle(t,.25)*1.3;
  }
  ms=Math.max(ms,cpu+GAME);
  return {ms,fps:1000/ms,ok:ms<=LIMIT,uneven};
}

// Begins in the middle and goes only one way from there, so that few looks have to be made ready. measure(look,ratio) gives judge()'s
// answer, or null if the look could not be loaded.
export async function findBest({width,height,density,ultra=true,measure}){
  const good=goodRatio(width,height,density),rows=[];
  const test=async(key,ratio=good,sharp=false)=>{
    const r=await measure(LOOKS[key],ratio);
    const row={key,name:LOOKS[key].name+(sharp?', extra sharp':''),sharp,...(r||{ok:false,failed:true})};
    rows.push(row);return row;
  };
  let best=null;const first=await test('high');
  if(first.ok){
    best=first;
    const climb=async key=>{const r=await test(key);if(r.ok)best=r;return r.ok;};
    const roomy=first.ms<LIMIT*ROOM;
    if(roomy&&ultra&&await climb('fidelity')){if(best.ms<LIMIT*ROOM)await climb('fullest');}
    else if(!(roomy&&await climb('cinematic')))await climb('ultra');
    // more pixels than the screen has, where there is plenty of room
    const fine=sharpRatio(width,height,density);
    if(best.key!=='high'&&best.ms<LIMIT*.7&&fine>good*1.1){const r=await test(best.key,fine,true);if(r.ok)best=r;}
  }else for(const key of ['medium','low']){const r=await test(key);if(r.ok){best=r;break;}}
  return {best:setting(best?.key||'low',!!best?.sharp,{width,height,density}),fps:best?.fps??rows.at(-1).fps,enough:!!best,rows,
    disturbed:rows.some(r=>r.uneven)||!first.ok&&rows.at(-1).ms>first.ms};                      // a lighter look cannot take longer
}
// What the second click sets. "Smooth" keeps to the pixels the machine manages while one plays; it is left only for a look with room
// for more, and for the lightest on a screen so large that even its least would be too many.
export function setting(key,sharp,{width,height,density}){
  const look=LOOKS[key],vast=density<=1&&width*height*.85**2>2560*1440;
  const resolution=sharp?'sharp':look.profile&&vast?(key==='low'?'1080p':'1440p'):'smooth';
  return {key,name:look.name,resolution,...(look.profile?{profile:look.profile}:{options:{...look.options,scale:resolution}})};
}
export function inUse(R,best){
  if(best.options)return R.fidelity==='ultra'&&Object.keys(best.options).every(k=>R.ultraOptions[k]===best.options[k]);
  const p=PROFILES[best.profile];
  return R.fidelity==='high'&&R.profile===best.profile&&R.resolution===best.resolution&&R.shadows===p.shadows&&R.ao===p.ao&&
    (R.grade==='on')===p.grade&&R.detail==='auto'&&R.aa==='Auto'&&R.lightPass==='Auto';
}
// Resolves with '' or with the reason it could not be done.
export async function applyBest(R,best){
  if(best.options)return R.setFidelity('ultra',best.options);
  if(R.fidelity==='ultra')await R.setFidelity('high');
  R.setProfile(best.profile);R.setResolution(best.resolution);
  return '';
}

export class Stopped extends Error{}
const AHEAD=2,SPAN=200,VIEW=1600;              // frames under way at once; ms timed together and ms for each camera
// Draws the test town with one look after another. stop() tells why to give up, if at all; onLook(look) before each.
export async function measureBest(app,{stop=()=>'',onLook=()=>{}}={}){
  const {R}=app,canvas=document.getElementById('view'),cam={...R.cam};
  const {testTown,VIEWS,leaveTown}=await import('./test-town.js');
  const town=testTown();
  const check=()=>{const why=stop();if(why)throw new Stopped(why);};
  const aim=v=>Object.assign(R.cam,VIEWS[v]);
  // The next frame is handed over before the last one is done, without a pause in between: a graphics card that gets to rest
  // slows its clock, and then looks weaker than it is. The page stays alive, as every wait for the card lets it have its turn.
  const flight=[];
  async function span(){
    const t0=performance.now();let cpu=0,n=0;
    do{
      check();
      const t=performance.now();R.trial.draw(town);cpu+=performance.now()-t;n++;
      flight.push(R.trial.done());
      if(flight.length>=AHEAD)await flight.shift();
    }while(performance.now()-t0<SPAN);
    return {ms:(performance.now()-t0)/n,cpu:cpu/n};
  }
  // One camera until its pace no longer changes: models, surfaces and shaders are there and the card has picked up speed.
  async function steadyPace(ready,most){
    const from=performance.now();let last=[];
    while(performance.now()-from<most){
      const {ms}=await span();
      last=ready()?[...last,ms].slice(-6):[];
      if(last.length>=6&&Math.max(...last)<Math.min(...last)*1.15)return;
    }
  }
  let fresh=true;                              // the first look also waits for the town's models
  async function measure(look,ratio){
    onLook(look);
    let state='';R.trial.set(look,ratio).then(()=>{state='ready';},e=>{console.warn('[Oasis Keep] '+look.name+' could not be measured.',e);state='failed';});
    const from=performance.now();
    while(!state&&performance.now()-from<90000)await span();
    if(state!=='ready')return null;
    const views=[];
    for(let v=0;v<VIEWS.length;v++){
      aim(v);await steadyPace(()=>R.trial.settled,fresh?30000:12000);fresh=false;
      const seen=[],start=performance.now();
      while(seen.length<3||performance.now()-start<VIEW)seen.push(await span());
      views.push(seen);
    }
    return judge(views);
  }
  app.measuring=true;                          // the game's own loop waits (main.js)
  try{
    await R.trial.begin();aim(0);
    R.lightOverride('Daylight');
    return await findBest({width:canvas.clientWidth||innerWidth,height:canvas.clientHeight||innerHeight,
      density:Math.min(2,window.devicePixelRatio||1),ultra:!R.ultraBlocked,measure});
  }finally{
    await Promise.all(flight);
    try{await R.trial.end();}finally{
      R.lightOverride(null);Object.assign(R.cam,cam);
      leaveTown(app.state);
      R.reset(app.state);R.setSelection(app.sel.units,app.sel.building,app.sel.group);
      app.measuring=false;
    }
  }
}
