import { PLAYER } from './defs.js';

// Draw one path per order, even when a selection contains hundreds of units.
// Keep branches when a platoon splits and connect them again at a shared stop.
function objective(s,id) {
  const b=s.buildings.get(id);
  if(b)return {x:b.x+b.w/2,y:b.y+b.h/2};
  return s.units.get(id);
}
export function routeSketch(s,selected) {
  if(!selected.size)return null;
  const previous=new Map(),edges=[],points=[];
  for(const {ids,cmd,owner} of s.mil?.pendingOrders||[]){
    if(owner!==PLAYER)continue;
    const pos=cmd[0]==='attack'?objective(s,cmd[1]):{x:cmd[1],y:cmd[2]};
    if(!pos)continue;
    const dest={x:pos.x,y:pos.y,attack:cmd[0]!=='move',index:1};
    const incoming=new Set();
    let x=0,y=0,dx=0,dy=0,n=0;
    for(const id of ids){
      if(!selected.has(id))continue;
      const u=s.units.get(id);
      if(!u||u.owner!==PLAYER)continue;
      const from=previous.get(id);
      previous.set(id,dest);
      if(from){
        incoming.add(from);
        dest.index=Math.max(dest.index,from.index+1);
      }else{
        const t=u.ord===1?{x:u.dx,y:u.dy}:objective(s,u.ou||u.ob)||u;
        x+=u.x;y+=u.y;dx+=t.x;dy+=t.y;n++;
      }
    }
    if(!n&&!incoming.size)continue;
    if(n){
      const start={x:x/n,y:y/n},now={x:dx/n,y:dy/n,index:0};
      if(Math.hypot(now.x-start.x,now.y-start.y)>.6){
        edges.push([start,now]);
        points.push(now);
      }
      incoming.add(now);
    }
    for(const from of incoming)edges.push([from,dest]);
    points.push(dest);
  }
  // followers: one line from each party to the unit it marches behind
  const parties=new Map();
  for(const id of selected){
    const u=s.units.get(id);if(!u?.escort||u.owner!==PLAYER||previous.has(id))continue;
    const p=parties.get(u.escort)||{x:0,y:0,n:0};p.x+=u.x;p.y+=u.y;p.n++;parties.set(u.escort,p);
  }
  for(const [id,p] of parties){
    const t=s.units.get(id);if(!t)continue;
    const lead={x:t.x,y:t.y,index:0};edges.push([{x:p.x/p.n,y:p.y/p.n},lead]);points.push(lead);
  }
  return points.length?{edges,points}:null;
}

export function paintRoute(ctx,sketch,k,pixel) {
  if(!sketch)return;
  ctx.save();
  ctx.beginPath();
  for(const [a,b] of sketch.edges){ctx.moveTo(a.x*k,a.y*k);ctx.lineTo(b.x*k,b.y*k);}
  ctx.strokeStyle='#261e14';ctx.lineWidth=2.8*pixel;ctx.stroke();
  ctx.strokeStyle='#ffd992';ctx.lineWidth=1.5*pixel;ctx.stroke();
  for(const p of sketch.points){
    ctx.beginPath();ctx.arc(p.x*k,p.y*k,(p.index?2.75:1.75)*pixel,0,Math.PI*2);
    ctx.strokeStyle='#2d211b';ctx.stroke();ctx.fillStyle=p.attack?'#ff8762':'#fff3c8';ctx.fill();
  }
  ctx.restore();
}

function element(tag,attrs={}){
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
  return el;
}
export function routeDisplay(app,canvas){
  const svg=element('svg',{id:'orderRoute','aria-hidden':'true',class:'hidden'});
  const outline=element('path',{stroke:'#281d15','stroke-width':4,opacity:.75});
  const trail=element('path',{stroke:'#ffdb93','stroke-width':2,'stroke-dasharray':'7 5'});
  const icons=[];
  svg.append(outline,trail);canvas.after(svg);
  function marker(){
    const node=element('g');
    node.append(element('circle',{r:11,stroke:'#ffdf9a','stroke-width':1.7}),
      element('text',{y:4,'text-anchor':'middle',fill:'#fff6d8'}));
    svg.append(node);
    return node;
  }
  let visible=false;
  return function draw(){
    const sketch=!app.overlayOpen()&&!app.ui.atlas.expanded&&routeSketch(app.state,app.sel.units);
    if(!sketch){
      if(visible){svg.classList.add('hidden');visible=false;}
      return;
    }
    if(!visible){svg.classList.remove('hidden');visible=true;}
    const project=p=>{
      if(!p.screen){
        const out={};
        out.valid=app.R.projectGround(p.x,p.y,out);
        p.screen=out;
      }
      return p.screen;
    };
    let d='';
    for(const [from,to] of sketch.edges){
      const a=project(from),b=project(to);
      if(a.valid&&b.valid)d+=`M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
    }
    if(trail.getAttribute('d')!==d){trail.setAttribute('d',d);outline.setAttribute('d',d);}
    let n=0;
    for(const p of sketch.points){
      const q=project(p);if(!q.valid)continue;
      const g=icons[n]??=marker();n++;
      g.style.display='';
      g.setAttribute('transform',`translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})`);
      const key=p.index+':'+p.attack;
      if(g.dataset.key===key)continue;
      g.dataset.key=key;
      g.firstChild.setAttribute('r',p.index?11:5);
      g.firstChild.setAttribute('fill',p.attack?'#923924':'#16443d');
      g.lastChild.textContent=p.index||'';
    }
    for(;n<icons.length;n++)icons[n].style.display='none';
  };
}
