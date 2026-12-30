// The tops of one's own walls, stairs and gates as something to walk on: for the player in the first person only. Read from the same
// neighbours the walls are drawn by (render.js putWall, placeStairs), so that the way runs where the paving does.
import { MAP_W, MAP_H, PLAYER } from './defs.js';
import { STAIR_DIR, stairRun } from './stair-kit.js';

const ORTH=[[1,0],[0,1],[-1,0],[0,-1]],DIAG=[[1,1],[1,-1],[-1,1],[-1,-1]];
export const WALK=1.03,BROAD=.91,HALF=.17;         // the height of a wall-walk, of the paving of a broad wall, and half the width between the battlements
const CONNECTS=new Set(['wall','tower','watchtower','bastion','gatehouse','greatgate','keep']);
export const buildingAt=(state,x,y)=>x<0||y<0||x>=MAP_W||y>=MAP_H?null:state.buildings.get(state.map.occ[y*MAP_W+x])||null;
const mine=(state,x,y)=>{const b=buildingAt(state,x,y);return b&&b.owner===PLAYER?b:null;};
const joins=(state,x,y)=>{const b=mine(state,x,y);return b&&CONNECTS.has(b.type)?b:null;},wall=(state,x,y)=>{const b=mine(state,x,y);return b?.type==='wall'?b:null;};
export const broad=(state,b)=>DIAG.some(([dx,dy])=>wall(state,b.x+dx,b.y)&&wall(state,b.x,b.y+dy)&&wall(state,b.x+dx,b.y+dy));

/** The middle lines of a narrow wall: [[x0,y0,x1,y1]…]. They end where a tower, a gate or the open begins. */
export function lines(state,b){
  const cx=b.x+.5,cy=b.y+.5,out=[],con=ORTH.filter(([dx,dy])=>joins(state,b.x+dx,b.y+dy)||stairsTo(state,b,dx,dy));
  for(const [dx,dy] of con){
    const n=joins(state,b.x+dx,b.y+dy);if(!n)continue;
    if(n.type==='watchtower'||n.type==='bastion'){ // the last piece turns towards the middle of the round tower
      const ax=cx+dx*.35,ay=cy+dy*.35,mx=n.x+n.w/2,my=n.y+n.h/2,far=Math.hypot(mx-ax,my-ay),t=Math.max(0,far-(n.type==='bastion'?1.02:.42))/far;out.push([cx,cy,ax,ay],[ax,ay,ax+(mx-ax)*t,ay+(my-ay)*t]);
    }else{const reach=n.type==='tower'?.80:n.type==='gatehouse'?.72:n.type==='greatgate'?.60:.5;out.push([cx,cy,cx+dx*reach,cy+dy*reach]);}
  }
  const walls=con.filter(([dx,dy])=>joins(state,b.x+dx,b.y+dy));
  for(const [dx,dy] of DIAG)if(wall(state,b.x+dx,b.y+dy)&&!joins(state,b.x+dx,b.y)&&!joins(state,b.x,b.y+dy))out.push([cx,cy,cx+dx*.5,cy+dy*.5]);
  if(!out.length)out.push([cx-.4,cy,cx+.4,cy]);else if(out.length===1&&walls.length===1)out.push([cx,cy,cx-walls[0][0]*.33,cy-walls[0][1]*.33]);
  return out;
}
// Does a stair come up on this side?
function stairsTo(state,b,dx,dy){const s=mine(state,b.x+dx,b.y+dy);if(s?.type!=='stairs')return false;const [ox,oy]=STAIR_DIR[(s.rot||0)&3];return ox===-dx&&oy===-dy;}
const near=([x0,y0,x1,y1],x,y)=>{const dx=x1-x0,dy=y1-y0,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((x-x0)*dx+(y-y0)*dy)/l)):0;return Math.hypot(x-x0-dx*t,y-y0-dy*t);};

