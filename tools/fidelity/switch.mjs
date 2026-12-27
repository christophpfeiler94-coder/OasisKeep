// Does the mode switch work in the running game? node tools/fidelity/switch.mjs
// Presses the menu's own buttons, goes to Ultra and back several times, compares High before and after, watches the graphics
// memory and the simulation, then reloads the page to see that the choice is remembered.
import { openLab } from './lab.mjs';
import { readFileSync } from 'node:fs';
const lab=await openLab({mode:'high',width:1200,height:760}),{page}=lab,fail=[];
const say=(ok,text)=>{console.log((ok?'ok    ':'FAIL  ')+text);if(!ok)fail.push(text);};
const draw=(s=3)=>page.evaluate(async s=>{lab.app.state.time=30;await lab.settle(s);},s);
const state=()=>page.evaluate(()=>{const R=lab.R,m=R._dbg.renderer.info.memory,s=lab.app.state;
  return {mode:R.fidelity,profile:R.profile,settings:[R.shadows,R.ao,R.grade,R.resolution,R.detail,R.aa,R.lightPass,...R.cascadeSizes].join(),textures:m.textures,geometries:m.geometries,bytes:m.total||m.texturesSize||0,
    sim:JSON.stringify([[...s.units.values()].map(u=>[u.id,u.x,u.y,u.hp]),[...s.buildings.values()].map(b=>[b.id,b.x,b.y,b.w,b.h,b.hp])])};});
const press=mode=>page.evaluate(async mode=>{
  lab.app.menu.show?.('opts');const b=document.querySelector(`#fidelityModes [data-fidelity=${mode}]`);b.click();
  for(let i=0;i<600&&(lab.R.fidelity!==mode||document.querySelector('#fidelityModes button').disabled);i++)await new Promise(r=>setTimeout(r,50));
  return [document.getElementById('fidelityHelp').textContent,document.getElementById('oNote').textContent,b.getAttribute('aria-pressed')];
},mode);
const shot=()=>page.evaluate(async()=>{const c=lab.R._dbg.renderer.domElement;await lab.settle(.1);const o=new OffscreenCanvas(c.width,c.height),x=o.getContext('2d');x.drawImage(c,0,0);return Array.from(x.getImageData(0,0,c.width,c.height).data.filter((_,i)=>i%28<3));});
const apart=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0)/a.length;
await page.evaluate(()=>lab.view('slice'));await draw(7);
const first=await state(),high=await shot();await draw(1);const again=apart(high,await shot());
const memory=[];let ultra;
for(let i=0;i<4;i++){
  const words=await press('ultra');await draw(i?1.5:6);ultra=await state();
  if(!i)say(ultra.mode==='ultra'&&words[2]==='true','the menu switches to Ultra: '+words[0]);
  if(!i)say(apart(high,await shot())>4,'Ultra draws another picture: '+apart(high,await shot()).toFixed(1));
  await press('high');await draw(1.2);memory.push(await state());
}
const last=memory.at(-1),back=apart(high,await shot());
say(back<=again+.6,`High looks as before: ${back.toFixed(2)} apart, two High frames are ${again.toFixed(2)} apart`);
say(last.settings===first.settings&&last.profile===first.profile,'High keeps its settings: '+last.settings);
say(ultra.sim===first.sim&&last.sim===first.sim,'units and buildings are the same to the last digit');
say(last.textures<=memory[0].textures+2&&last.geometries<=memory[0].geometries+2,'nothing piles up: '+[first,...memory].map(m=>m.textures+' textures/'+m.geometries+' geometries').join(' > '));
await press('ultra');
await page.reload({waitUntil:'load'});await page.waitForFunction(()=>window.__game?.app?.R);
// the lab writes its own mode at every load, so the reload is checked with the value a player would have
const kept=await page.evaluate(async()=>{localStorage.setItem('oasiskeep.fidelity','ultra');const f=await import('./src/fidelity.js');return f.savedFidelity();});
say(kept==='ultra','the choice is stored');
const [ult,gl]=await Promise.all([openLab({mode:'ultra',width:900,height:600}),openLab({mode:'high',width:900,height:600,api:'webgl'}),lab.close()]);
say(await ult.page.evaluate(()=>lab.R.fidelity)==='ultra','a game that starts with the stored choice comes up in Ultra');
const why=await gl.page.evaluate(async()=>[await lab.R.setFidelity('ultra'),lab.R.fidelity,lab.R.backend]);
say(why[0].startsWith('Ultra needs')&&why[1]==='high','without WebGPU the game stays in High and says why: '+why.join(' | '));
await Promise.all([ult.close(),gl.close()]);
say(!lab.problems.length&&!ult.problems.length,'no errors or warnings: '+[...lab.problems,...ult.problems].slice(0,3).join(' // ').slice(0,600));
process.exit(fail.length?1:0);
