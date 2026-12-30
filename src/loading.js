// The first thing on the page: a bar that fills while the files of the game arrive (asset-shelf.js) and the renderer sets up the land and
// its people. Only then does the title card ask for the click that leads into the menu. index.html loads this ahead of the game itself.
import { stock } from './asset-shelf.js';
import { fetchAgain } from './fetch-again.js';
import { savedFidelity } from './fidelity.js';

const PATIENCE=20000;                                      // after this long the player may go in without the rest
const $=id=>document.getElementById(id);
const mb=n=>Math.round(n/1e6);
// How full the bar is. files: 0-1 of what has to be fetched, steps: 0-1 of what is set up, share: of the whole time the files take.
export const filled=(files,steps,share)=>Math.min(1,files*share+steps*(1-share));
export const fileShare=(missing,all)=>missing?.3+.6*Math.min(1,missing/Math.max(1,all)):0;

function loadingScreen(){
  const gate=$('gate'),bar=$('gateBar'),fill=bar?.firstElementChild,text=$('gateText'),skip=$('gateSkip');
  let files=null,steps=0,most=0,running=false,playable=false,eager=false,over=false;
  function show(){
    if(over||!fill)return;
    const {all=0,size=0,done=0}=files||{},left=size>0&&done<size;
    if(files)most=Math.max(most,filled(size?done/size:1,steps,fileShare(size,all)));
    const percent=Math.min(99,Math.floor(most*100));
    fill.style.transform=`scaleX(${most})`;bar.setAttribute('aria-valuenow',percent);
    text.textContent=!files?'Loading':left?`Loading ${percent}% · ${mb(done)} of ${mb(size)} MB`:`Setting up the oasis ${percent}%`;
  }
  function finish(){
    if(over)return;
    over=true;clearTimeout(late);
    if(fill){fill.style.transform='scaleX(1)';bar.setAttribute('aria-valuenow',100);}
    if(gate){gate.classList.remove('loading');gate.setAttribute('role','button');gate.setAttribute('aria-label','Click to begin');}
  }
  let expect;const setUp=new Promise(done=>{expect=jobs=>{
    playable=true;if(eager)finish();
    let n=0;jobs=jobs.filter(Boolean);
    const step=()=>{steps=++n/(jobs.length+1);show();};step();
    done(Promise.all(jobs.map(j=>Promise.resolve(j).catch(e=>console.warn('Part of the opening is missing',e)).then(step))));
  };});
  const late=setTimeout(()=>{if(skip)skip.hidden=false;},PATIENCE);
  if(skip)skip.onclick=e=>{e.stopPropagation();eager=true;skip.disabled=true;if(playable)finish();};
  // The game's own modules go first; all lines are free once they are here.
  const stocked=stock({ultra:savedFidelity()==='ultra',lanes:()=>running?6:2,want:url=>fetchAgain(url,undefined,true),onProgress:p=>{files=p;show();}})
    .catch(e=>console.warn('The loading screen goes on without the files',e));
  Promise.all([stocked,setUp]).then(finish);
  return {expect,started(){running=true;},get over(){return over;}};
}
export const loading=typeof document==='undefined'?null:loadingScreen();