// How far a flight goes into what it leads onto (render.js stairReach).
function reach(state,s){
  const [dx,dy]=STAIR_DIR[(s.rot||0)&3],n=mine(state,s.x+dx,s.y+dy);if(!n)return 0;
  if(n.type==='tower'||n.type==='bastion')return .36;if(n.type!=='wall')return 0;if(broad(state,n))return .14;
  const along=dx?joins(state,n.x+1,n.y)||joins(state,n.x-1,n.y):joins(state,n.x,n.y+1)||joins(state,n.x,n.y-1),cross=dx?joins(state,n.x,n.y+1)||joins(state,n.x,n.y-1):joins(state,n.x+1,n.y)||joins(state,n.x-1,n.y);
  return along&&!cross?.06:.42;
}
/** The flight on this tile, along its rise from the middle of the tile: { from, to, dir } */
export function flightOf(state,s){
  const {run}=stairRun(s,(x,y)=>buildingAt(state,x,y)),to=.49+Math.max(...run.map(q=>reach(state,q))),L=Math.min(to+.49,1.274);return {from:to-L,to,len:L,dir:STAIR_DIR[(s.rot||0)&3]};
}
/** Everything of walls and stairs to stand on at a place: [{h}] */
export function rampart(state,x,y){
  const out=[],tx=Math.floor(x),ty=Math.floor(y);
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
    const b=mine(state,tx+i,ty+j);if(!b)continue;
    if(b.type==='wall'){
      if(broad(state,b)){
        if(i||j)continue;const u=x-b.x-.5,v=y-b.y-.5;
        if(ORTH.every(([dx,dy])=>u*dx+v*dy<(joins(state,b.x+dx,b.y+dy)||stairsTo(state,b,dx,dy)?.501:.24)))out.push({h:BROAD});
      }else if(lines(state,b).some(l=>near(l,x,y)<HALF))out.push({h:WALK});
    }else if(b.type==='stairs'){
      const f=flightOf(state,b),[dx,dy]=f.dir,u=x-b.x-.5,v=y-b.y-.5,t=u*dx+v*dy,side=Math.abs(u*dy-v*dx);
      // from the last step he goes on over the edge of the wall, where its battlements are left out
      const n=mine(state,b.x+dx,b.y+dy),end=n?.type==='wall'?(broad(state,n)?.80:1.0):f.to;
      if(side<=.501&&t>=f.from&&t<=end)out.push({h:Math.min(1.02,.12+.9*(t-f.from)/(.8*f.len)),stairs:b});
    }
  }
  return out;
}
/** Is a stair of his own under his feet or before them? */
export const byStairs=(state,x,y,body)=>[[0,0],[body,0],[-body,0],[0,body],[0,-body]].some(([i,j])=>{const b=mine(state,Math.floor(x+i),Math.floor(y+j));return b?.type==='stairs';});
/** What of the wall comes up against a tower: [{ dx,dy: the way out of the tower, x,y: the middle of the tile it stands on }] */
export function comers(state,b){
  const out=[];for(let i=0;i<b.w;i++)for(const [x,y,dx,dy] of [[b.x+i,b.y-1,0,-1],[b.x+i,b.y+b.h,0,1]])if(wall(state,x,y)||leans(state,x,y,dx,dy))out.push({dx,dy,x:x+.5,y:y+.5});
  for(let j=0;j<b.h;j++)for(const [x,y,dx,dy] of [[b.x-1,b.y+j,-1,0],[b.x+b.w,b.y+j,1,0]])if(wall(state,x,y)||leans(state,x,y,dx,dy))out.push({dx,dy,x:x+.5,y:y+.5});
  return out;
}
const leans=(state,x,y,dx,dy)=>{const s=mine(state,x,y);if(s?.type!=='stairs')return false;const [ox,oy]=STAIR_DIR[(s.rot||0)&3];return ox===-dx&&oy===-dy;};
