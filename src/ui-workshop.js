import { MAP_W as W, MAP_H as H, LORD_COLORS } from './defs.js';
import { blankChart, chartOf, traceDunes, copyChart, brush, moveKeep, encodeChart, decodeChart, survey, TOOLS, CHART_BYTES } from './cartography.js';
import { frontier, REGIONS } from './frontier.js';
import { terrainColors, oreColor } from './atlas.js';

const inks=[...terrainColors,oreColor];
const descriptions=[
  'Erase terrain and reset its height.','Farms need a clear patch of fertile soil.','Draw rivers or lakes. Leave a land crossing.',
  'Leave a two-by-two face with an open side for a quarry.','Plant a grove near a woodcutter.',
  'Mines need two by two tiles and a clear side.','Drag over sand to raise a dune; the wind shapes it. Nobody builds on it and soldiers climb it slowly.',
  'Lower a sandy slope one stroke at a time.','Return raised sand to ground level.'
];
const ui=`<header><div><span class="kicker">SKIRMISH &nbsp; / &nbsp; CARTOGRAPHY</span><h2 id="landHeading">Map workshop</h2></div>
  <div class="landRow"><button data-cmd="undo" title="Ctrl + Z">↶ Undo</button><button data-cmd="redo" title="Ctrl + Shift + Z">↷ Redo</button>
  <button data-cmd="close" aria-label="Close workshop" title="Close workshop">✕</button></div></header>
  <div class="landSpace">
    <div class="plot">
      <canvas tabindex="0" aria-label="Editable terrain. Move with arrow keys. Paint with Space." width="1024" height="1024"></canvas>
      <div class="landRow"><output data-cmd="position">128 × 128 tiles</output><label><input type="checkbox" data-cmd="grid"> Grid</label></div>
    </div>
    <div class="palette">
      <label class="stack">Map name<input data-cmd="name" maxlength="42" autocomplete="off"></label>
      <fieldset><legend>Landscape</legend>
        <div class="landRow"><select data-cmd="region" aria-label="Terrain generator">
          ${REGIONS.map((r,i)=>`<option value="${i}">${r}</option>`).join('')}<option value="-1">Empty desert</option></select>
          <select data-cmd="count" aria-label="Keeps to generate">${[2,3,4].map(n=>`<option value="${n}">${n} keeps</option>`).join('')}</select>
        </div>
        <div class="landRow"><input type="number" aria-label="Map seed" data-cmd="seed" min="0" max="4294967295" step="1" required>
        <button data-cmd="roll" title="Random seed" aria-label="Random seed">⤨</button><button data-cmd="generate">Generate</button></div>
      </fieldset>
      <fieldset><legend>Terrain</legend>
        <div class="swatches">${TOOLS.map((t,i)=>`<button data-brush="${i}" title="${descriptions[i]}">${i<6?`<i style="background:${inks[i]}"></i>`:`<b>${['+','−','≈'][i-6]}</b>`}${t}</button>`).join('')}</div>
        <label class="landRow">Radius <input type="range" data-cmd="size" min="0" max="12" value="3"><output data-cmd="radius">3</output></label>
        <small data-cmd="tip"></small>
      </fieldset>
      <fieldset><legend>Keeps</legend>
        <div class="landRow" data-cmd="seats"></div>
        <small>Select a keep and click to move it. Keep 1 is yours. Outlined plots stay clear for buildings.</small>
      </fieldset>
      <div role="status" data-cmd="notice"></div>
    </div>
  </div>
  <footer><input type="file" hidden accept=".json,application/json" data-cmd="file">
    <button data-cmd="load">Import</button><button data-cmd="export">Export JSON</button>
    <button data-cmd="use" class="landGo">Use in skirmish →</button></footer>`;

