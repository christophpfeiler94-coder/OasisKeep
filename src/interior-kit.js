// The joiner of the rooms one can walk into: walls with their openings, ceilings, and furniture put together from simple solids, all in
// one surface (interior-light.js roomMaterial). Every piece also leaves the plain boxes that stop a man on foot and throw shadows.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { scanId } from './scan-library.js';
import { PATTERN } from './interior-light.js';

const TAU=Math.PI*2,V=(x,y,z)=>new T.Vector3(x,y,z);
/** What a piece is made of. dye: its colour laid over the scan; polish 0-1; lie: 1 the grain runs level on upright faces, 2 on all; pattern: see PATTERN */
export const of=(scan,dye=[1,1,1],{polish=0,lie=0,pattern='plain'}={})=>({id:scanId[scan],dye,polish,lie,pattern:PATTERN[pattern]});
export const M={
  wood:of('timber',[1,1,1],{polish:.25}),woodLie:of('timber',[1,1,1],{polish:.25,lie:2}),dark:of('timber_dark',[1.5,1.35,1.2],{polish:.35}),darkLie:of('timber_dark',[1.5,1.35,1.2],{polish:.35,lie:2}),
  plank:of('planks',[1,1,1],{polish:.2}),plankLie:of('planks',[1,1,1],{polish:.2,lie:2}),plaster:of('limewash'),adobe:of('adobe'),clay:of('terracotta'),iron:of('iron',[1.5,1.5,1.55],{polish:.25}),steel:of('iron',[3.6,3.8,4.1],{polish:.8}),brass:of('bronze',[1.9,1.75,1.35],{polish:.75}),copper:of('bronze',[2.2,1.25,.85],{polish:.75}),
  linen:of('linen'),leather:of('leather',[1.5,1.4,1.3],{polish:.2}),rope:of('rope'),stone:of('limestone'),ashlar:of('ashlar'),brick:of('brick'),thatch:of('thatch'),soot:of('adobe',[.12,.10,.09]),
  flame:of('linen',[1,1,1],{pattern:'flame'}),ember:of('linen',[1,1,1],{pattern:'ember'}),pane:of('linen',[1,1,1],{pattern:'pane'}),water:of('linen',[1,1,1],{pattern:'water'}),
};
export const marble=(r=1,g=1,b=1,polish=.5)=>of('linen',[r,g,b],{pattern:'marble',polish});
export const cloth=(r,g,b)=>of('linen',[r,g,b],{pattern:'cloth'});
export const carpet=(r,g,b)=>of('linen',[r,g,b],{pattern:'carpet'});
export const tiles=(r=1,g=1,b=1)=>of('linen',[r,g,b],{pattern:'tiles',polish:.6});

