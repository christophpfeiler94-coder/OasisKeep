import { STREAM } from './running-water.js';
import { routeSketch, paintRoute } from './ui-waypoints.js';
import { BUILDINGS, MAP_W, MAP_H, PLAYER } from './defs.js';
import { lordColor, idx } from './core.js';
import { LAYERS, tacticalField, tileColor, mapPoint, paintField } from './atlas.js';
import { duneBody } from './dunes.js';

const $=id=>document.getElementById(id);
const keys=Object.keys(LAYERS);
const tiles=['Sand','Fertile land','Water','Stone','Palm grove'];
const letter=i=>String.fromCharCode(65+i);
function sectorGrid(ctx,size,pixel) {
  const step=size/8;
  ctx.save();
  ctx.lineWidth=pixel*.7;
  ctx.strokeStyle='#f9efd053';
  ctx.beginPath();
  for(let n=1;n<8;n++) {
    ctx.moveTo(n*step,0);ctx.lineTo(n*step,size);
    ctx.moveTo(0,n*step);ctx.lineTo(size,n*step);
  }
  ctx.stroke();
  ctx.font='600 '+10*pixel+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#fffae7';ctx.shadowColor='#080c11';ctx.shadowBlur=2*pixel;
  for(let n=0;n<8;n++) {
    ctx.fillText(letter(n),(n+.5)*step,pixel*10);
    ctx.fillText(n+1,pixel*10,(n+.5)*step);
  }
  ctx.restore();
}
const instructions={
  terrain:'Drag to travel. Diamonds mark the keeps, shaded ridges are dunes.',
  pressure:'Wells feed nearby homes. Aqueducts from an oasis bring running water.',
  roads:'Lay continuous roads to a keep, store or market.',
  farm:'Wet canals gradually turn nearby sand into fertile land.',
  homes:'Improve access to food, water, schools and trade.',
  war:'Estimated areas of influence. Bow range changes with height and weather.',
};
function surface() {
  const canvas=document.createElement('canvas');
  canvas.width=MAP_W; canvas.height=MAP_H;
  return canvas.getContext('2d');
}
export function createMap(app) {
  const map=$('minimap'), box=$('minimapWrap'), base=surface(), paint=surface(), ctx=map.getContext('2d');
  const legend=$('mapLegend'), tabs=$('mapTabs'), readout=$('mapReadout'), expand=$('mapExpand');
  const pixels=paint.createImageData(MAP_W,MAP_H);
  let layer='terrain', expanded=false, field, pointed=null, state, rev=-1, last=-1, drag=null;
  function label() {
    const s=app.state, layerInfo=LAYERS[layer];
    if(!pointed || !expanded) {
      readout.textContent=app.net?.battle?.coop?'Alt + click to gather · Add Shift to attack or Ctrl to defend':instructions[layer];return;
    }
    const x=Math.floor(pointed.x),y=Math.floor(pointed.y),i=idx(x,y),b=s.buildings.get(s.map.occ[i]);
    let detail=layerInfo.legend[field?.[i]-1]?.[1]||'';
    const own=b?.owner===PLAYER;
    if(layer==='pressure'){
      const value=own && b.pressure!=null?b.pressure:s.water?.[PLAYER]?.field[i]||0;
      detail=value+'% pressure'+((own&&b.running)||s.water?.[PLAYER]?.stream?.[i]>=STREAM.least?' · running water':'');
    }
    if(layer==='homes' && own && b.quality!=null) detail+=' · '+b.quality+'/100';
    const name=b?BUILDINGS[b.type].label:s.map.ore?.[i]?'Iron ore':s.map.marble?.[i]?'Marble':duneBody(s.map,i)?'Dune · slow to climb, no building':tiles[s.map.terrain[i]];
    const sector=letter(Math.floor(8*x/MAP_W))+(1+Math.floor(8*y/MAP_H));
    readout.textContent=[sector,x+', '+y,name,detail].filter(Boolean).join('  ·  ');
  }
  function draw(force=false) {
    const s=app.state;
    if(!s || app.away) return;
    const remake=s!==state || rev!==s.mapVersion;
    if(remake) {
      rev=s.mapVersion; state=s;
      for(let i=0;i<MAP_W*MAP_H;i++) {
        base.fillStyle=tileColor(s.map,i);
        base.fillRect(i%MAP_W,Math.floor(i/MAP_W),1,1);
      }
    }
    if(force || remake || (layer!=='terrain' && (s.time<last || s.time-last>=(layer==='war'?.15:.45)))) {
      last=s.time;
      field=tacticalField(s,layer);
      if(field) {
        paintField(pixels.data,layer,field); paint.putImageData(pixels,0,0);
      }
      app.R.setOverlay(field?pixels.data:null);
      label();
    }
    const css=map.getBoundingClientRect().width;
    if(!css) return;
    const size=Math.min(2048, Math.ceil(css*Math.max(1.5,devicePixelRatio||1)));
    if(size!==map.width) map.width=map.height=size;
    const pixel=size/css, k=size/MAP_W;
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(base.canvas,0,0,size,size);
    if(field) {
      ctx.fillStyle='rgba(16,25,30,.54)'; ctx.fillRect(0,0,size,size);
      ctx.drawImage(paint.canvas,0,0,size,size);
    }
    if(expanded)sectorGrid(ctx,size,pixel);
    const detailed=field && layer!=='war';
    for (const b of s.buildings.values()) {
      if(detailed && field[idx(b.x,b.y)]) {
        if(expanded && b.w+b.h>2) {
          ctx.globalAlpha=.5;ctx.strokeStyle='#20302e';ctx.lineWidth=pixel;
          ctx.strokeRect(k*b.x,k*b.y,b.w*k,b.h*k);
        }
        continue;
      }
      ctx.globalAlpha=detailed?.42:b.type==='wall'||b.type==='palisade'?.68:1;
      ctx.fillStyle=lordColor(s,b.owner);
      ctx.fillRect(k*b.x,k*b.y,b.w*k,b.h*k);
    }
    ctx.globalAlpha=1;
    if(!detailed) for (const u of s.units.values()) {
      const villager=u.kind==='peasant';
      if(villager && field)continue;
      const span=Math.max(k*(villager?.49:.66),pixel*(villager?1.5:2.4));
      ctx.fillStyle=villager?(u.owner===PLAYER?'#edf5ff':'#fae2c1'):lordColor(s,u.owner);
      ctx.fillRect(u.x*k-span/2,u.y*k-span/2,span,span);
    }
    if(!detailed)paintRoute(ctx,routeSketch(s,app.sel.units),k,pixel);
    for (const id of s.keepId) {
      const b=s.buildings.get(id);
      if(!b)continue;
      const x=(b.x+b.w/2)*k,y=(b.y+b.h/2)*k,d=Math.max(4*pixel,1.52*k);
      ctx.beginPath();ctx.moveTo(x,y-d);ctx.lineTo(x+d,y);ctx.lineTo(x,y+d);ctx.lineTo(x-d,y);ctx.closePath();
      ctx.fillStyle=lordColor(s,b.owner);ctx.fill();
      ctx.strokeStyle='#241d16';ctx.lineWidth=2.3*pixel;ctx.stroke();
      ctx.strokeStyle=b.owner===PLAYER?'#fff':'#fed89a';ctx.lineWidth=1.1*pixel;ctx.stroke();
    }
    ctx.beginPath();
    app.R.viewCorners().forEach((pt,i)=>i?ctx.lineTo(pt.x*k,pt.y*k):ctx.moveTo(pt.x*k,pt.y*k));
    ctx.closePath();ctx.lineJoin='round';
    ctx.lineWidth=pixel*2.7;ctx.strokeStyle='#2125309e';ctx.stroke();
    ctx.strokeStyle='#fffae8';ctx.lineWidth=1.3*pixel;ctx.stroke();
    for(const sig of app.net?.battle?.signals||[]){
      const t=(performance.now()-sig.at)/1000;
      if(t>=7)continue;
      const x=sig.x*k,y=sig.y*k,col=sig.type==='attack'?'#ff785c':sig.type==='defend'?'#69bfff':'#ffe574';
      ctx.save();ctx.globalAlpha=Math.min(1,7-t);ctx.lineWidth=2*pixel;
      ctx.beginPath();ctx.arc(x,y,(5+9*((t*.7)%1))*pixel,0,Math.PI*2);
      ctx.strokeStyle=col;ctx.shadowColor='#080c11';ctx.shadowBlur=3*pixel;ctx.stroke();
      ctx.beginPath();ctx.arc(x,y,3.8*pixel,0,Math.PI*2);ctx.strokeStyle='#191919';ctx.stroke();
      ctx.fillStyle=col;ctx.fill();ctx.restore();
    }
  }
  function select(key) {
    if(!keys.includes(key))return;
    layer=key;
    $('mapName').textContent=LAYERS[key].label;
    legend.replaceChildren();
    for(const [color,text] of LAYERS[key].legend) {
      const el=document.createElement('span');
      el.style.setProperty('--swatch',color); el.textContent=text; legend.append(el);
    }
    for(const btn of tabs.children)btn.setAttribute('aria-pressed',String(btn.dataset.layer===key));
    draw(true);
  }
  function toggle(value=!expanded) {
    expanded=value;
    box.classList.toggle('expanded',value); expand.setAttribute('aria-expanded',String(value));
    pointed=null; label(); draw();
  }
  function cycle(step=1) { select(keys[(keys.indexOf(layer)+step+keys.length)%keys.length]); }
  for(const key of keys) {
    const btn=document.createElement('button');
    btn.dataset.layer=key;btn.textContent=LAYERS[key].label;btn.title=instructions[key];
    btn.onclick=()=>select(key);tabs.append(btn);
  }
  $('mapCycle').onclick=e=>cycle(e.shiftKey?-1:1);
  expand.onclick=()=>toggle();
  function point(e) {
    pointed=mapPoint(e.clientX,e.clientY,map.getBoundingClientRect());
    if(e.pointerId===drag){app.input?.stopFollowing();app.R.lookAt(pointed.x,pointed.y);}
    label();
  }
  map.onpointerdown=e=>{
    if(e.button!==0)return;
    if(e.altKey&&app.net?.battle?.coop){
      const p=mapPoint(e.clientX,e.clientY,map.getBoundingClientRect());
      app.net.signal(p.x,p.y,e.shiftKey?'attack':e.ctrlKey?'defend':'gather');
      e.preventDefault();return;
    }
    map.setPointerCapture(e.pointerId); drag=e.pointerId; point(e);e.preventDefault();
  };
  map.onpointermove=point;
  map.onlostpointercapture=()=>{ drag=null; };
  map.onpointerleave=()=>{pointed=null; label();};
  map.oncontextmenu=e=>e.preventDefault();
  map.ondblclick=()=>{if(expanded)toggle(false);};
  return {draw,cycle,select,toggle,get expanded(){return expanded;},get layer(){return layer;},
    reset(){drag=null; expanded=false; box.classList.remove('expanded');expand.setAttribute('aria-expanded','false');pointed=null;select('terrain');}};
}