export function workshop(app,onUse) {
  const box=document.createElement('dialog');
  box.id='workshop';box.setAttribute('aria-labelledby','landHeading');box.innerHTML=ui;
  document.body.append(box);
  const el=k=>box.querySelector('[data-cmd="'+k+'"]');
  const canvas=box.querySelector('canvas'),g=canvas.getContext('2d'),scale=canvas.width/W;
  const layer=document.createElement('canvas');layer.width=canvas.width;layer.height=canvas.height;
  const art=layer.getContext('2d');
  const sk=app.skirmish;
  let d=sk.map==='workshop'?decodeChart(sk.chart):traceDunes(chartOf(app.state,app.state.mapName||'New valley',app.seed>>>0),app.state.map);
  let tool=1,seat=-1,point=null,drag=null,valid=true;
  const undo=[],redo=[];
  const message=(text,status='')=>{el('notice').textContent=text;el('notice').className=status;};
  const radius=()=>el('size').valueAsNumber;
  const check=()=>{
    const r=survey(d);valid=!r.errors.length;
    message(r.errors[0]||r.warnings[0]||'All keeps are connected and supplied.',valid?r.warnings.length?'notice':'ok':'problem');
    el('notice').title=[...r.errors,...r.warnings].join('\n');
    el('use').disabled=el('export').disabled=!valid;
    el('undo').disabled=!undo.length;el('redo').disabled=!redo.length;
  };
  const remember=()=>{undo.push(copyChart(d));if(undo.length>48)undo.shift();redo.length=0;};
  const sync=()=>{
    el('name').value=d.name;el('seed').value=d.seed;el('count').value=d.slots.length;
    const i=REGIONS.findIndex(r=>d.name.startsWith(r+' '));
    if(i>=0)el('region').value=i;
    seat=-1;select(tool);check();draw(true);
  };
  const restore=(from,to)=>{
    if(!from.length || drag)return;
    to.push(copyChart(d));d=from.pop();sync();
  };
  el('undo').onclick=()=>restore(undo,redo);
  el('redo').onclick=()=>restore(redo,undo);
  el('name').oninput=e=>{d.name=e.target.value;check();};
  el('seed').onchange=e=>{if(e.target.checkValidity())d.seed=e.target.valueAsNumber;};
  el('roll').onclick=()=>{el('seed').value=crypto.getRandomValues(new Uint32Array(1))[0];};
  el('generate').onclick=()=>{
    if(!el('seed').reportValidity())return;
    const seed=el('seed').valueAsNumber,n=Number(el('count').value),region=Number(el('region').value);
    remember();
    const next=frontier(seed,n,Math.max(0,region));
    d=region===-1?blankChart('New valley',seed,next.slots):next;
    sync();
  };
  el('size').oninput=()=>{el('radius').value=radius();draw();};
  el('grid').onchange=()=>draw(true);
  function select(index,keep=-1){
    tool=index;seat=keep;
    for(const b of box.querySelectorAll('[data-brush]'))b.setAttribute('aria-pressed',String(seat<0 && tool===Number(b.dataset.brush)));
    const seats=el('seats');seats.replaceChildren();
    for(let i=0;i<Math.min(4,d.slots.length+1);i++){
      const b=document.createElement('button');b.style.setProperty('--flag',LORD_COLORS[i]);
      b.textContent=i<d.slots.length?String(i+1):'+ Add';
      b.title=b.ariaLabel=(i<d.slots.length?'Move':'Add')+' keep '+(i+1);
      b.setAttribute('aria-pressed',String(seat===i));b.onclick=()=>select(tool,seat===i?-1:i);
      seats.append(b);
    }
    if(d.slots.length>2){
      const b=document.createElement('button');b.textContent='− Last';b.ariaLabel='Remove last keep';
      b.onclick=()=>{remember();d.slots.pop();sync();};seats.append(b);
    }
    el('tip').textContent=seat<0?descriptions[tool]:'Click to place keep '+(seat+1)+' and clear its building plot.';
    draw();
  }
  for(const b of box.querySelectorAll('[data-brush]'))b.onclick=()=>select(Number(b.dataset.brush));

  function draw(update=false) {
    if(update){
      const ctx=art,s=scale;
      for(let y=0;y<H;y++)for(let x=0;x<W;x++) {
        const i=y*W+x;
        ctx.fillStyle=inks[d.tiles[i]];ctx.fillRect(s*x,s*y,s,s);
        if(d.rise[i]){
          const ax=(d.rise[i-1]||0)-(d.rise[i+1]||0),az=(d.rise[i-W]||0)-(d.rise[i+W]||0);
          const light=d.rise[i]*.045-(ax+az)*.068;
          ctx.fillStyle=light<0?'#52311a':'#fff3c9';ctx.globalAlpha=Math.min(.73,Math.abs(light));ctx.fillRect(s*x,s*y,s,s);ctx.globalAlpha=1;
        }
      }
      if(el('grid').checked){
        for(let i=0;i<W;i++){
          ctx.fillStyle=i%8?'#16212429':'#16212480';ctx.fillRect(i*s,0,1,H*s);ctx.fillRect(0,i*s,W*s,1);
        }
      }
      d.slots.forEach(([x,y],i)=>{
        ctx.lineWidth=3;ctx.fillStyle=LORD_COLORS[i];ctx.strokeStyle='#21180d';
        ctx.globalAlpha=.13;ctx.fillRect((x-7)*s,(y-6)*s,17*s,16*s);ctx.globalAlpha=1;
        ctx.setLineDash([6,5]);ctx.strokeRect((x-7)*s,(y-6)*s,17*s,16*s);ctx.setLineDash([]);
        ctx.beginPath();ctx.arc((x+1.5)*s,(y+1.5)*s,24,0,Math.PI*2);ctx.fill();ctx.stroke();
        ctx.font='bold 30px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff9da';
        ctx.fillText(String(i+1),(x+1.5)*s,(y+1.7)*s);
      });
    }
    g.drawImage(layer,0,0);
    if(!point)return;
    const [x,y]=point,k=y*W+x;
    el('position').value=x+', '+y+' · '+TOOLS[d.tiles[k]]+(d.rise[k]?' +'+d.rise[k]:'');
    g.beginPath();
    if(seat>=0)g.rect((x-8)*scale,(y-7)*scale,17*scale,16*scale);
    else g.arc((x+.5)*scale,(y+.5)*scale,scale*(.48+radius()),0,Math.PI*2);
    g.strokeStyle='#14201d';g.lineWidth=6;g.stroke();g.strokeStyle='#fff4d7';g.lineWidth=3;g.stroke();
  }
  const clamp=(n,max)=>Math.max(0,Math.min(max-1,n));
  function pointOf(e) {
    const rect=canvas.getBoundingClientRect();
    return [clamp(Math.floor((e.clientX-rect.left)*W/rect.width),W),clamp(Math.floor((e.clientY-rect.top)*H/rect.height),H)];
  }
  function place(){
    const next=copyChart(d),error=moveKeep(next,seat,point[0]-1,point[1]-1);
    if(error){message(error,'problem');return;}
    remember();d=next;sync();
  }
  function stroke(){
    const [x,y]=point,[sx,sy]=drag.last,n=Math.max(1,Math.abs(x-sx),Math.abs(y-sy));
    for(let i=1;i<=n;i++)brush(d,drag.tool,Math.round(sx+(x-sx)*i/n),Math.round(sy+(y-sy)*i/n),radius(),drag.seen);
    drag.last=point;draw(true);
  }
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    if(drag||!e.isPrimary || (e.button!==0 && e.button!==2))return;
    e.preventDefault();canvas.focus({preventScroll:true});point=pointOf(e);
    if(seat>=0){place();return;}
    canvas.setPointerCapture(e.pointerId);remember();
    drag={id:e.pointerId,tool:e.button===2?0:tool,last:point,seen:new Map()};stroke();
  };
  canvas.onpointermove=e=>{
    if(!e.isPrimary)return;
    const p=pointOf(e);
    if(point && point[0]===p[0] && point[1]===p[1])return;
    point=p;if(drag)stroke();else draw();
  };
  canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=e=>{
    if(drag?.id===e.pointerId){drag=null;check();}
  };
  canvas.onpointerleave=()=>{if(!drag){point=null;draw();}};
  canvas.onkeydown=e=>{
    const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowRight:[1,0],ArrowLeft:[-1,0]}[e.key];
    if(drag || (!dir && e.key!==' ' && e.key!=='Enter'))return;
    e.preventDefault();
    if(!point)point=[64,64];
    if(dir){const n=e.shiftKey?5:1;point=[clamp(point[0]+dir[0]*n,W),clamp(point[1]+dir[1]*n,H)];draw();}
    else if(seat>=0)place();else{remember();brush(d,tool,...point,radius());draw(true);check();}
  };
  box.onkeydown=e=>{
    e.stopPropagation();
    if((e.ctrlKey||e.metaKey) && !e.target.matches('input,select') && ['z','y'].includes(e.key.toLowerCase())){
      e.preventDefault();el(e.shiftKey||e.key.toLowerCase()==='y'?'redo':'undo').click();
    }
  };
  el('load').onclick=()=>el('file').click();
  el('file').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    e.target.value='';
    try{
      if(file.size>CHART_BYTES)throw Error('Choose a map smaller than 48 KB.');
      const next=decodeChart(await file.text());
      remember();d=next;sync();
    }catch(error){message(error.message,'problem');}
  };
  el('export').onclick=()=>{
    check();if(!valid)return;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(encodeChart(d),null,2)],{type:'application/json'}));
    a.download=d.name.trim().replace(/ +/g,'-')+'.oasis.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  };
  el('use').onclick=()=>{check();if(valid){onUse(encodeChart(d));box.close();}};
  el('close').onclick=()=>box.close();
  box.onclose=()=>box.remove();sync();box.showModal();
}