const cache=new Map(),kept=(key,make)=>{let g=cache.get(key);if(!g)cache.set(key,g=make());return g;};
const r3=v=>Math.round(v*1e4)/1e4;
export class Kit {
  constructor(room,seed=1){
    this.room=room;this.at=new T.Matrix4();this.jobs=[];this.size=0;this.cut=0;this.out=null;this.boxes=[];this.lamps=[];this.openings=[];this.props=[];this.fires=[];this.holes=null;this.pit=null;
    let s=(seed*2654435761>>>0)||1;this.rnd=()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};
  }
  pick(list){return list[this.rnd()*list.length|0];}
  between(a,b){return a+(b-a)*this.rnd();}
  /** Everything fn builds is moved by x,y,z and turned by yaw. */
  put(x,y,z,yaw,fn,scale=1){const was=this.at.clone();this.at.multiply(new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromAxisAngle(V(0,1,0),yaw),V(scale,scale,scale)));fn();this.at.copy(was);return this;}
  /** Against a wall: side 0 front, 1 right (+x), 2 back, 3 left. a runs along it, x or z of the building. fn builds with the wall at its back and the room before it (+z). */
  on(side,a,fn,off=0){const r=this.room,[x,z,yaw]=side===0?[a,r.z1-off,Math.PI]:side===1?[r.x1-off,a,-Math.PI/2]:side===2?[a,r.z0+off,0]:[r.x0+off,a,Math.PI/2];return this.put(x,0,z,yaw,fn);}
  solid(geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0,scale=1){
    const m=new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),scale.isVector3?scale:V(scale,scale,scale)).premultiply(this.at),k=scale.isVector3?1:scale;
    const shift=mat.pattern===PATTERN.plain||mat.pattern>=PATTERN.cloth?[this.rnd()*3,this.rnd()*3,this.rnd()*3]:[0,0,0,this.rnd()*9];
    return this.note({geo,m,k,shift,mat},geo.index?geo.index.count:geo.attributes.position.count);
  }
  // What is built is only noted at first; the many corners are worked out later, as many at a time as a frame has room for (fill).
  note(job,n){job.at=this.size;this.size+=n;this.jobs.push(job);return this;}
  /** One flat piece by its corners, anticlockwise as seen. Its scan runs on over its neighbours. */
  face(corners,mat,own=null,grain=null){
    const w=corners.map(c=>c.clone().applyMatrix4(this.at)),n=V(0,0,0).crossVectors(w[1].clone().sub(w[0]),w[2].clone().sub(w[0])).normalize();
    return this.note({w,n,own,grain,mat},(w.length-2)*3);
  }
  block(w,h,d,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0,soft=.004){if(soft<.002)return this.solid(kept(['c',w,h,d].map(v=>v.toFixed?.(4)??v).join(),()=>new T.BoxGeometry(w,h,d)),mat,x,y+h/2,z,rx,ry,rz);soft=Math.min(soft,w*.3,h*.3,d*.3);return this.solid(kept(['b',w,h,d,soft].map(v=>v.toFixed?.(3)??v).join(),()=>new RoundedBoxGeometry(w,h,d,1,soft)),mat,x,y+h/2,z,rx,ry,rz);}
  rod(r,len,mat,x,y,z,rx=0,ry=0,rz=0,r2=r,sides=10){return this.solid(kept(['r',r3(r),r3(r2),r3(len),sides].join(),()=>new T.CylinderGeometry(r2,r,len,sides,1)),mat,x,y,z,rx,ry,rz);}
  /** A rod from one place to another. */
  span(a,b,r,mat,sides=8){const d=b.clone().sub(a),l=d.length(),q=new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()),e=new T.Euler().setFromQuaternion(q,'YXZ'),c=a.clone().add(b).multiplyScalar(.5);return this.solid(kept(['r',r3(r),r3(r),r3(l),sides].join(),()=>new T.CylinderGeometry(r,r,l,sides,1)),mat,c.x,c.y,c.z,e.x,e.y,e.z);}
  /** Turned on the wheel: pairs of radius and height. */
  turned(outline,mat,x=0,y=0,z=0,{sides=20,rx=0,ry=0,rz=0,scale=1,smooth=0}={}){return this.solid(kept('l'+sides+smooth+outline.join(),()=>{let p=outline.map(([r,h])=>new T.Vector2(Math.max(r,1e-4),h));if(smooth)p=new T.SplineCurve(p).getPoints(outline.length*smooth).map(q=>q.set(Math.max(q.x,1e-4),q.y));return new T.LatheGeometry(p,sides);}),mat,x,y,z,rx,ry,rz,scale);}
  ball(r,mat,x,y,z,squash=1){return this.solid(kept('s'+r3(r),()=>new T.SphereGeometry(r,14,10)),mat,x,y,z,0,this.rnd()*6,0,squash===1?1:V(1,squash,1));}
  ring(r,t,mat,x,y,z,rx=0,ry=0,rz=0,arc=TAU){return this.solid(kept('t'+r3(r)+'/'+r3(t)+'/'+r3(arc),()=>new T.TorusGeometry(r,t,8,32,arc)),mat,x,y,z,rx,ry,rz);}
  /** A soft cushion or a full sack. */
  pillow(w,h,d,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    return this.solid(kept(['p',w,h,d].join(),()=>{const g=new T.BoxGeometry(w,h,d,8,4,8),P=g.attributes.position;for(let i=0;i<P.count;i++){const u=P.getX(i)/w*2,v=P.getZ(i)/d*2,e=Math.sqrt(Math.max(0,(1-u**4)*(1-v**4)));P.setY(i,P.getY(i)*(.22+.78*e));P.setX(i,P.getX(i)*(1-.05*(1-v*v)));P.setZ(i,P.getZ(i)*(1-.05*(1-u*u)));}g.computeVertexNormals();return g;}),mat,x,y+h/2,z,rx,ry,rz);
  }
  /** What a man cannot walk through and light does not pass. w,h,d about x,z, standing on y. */
  stop(w,h,d,x=0,y=0,z=0){
    const b=new T.Box3(),e=this.at;for(let i=0;i<8;i++)b.expandByPoint(V(x+(i&1?w:-w)/2,y+(i&2?h:0),z+(i&4?d:-d)/2).applyMatrix4(e));this.boxes.push([b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z]);return this;
  }
  lamp(x,y,z,power,{size=.03,colour=[1,.62,.33],flicker=.12}={}){const p=V(x,y,z).applyMatrix4(this.at);this.lamps.push({at:p.toArray(),size,colour:colour.map(c=>c*power),flicker,power});return this;}
  flame(x,y,z,size=.03){return this.solid(kept('flame',()=>new T.LatheGeometry(new T.SplineCurve([[.001,0],[.15,.05],[.23,.2],[.18,.42],[.085,.70],[.001,1]].map(([r,h])=>new T.Vector2(r,h))).getPoints(14).map(q=>q.set(Math.max(q.x,1e-3),q.y)),12)),M.flame,x,y,z,0,this.rnd()*6,0,size);}
  prop(name,x,y,z,yaw=0,scale=1,tilt=0){const m=new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(tilt,yaw,0,'YXZ')),V(scale,scale,scale)).premultiply(this.at);this.props.push({name,m});return this;}

  // ---------- the room itself ----------
  /** One wall. holes: {a, y, w, h, arch, kind:'door'|'window'|'niche', deep}, a along the wall, y of the sill. base: a lower part in another material, up to a height. */
  wall(side,h,mat,holes=[],base=null){
    const r=this.room,level=side%2===0,lo=level?r.x0:r.z0,hi=level?r.x1:r.z1,plane=side===0?r.z1:side===1?r.x1:side===2?r.z0:r.x0,out=side===0||side===1?1:-1;
    const spot=(a,y,o=0)=>level?V(a,y,plane+out*o):V(plane+out*o,y,a),flip=side===0||side===3; // so that every wall is seen from within
    const outline=q=>{const w=q.w/2,pts=[[q.a-w,q.y],[q.a+w,q.y]],spring=q.y+q.h-w;if(q.arch)for(let i=0;i<=12;i++){const t=i/12*Math.PI;pts.push([q.a+Math.cos(t)*w,spring+Math.sin(t)*w]);}else pts.push([q.a+w,q.y+q.h],[q.a-w,q.y+q.h]);return pts;};
    const part=(y0,y1,stuff)=>{
      const shape=new T.Shape([[lo,y0],[hi,y0],[hi,y1],[lo,y1]].map(p=>new T.Vector2(...p)));
      for(const q of holes){const pts=outline(q).map(([a,y])=>[Math.max(lo+.002,Math.min(hi-.002,a)),Math.max(y0+(q.y<=y0+.004?.0004:0),Math.min(y1-.0004,y))]);if(q.y>=y1-.001||q.y+q.h<=y0+.001)continue;const clean=pts.filter((p,i)=>{const o=pts[(i+pts.length-1)%pts.length];return Math.hypot(p[0]-o[0],p[1]-o[1])>1e-4;});if(clean.length>2)shape.holes.push(new T.Path(clean.map(p=>new T.Vector2(...p))));}
      const g=new T.ShapeGeometry(shape),P=g.attributes.position,I=g.index;
      for(let i=0;i<I.count;i+=3){const c=[0,1,2].map(j=>{const v=I.getX(i+j);return spot(P.getX(v),P.getY(v));});this.face(flip?[c[0],c[2],c[1]]:c,stuff);}
    };
    if(base){part(0,base.h,base.mat);part(base.h,h,mat);}else part(0,h,mat);
    for(const q of holes){
      const pts=outline(q),deep=q.deep??.07,squeeze=q.kind==='window'?.82:1,cy=q.y+q.h/2,far=([a,y])=>[q.a+(a-q.a)*squeeze,cy+(y-cy)*squeeze],stuff=q.mat||(q.kind==='door'?M.dark:mat);
      for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],c=[spot(...a),spot(...b),spot(...far(b),deep),spot(...far(a),deep)];if(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-5)continue;this.face(flip?c.reverse():c,q.sill&&i===0?q.sill:stuff);}
      if(q.kind==='door')continue;
      const back=pts.map(far),c=back.map(p=>spot(...p,deep));
      if(q.kind==='niche'){this.face(flip?c.reverse():c,q.back||stuff);continue;}
      const own=back.map(([a,y])=>V(a-q.a,y-cy,0));this.face(flip?c.reverse():c,M.pane,flip?own.reverse():own);
      const w=q.w/2*squeeze,v=q.h/2*squeeze,gap=.052; // the lattice, the same as the one the light comes through
      for(const dir of [1,-1])for(let n=Math.floor(-(w+v)/gap);n<=(w+v)/gap;n++){
        const s=n*gap,ends=[];for(const u of [-w,w]){const y=dir*(s-u);if(Math.abs(y)<=v+1e-6)ends.push([u,y]);}for(const y of [-v,v]){const u=s-dir*y;if(Math.abs(u)<w-1e-6)ends.push([u,y]);}
        if(ends.length<2)continue;const A=spot(q.a+ends[0][0],cy+ends[0][1],deep-.006),B=spot(q.a+ends[1][0],cy+ends[1][1],deep-.006);if(A.distanceTo(B)>.012)this.span(A,B,.0062,M.dark,5);
      }
      const n=spot(0,0,1).sub(spot(0,0,0));this.openings.push({at:spot(q.a,cy,deep-.004).applyMatrix4(this.at).toArray(),way:n.toArray(),hu:w,hv:v,shape:2});
    }
    return this;
  }
  floor(mat,y=0){const r=this.room;return this.sheet([r.x0,r.x1,r.z0,r.z1],this.pit,y,mat);}
  ceiling(mat,y){const r=this.room;return this.sheet([r.x0,r.x1,r.z0,r.z1],this.holes,y,mat,false);}
  /** A level piece x0,x1,z0,z1 with square holes in it, seen from above (up) or from below. */
  sheet([x0,x1,z0,z1],holes,y,mat,up=true){
    const cut=(holes||[]).map(([a,b,c,d])=>[Math.max(a,x0),Math.min(b,x1),Math.max(c,z0),Math.min(d,z1)]).filter(q=>q[1]-q[0]>.002&&q[3]-q[2]>.002),xs=[...new Set([x0,x1,...cut.flatMap(q=>[q[0],q[1]])])].sort((a,b)=>a-b),zs=[...new Set([z0,z1,...cut.flatMap(q=>[q[2],q[3]])])].sort((a,b)=>a-b);
    for(let j=0;j<zs.length-1;j++)for(let i=0,k;i<xs.length-1;i=k){
      const free=n=>!cut.some(q=>(xs[n]+xs[n+1])/2>q[0]&&(xs[n]+xs[n+1])/2<q[1]&&(zs[j]+zs[j+1])/2>q[2]&&(zs[j]+zs[j+1])/2<q[3]);k=i+1;if(!free(i))continue;while(k<xs.length-1&&free(k))k++;
      const c=[V(xs[i],y,zs[j]),V(xs[k],y,zs[j]),V(xs[k],y,zs[j+1]),V(xs[i],y,zs[j+1])];this.face(up?c.reverse():c,mat);
    }
    return this;
  }
  /** The four sides of a hole from y0 up to y1, seen from within it. top: the hole at y1 where it is not straight above. */
  well([a,b,c,d],y0,y1,mat,top=[a,b,c,d]){
    const [e,f,g,h]=top,low=[V(a,y0,c),V(b,y0,c),V(b,y0,d),V(a,y0,d)],up=[V(e,y1,g),V(f,y1,g),V(f,y1,h),V(e,y1,h)];
    for(let i=0;i<4;i++){const j=(i+1)%4;this.face([low[i],low[j],up[j],up[i]],mat);}return this;
  }
  /** What is left of a beam from a to b across the holes at c: [[a,b]…] */
  spans(a,b,c,along,wide=.02){
    let left=[[a,b]];for(const [x0,x1,z0,z1] of this.holes||[]){const [p,q,u,v]=along==='x'?[x0,x1,z0,z1]:[z0,z1,x0,x1];if(c<u-wide||c>v+wide)continue;left=left.flatMap(([m,n])=>q<=m||p>=n?[[m,n]]:[[m,p],[q,n]].filter(t=>t[1]-t[0]>.03));}return left;
  }
  /** Boards on round beams, a stout one across below them in a wide room. */
  beams(h,mat=M.dark,boards=M.plankLie,step=.17){
    const r=this.room,w=r.x1-r.x0,d=r.z1-r.z0,along=w>d;this.ceiling(boards,h);const n=Math.max(2,Math.round((along?w:d)/step));
    for(let i=0;i<n;i++){const a=(i+.5)/n,R=this.between(.018,.023);const tilt=this.between(-.02,.02)*(this.holes?.length?0:1),c=along?r.x0+a*w:r.z0+a*d;for(const [m,q] of along?this.spans(r.z0,r.z1,c,'z'):this.spans(r.x0,r.x1,c,'x')){if(along)this.rod(R,q-m+.01,mat,c,h-.016,(m+q)/2,Math.PI/2,0,tilt,R*.93);else this.rod(R,q-m+.01,mat,(m+q)/2,h-.016,c,0,0,Math.PI/2+tilt,R*.93);}}
    if(Math.max(w,d)>1.3&&!this.holes?.length){const c=along?r.x0+w*.5:r.z0+d*.5;if(along)this.block(.055,.06,d,mat,c,h-.095,(r.z0+r.z1)/2);else this.block(w,.06,.055,mat,(r.x0+r.x1)/2,h-.095,c);}
    return this;
  }
  /** A round vault along the longer side. h: its crown; rise: how high it stands above the walls. Answers the height of the walls. */
  vault(h,rise,mat,ribs=null){
    const r=this.room,w=r.x1-r.x0,d=r.z1-r.z0,along=w>=d,span=(along?d:w)/2,mid=along?(r.z0+r.z1)/2:(r.x0+r.x1)/2,y0=h-rise,n=20,arc=i=>{const t=i/n*Math.PI;return [Math.cos(t)*span,y0+Math.sin(t)*rise];};
    const at=(l,[c,y])=>along?V(l,y,mid+c):V(mid+c,y,l),a=along?r.x0:r.z0,b=along?r.x1:r.z1;
    for(let i=0;i<n;i++){const p=arc(i),q=arc(i+1),c=[at(a,p),at(b,p),at(b,q),at(a,q)];this.face(along?c.reverse():c,mat);}
    for(const e of [a,b])for(let i=0;i<n;i++){const c=[at(e,[0,y0]),at(e,arc(i)),at(e,arc(i+1))];this.face((e===a)===along?c.reverse():c,mat);}
    if(ribs){const len=b-a,k=Math.max(1,Math.round(len/ribs.step));for(let j=0;j<k;j++){const l=a+(j+.5)/k*len;for(let i=0;i<n;i++)this.span(at(l,arc(i)),at(l,arc(i+1)),ribs.r||.02,ribs.mat,6);}}
    return y0;
  }
  /** A flat ceiling that opens into a dome at x,z. eye: the round opening in its crown. */
  dome(h,x,z,R,rise,flat,shell,{eye=.0,drum=.05,ring=null}={}){
    const r=this.room,n=40,shape=new T.Shape([[r.x0,r.z0],[r.x1,r.z0],[r.x1,r.z1],[r.x0,r.z1]].map(p=>new T.Vector2(...p)));shape.holes.push(new T.Path(Array.from({length:n},(_,i)=>new T.Vector2(x+Math.cos(i/n*TAU)*R,z+Math.sin(i/n*TAU)*R))));
    const g=new T.ShapeGeometry(shape),P=g.attributes.position,I=g.index;for(let i=0;i<I.count;i+=3)this.face([0,1,2].map(j=>{const v=I.getX(i+j);return V(P.getX(v),h,P.getY(v));}),flat);
    const rows=[[R,h],[R,h+drum]];const a0=eye?Math.acos(Math.min(1,eye/R)):Math.PI/2;for(let i=1;i<=9;i++){const t=i/9*a0;rows.push([Math.cos(t)*R,h+drum+Math.sin(t)*rise]);}
    const at=(j,i)=>V(x+Math.cos(i/n*TAU)*rows[j][0],rows[j][1],z+Math.sin(i/n*TAU)*rows[j][0]);
    for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){const c=[at(j,i),at(j,i+1),at(j+1,i+1),at(j+1,i)];if(rows[j+1][0]<1e-3)c.pop();this.face(c,shell);}
    if(ring)this.ring(R,.016,ring,x,h,z,Math.PI/2);
    if(eye){const y=rows.at(-1)[1],q=Array.from({length:n},(_,i)=>V(x+Math.cos(i/n*TAU)*eye,y,z+Math.sin(i/n*TAU)*eye));this.face(q,M.pane,q.map(()=>V(0,0,0)));this.openings.push({at:V(x,y-.002,z).applyMatrix4(this.at).toArray(),way:[0,1,0],hu:eye,hv:eye,shape:3});}
    return h+drum+rise;
  }
  rug(w,d,mat,x,z,yaw=0){this.put(x,0,z,yaw,()=>{const g=V(w/2,d/2,0),c=[V(-w/2,.007,d/2),V(w/2,.007,d/2),V(w/2,.007,-d/2),V(-w/2,.007,-d/2)];this.face(c,mat,c,g);
    for(const s of [1,-1])for(let i=0;i<Math.round(w/.014);i++)this.block(.0045,.0025,.022,M.linen,-w/2+(i+.5)*.014,.001,s*(d/2+.009),0,this.between(-.25,.25),0,.001);});return this;}
  /** Works out the corners for about so many milliseconds. True when all is done. */
  fill(ms=Infinity){
    const o=this.out||={position:new Float32Array(this.size*3),normal:new Float32Array(this.size*3),_own:new Float32Array(this.size*3),_grain:new Float32Array(this.size*3),_make:new Float32Array(this.size*4),_dye:new Float32Array(this.size*3)};
    const {position:pos,normal:nor,_own,_grain,_make,_dye}=o,last=this.size-3,end=performance.now()+ms,turn=new T.Matrix3();
    const set=(a,j,v)=>{a[j]=v.x;a[j+1]=v.y;a[j+2]=v.z;};
    while(this.cut<this.jobs.length){
      const {geo,m,k,shift,mat,at,w,n:up,own,grain}=this.jobs[this.cut++],{id,pattern,polish,lie,dye}=mat,[r,g,b]=dye;let i=0;
      // what was set down last lies in front and is drawn first, triangle by triangle: the walls behind it then cost nothing
      if(w)for(let e=1;e<w.length-1;e++)for(const c of [0,e,e+1]){
        const v=at+i++,j=(last-v+2*(v%3))*3;set(pos,j,w[c]);set(nor,j,up);set(_own,j,own?own[c]:w[c]);set(_grain,j,grain||up);
      }else{
        const P=geo.attributes.position.array,N=geo.attributes.normal.array,I=geo.index?.array,count=I?I.length:P.length/3,fire=pattern===PATTERN.flame,e=m.elements,h=turn.getNormalMatrix(m).elements;
        for(;i<count;i++){
          const v=at+i,j=(last-v+2*(v%3))*3,c=(I?I[i]:i)*3,x=P[c],y=P[c+1],z=P[c+2],a=N[c],b=N[c+1],d=N[c+2];
          if(fire){_own[j]=x;_own[j+1]=y;_own[j+2]=z;_grain[j]=k;_grain[j+1]=shift[3];}else{_own[j]=x*k+shift[0];_own[j+1]=y*k+shift[1];_own[j+2]=z*k+shift[2];_grain[j]=a;_grain[j+1]=b;_grain[j+2]=d;}
          pos[j]=e[0]*x+e[4]*y+e[8]*z+e[12];pos[j+1]=e[1]*x+e[5]*y+e[9]*z+e[13];pos[j+2]=e[2]*x+e[6]*y+e[10]*z+e[14];
          const u=h[0]*a+h[3]*b+h[6]*d,q=h[1]*a+h[4]*b+h[7]*d,t=h[2]*a+h[5]*b+h[8]*d,l=1/(Math.sqrt(u*u+q*q+t*t)||1);nor[j]=u*l;nor[j+1]=q*l;nor[j+2]=t*l;
        }
      }
      for(let v=last+3-at-i,to=last+3-at;v<to;v++){_make[v*4]=id;_make[v*4+1]=pattern;_make[v*4+2]=polish;_make[v*4+3]=lie;_dye[v*3]=r;_dye[v*3+1]=g;_dye[v*3+2]=b;}
      if(performance.now()>end)return this.cut>=this.jobs.length;
    }
    return true;
  }
  get pos(){this.fill();return this.out.position;}
  get nor(){this.fill();return this.out.normal;}
  geometry(){
    this.fill();const g=new T.BufferGeometry();for(const k in this.out)g.setAttribute(k,new T.BufferAttribute(this.out[k],k==='_make'?4:3));
    g.computeBoundingSphere();g.computeBoundingBox();return g;
  }
}
