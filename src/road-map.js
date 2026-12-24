import { MAP_W, MAP_H } from './defs.js';
import { tileHash } from './core.js';

// Where the paving lies, four texels to a tile: R how far it is to the road's edge, G and B two sizes of unevenness,
// A whether the road leads anywhere. The shader (render-road.js) reads from it how worn the stones are and how much sand
// lies on them, so a straight run, a corner, a crossing and a single tile need no shapes of their own.
export const ROAD_RES=4,W=MAP_W*ROAD_RES,H=MAP_H*ROAD_RES;
const OUT=.25,SPAN=.75;                                   // R holds -.25 .. .5 tiles, negative outside
export const encode=d=>Math.round(255*Math.max(0,Math.min(1,(d+OUT)/SPAN)));
export const decode=v=>v/255*SPAN-OUT;

const ease=t=>t*t*(3-2*t);
function smooth(out,channel,sizes){
  const at=(x,y,k)=>tileHash(x+977*k,y+613*k);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    let v=0,sum=0;
    sizes.forEach((size,k)=>{
      const x=i/ROAD_RES/size,y=j/ROAD_RES/size,a=Math.floor(x),b=Math.floor(y),u=ease(x-a),w=ease(y-b),q=channel*5+k+1,part=1/(k+1);
      v+=part*((at(a,b,q)*(1-u)+at(a+1,b,q)*u)*(1-w)+(at(a,b+1,q)*(1-u)+at(a+1,b+1,q)*u)*w);sum+=part;
    });
    out[4*(j*W+i)+channel]=Math.round(255*v/sum);
  }
}
export function roadRaster(){
  const data=new Uint8Array(4*W*H);
  smooth(data,1,[3.3,1.4]);smooth(data,2,[.9,.45]);
  return data;
}
// tiles: {x,y,linked,joined(dx,dy)}; joined says whether the way goes on over that side, onto a road, a bridge or up to a door.
export function paintRoads(data,tiles){
  const own=new Set(tiles.map(t=>t.y*MAP_W+t.x));
  for(let i=0;i<data.length;i+=4)data[i]=data[i+3]=0;
  for(const t of tiles){
    const e=!t.joined(1,0),w=!t.joined(-1,0),s=!t.joined(0,1),n=!t.joined(0,-1);
    const bend=[];                                          // the inner corner of a turn is an edge as well
    for(const [dx,dy,shut] of [[1,1,e||s],[-1,1,w||s],[1,-1,e||n],[-1,-1,w||n]])
      if(!shut&&!t.joined(dx,dy))bend.push([dx>0?1:0,dy>0?1:0]);
    for(let j=-1;j<=ROAD_RES;j++)for(let i=-1;i<=ROAD_RES;i++){
      const px=t.x*ROAD_RES+i,py=t.y*ROAD_RES+j;
      if(px<0||py<0||px>=W||py>=H)continue;
      const inside=i>=0&&j>=0&&i<ROAD_RES&&j<ROAD_RES;
      if(!inside&&own.has(Math.floor(py/ROAD_RES)*MAP_W+Math.floor(px/ROAD_RES)))continue;
      const u=(i+.5)/ROAD_RES,v=(j+.5)/ROAD_RES;
      let d=.5;
      if(e)d=Math.min(d,1-u);if(w)d=Math.min(d,u);if(s)d=Math.min(d,1-v);if(n)d=Math.min(d,v);
      for(const [a,b] of bend)d=Math.min(d,Math.hypot(u-a,v-b));
      const k=4*(py*W+px);
      data[k]=Math.max(data[k],encode(d));if(t.linked)data[k+3]=255;
    }
  }
}

// The royal roads (university) have borders and low walls, so there each tile must know exactly how it meets its neighbours.
// way.road(x,y): is this tile a road of the same lord? way.open(x,y,dx,dy): does the road at x,y go on over that side, onto a road,
// a bridge, through a gate or up to a door? Sides are counted E, N, W, S and corners as [x,y] with 0 or 1 for each.
export const SIDES=[[1,0],[0,-1],[-1,0],[0,1]];
const CORNERS=[[1,1],[0,1],[1,0],[0,0]];
export function roadShape(x,y,way){
  const open=SIDES.map(([a,b])=>way.open(x,y,a,b)),ways=open.filter(Boolean).length;
  // Where a road just ends, people walk off it into the sand: that side stays free between two posts.
  const mouth=SIDES.map((_,i)=>!open[i]&&(ways===1?open[(i+2)%4]:!ways&&i%2===1));
  const wall=SIDES.map((_,i)=>!open[i]&&!mouth[i]);
  const bend=[],posts=[];
  for(const [cx,cy] of CORNERS){
    const i=cx?0:2,j=cy?3:1,dx=cx*2-1,dy=cy*2-1;            // the two sides that meet here
    const beside=way.road(x+dx,y),below=way.road(x,y+dy);
    // Both ways go on: is it the inner corner of a turn, where a neighbour's border arrives?
    const turn=open[i]&&open[j]&&(beside&&!way.open(x+dx,y,0,dy)||below&&!way.open(x,y+dy,dx,0));
    bend.push(turn);
    if(turn||wall[i]&&wall[j]||wall[i]&&(mouth[j]||open[j]&&!below)||wall[j]&&(mouth[i]||open[i]&&!beside))posts.push([cx,cy]);
  }
  // Where three or four streets meet, and not on an open square, lies the inlaid star.
  const star=SIDES.filter(([a,b])=>way.road(x+a,y+b)).length>2&&!CORNERS.some(([a,b])=>way.road(x+a*2-1,y)&&way.road(x,y+b*2-1)&&way.road(x+a*2-1,y+b*2-1));
  return {open,mouth,wall,bend,posts,star};
}
const bits=list=>list.reduce((n,on,i)=>on?n|1<<i:n,0);
// The same in one texel for the shader: R sides that are closed, G inner corners, B sides that end in the sand, A 1 linked, 2 star
export function shapeTexel(shape,linked){
  return [bits(shape.open.map(o=>!o)),bits(shape.bend),bits(shape.mouth),(linked?1:0)+(shape.star?2:0)];
}
