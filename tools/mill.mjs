// The standard Bench charts each face in its own local basis. For a
// long baulk of wood the grain has to run along the SAME axis across
// opposite faces, chamfers and joints. Do this before the part is turned
// onto a cart axle or a throwing arm.
import { Bench,finish,v } from './meshcraft.mjs';
import { finishes } from '../src/surface-library.js';

const end=finish(0x98633e,'endgrain',1,.76);
const wood=m=>m.id===finishes.timber||m.id===finishes.oak;
const extent=x=>Math.round(255*Math.sqrt(Math.min(1,x/2)));
const hash=x=>{const t=4513*Math.sin(x*373.47+.31);return t-Math.floor(t);};
const norm=x=>Math.round(255*Math.max(0,Math.min(1,x)));
const length=(p,q)=>Math.hypot(...p.map((x,i)=>x-q[i]));

export class Mill extends Bench{
  constructor(...args){
    super(...args);
    this.wear=[];
  }
  vertex(p,n,coord,m,open){
    const i=super.vertex(p,n,coord,m,open);
    // No edge wear unless a chart supplies its own border.
    this.wear.push(128,128,255,255);
    return i;
  }
  // The fragment shader reconstructs the distance to each rim in map
  // units. Offsets and wear are attached to the part, not to world space.
  border(start,points,w,h){
    const a=extent(w),b=extent(h);
    for(let i=0;i<points.length;i++){
      const k=(i+start)*4;
      this.wear[k]=norm(points[i][0]);this.wear[k+1]=norm(points[i][1]);
      this.wear[k+2]=a;this.wear[k+3]=b;
    }
  }
  panel(points,m,uv,flip,cut,w,h,light=1){
    const start=this.pos.length/3;
    this.face(points,m,uv,flip,light);
    this.border(start,cut,w,h);
  }
  turn(center,section,n,m,opts={}){
    if(m.chart||opts.uv||!(wood(m)||m.id===finishes.steel))
      return super.turn(center,section,n,m,opts);
    const {x,y,z}=v(center).applyMatrix4(this.matrix);
    const key=x*79+y*31+z*13+section[0][1]*19+(opts.angle||0);
    const u=hash(key+391),t=hash(key+717);
    const trim={...m,u,v:t};
    if(wood(m)){
      const rs=section.map(p=>p[0]),ys=section.map(p=>p[1]);
      const r=Math.min(...rs),R=Math.max(...rs);
      if(r>.6*R&&Math.max(...ys)-Math.min(...ys)<R){
        // Bent felloes and the crank rim follow the circumference. Use a
        // single neutral radius to keep all courses aligned at each joint.
        const path=[0];
        for(let i=1;i<rs.length;i++)
          path.push(path[i-1]+Math.hypot(rs[i]-rs[i-1],ys[i]-ys[i-1]));
        const arc=(r+R)*.5*(opts.range??2*Math.PI);
        const run=opts.range<2*Math.PI?arc:Math.max(1,Math.round(arc/m.tile))*m.tile;
        opts={...opts,uv:(a,k)=>[path[k],a*run]};
      }
      if(opts.close){
        const cap=q=>!q||wood(q)?end:q;
        opts={...opts,top:cap(opts.top),bottom:cap(opts.bottom)};
      }
    }
    super.turn(center,section,n,trim,opts);
  }
  block(center,size,m,b=0){
    // Use the physical centre as the seed. Skipping small fixtures on a
    // lower LOD must not reshuffle the grain on the remaining timbers.
    const {x,y,z}=v(center).applyMatrix4(this.matrix),key=x*79+y*31+z*13;
    const axis=size.indexOf(Math.max(...size));
    this.stock={axis,size,center,u:hash(key+391),v:hash(key+717)};
    super.block(center,size,m,b);
    this.stock=null;
  }
  face(points,m,uv,flip,light){
    const stock=this.stock;
    if(!stock||m.chart)return super.face(points,m,uv,flip,light);
    const {axis,size,center,u,v:shift}=stock;
    const start=this.pos.length/3;
    const a=(axis+1)%3,b=(axis+2)%3;
    const first=points[0],along=points.some(p=>Math.abs(p[axis]-first[axis])>.000001);
    const section=!along&&points.length===4&&wood(m);
    let chart;
    if(section){
      // A beam cut off square shows rings all the way to the bevel.
      const d=Math.max(size[a],size[b]);
      chart=points.map(p=>[.5+.09*(u-.5)+.854*(p[a]-center[a])/d,
        .5+.09*(shift-.5)+.854*(p[b]-center[b])/d]);
    }else if(along&&points.length===4){
      // Pick the long edge in each face; the other edge measures distance
      // along the section. The 45-degree chamfers have their own width.
      const next=Math.abs(points[1][axis]-first[axis])>.000001?3:1;
      const U=v(points[next]).sub(v(first)).normalize();
      const bias=(first[a]-center[a])/size[a]+(first[b]-center[b])/size[b];
      // Bench.face applies the material scale once to these distances.
      chart=points.map(p=>[(u+.3*bias)*m.tile+v(p).sub(v(first)).dot(U),
        shift*m.tile+p[axis]-center[axis]]);
    }
    super.face(points,section?end:m,chart,flip,light);
    if(points.length===4){
      const w=length(first,points[1]),h=length(first,points[3]);
      this.border(start,[[0,0],[1,0],[1,1],[0,1]],w,h);
    }else{
      // The eight clipped corners are exposed on all sides.
      this.border(start,[[0,0],[0,0],[0,0]],.001,.001);
    }
  }
}
