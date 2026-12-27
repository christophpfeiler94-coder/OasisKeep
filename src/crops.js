import * as T from 'three';
import { plantMaterial } from './render-light.js';
import { cameraViewMatrix, normalize, normalViewGeometry, vec4 } from 'three/tsl';
import { loadAgain } from './fetch-again.js';

// What grows on the fields, one tile at a time: stubble, green shoots, wheat in ear; tea hedges and the fresh leaf on top of them.
// Every stalk and sprig is a cut-out of assets/materials/crops.webp (tools/make-crops.py); render.js says which stage stands where.
const W=2048,H=1024;
const wheat=[[6,6,150,685],[170,6,162,685],[346,6,150,685],[510,6,156,687],[680,6,135,683],[829,6,169,687],[1012,6,158,688],[1184,6,146,688]];
const tea=[[6,740,272,220],[292,740,275,220],[581,740,277,223],[872,740,270,222],[1156,740,317,227],[1487,740,264,218],[1350,6,282,220],[1646,6,257,223],[1350,380,277,214]];
const leafy=[1,3,4,8,1,3,4,8,1,4,8,2,0,3,6],fresh=[5,7,5,7,0],stem=[84,600],dark=[1240,850];
const random=seed=>()=>((seed=seed*16807%2147483647)/2147483647);
const at=(x,y)=>[x/W,1-y/H];
const mixed=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

class Sheet{
  constructor(){this.position=[];this.normal=[];this.uv=[];this.color=[];this.index=[];}
  point(p,n,uv,c){this.position.push(...p);this.normal.push(...n);this.uv.push(...uv);this.color.push(...(Array.isArray(c)?c:[c,c,c]));return this.position.length/3-1;}
  quad(a,b,c,d){this.index.push(a,b,c,a,c,d);}
  // A cut-out standing on p, growing along `up`, `side` across; it bows over by `bend` towards its tip.
  card(box,p,up,side,w,h,{bend=null,parts=1,low=.4,high=1,normal=null,tint=[1,1,1],from=0,to=1}={}){
    const [x,y,bw,bh]=box,n=normal||unit(mixed(unit(cross(side,up)),[0,1,0],.6));let last;
    for(let i=0;i<=parts;i++){
      const t=i/parts,c=mixed([0,0,0],up,h*t).map((v,k)=>v+p[k]+(bend?bend[k]*t*t:0)),s=low+(high-low)*Math.min(1,t*1.25),v=y+bh*(1-(from+(to-from)*t)),shade=tint.map(k=>k*s);
      const a=this.point(c.map((q,k)=>q-side[k]*w/2),n,at(x,v),shade),b=this.point(c.map((q,k)=>q+side[k]*w/2),n,at(x+bw,v),shade);
      if(last)this.quad(last[0],last[1],b,a);last=[a,b];
    }
  }
  // A pointed blade in the plain colour of the straw.
  blade(p,up,side,w,h,bend,low,high,uv=at(...stem)){
    const n=unit(mixed(cross(side,up),[0,1,0],.7)),q=t=>p.map((v,k)=>v+up[k]*h*t+bend[k]*t*t);
    const a=this.point(q(0).map((v,k)=>v-side[k]*w/2),n,uv,low),b=this.point(q(0).map((v,k)=>v+side[k]*w/2),n,uv,low);
    const c=this.point(q(.55).map((v,k)=>v+side[k]*w*.42),n,uv,mixed(low,high,.55)),d=this.point(q(.55).map((v,k)=>v-side[k]*w*.42),n,uv,mixed(low,high,.55)),e=this.point(q(1),n,uv,high);
    this.quad(a,b,c,d);this.index.push(d,c,e);
  }
  done(){
    const g=new T.BufferGeometry();
    for(const [k,n] of [['position',3],['normal',3],['uv',2],['color',3]])g.setAttribute(k,new T.Float32BufferAttribute(this[k],n));
    g.setIndex(this.index);g.computeBoundingBox();g.computeBoundingSphere();return g;
  }
}
export const ROWS=7;                                    // drills of wheat to a tile
export function wheatTile(far=false){
  const s=new Sheet(),r=random(far?31:7),count=far?15:27;
  for(let row=0;row<ROWS;row++)for(let i=0;i<count;i++){
    const x=(i+.5+(r()-.5)*.8)/count-.5,z=(row+.5+(r()-.5)*.62)/ROWS-.5,box=wheat[Math.floor(r()*8)],h=.385+r()*.085,yaw=r()*Math.PI,lean=r()*6.283,k=.05+r()*.17;
    const up=unit([Math.cos(lean)*k,1,Math.sin(lean)*k]),tone=.86+r()*.24,tint=[tone,tone*(.97+r()*.04),tone*(.92+r()*.1)],nod=.04+r()*.13;
    const bend=[Math.cos(lean)*nod,-nod*.35,Math.sin(lean)*nod];
    for(let j=0;j<(far?1:2);j++){
      const a=yaw+j*Math.PI/2,side=unit(cross(up,cross([Math.cos(a),0,Math.sin(a)],up)));
      s.card(box,[x,0,z],up,side,h*box[2]/box[3]*(far?1.6:1.15),h,{bend,parts:far?1:2,low:.42,high:1.1,tint});
    }
  }
  // Fallen leaves and straw between the drills, right across the tile: ripe wheat shows no bare soil from above.
  const n=far?7:21,uv=at(...stem),mat=Array.from({length:n+1},(_,i)=>Array.from({length:n+1},(_,j)=>{
    const e=i%n&&j%n,t=(far?.72:.62)+(e?(r()-.5)*.4:0);return s.point([i/n-.5,e?.014+r()*.03:.018,j/n-.5],[0,1,0],uv,[t,t*.92,t*.78]);}));
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)s.quad(mat[i][j],mat[i][j+1],mat[i+1][j+1],mat[i+1][j]);
  for(let i=0,n=far?72:120;i<n;i++){                    // ears that hang over and close the field towards the sky
    const a=r()*6.283,k=1.1+r()*1.6,up=unit([Math.cos(a)*k,1,Math.sin(a)*k]),h=.19+r()*.05,box=wheat[Math.floor(r()*8)],t=.84+r()*.24,o=(i*.618)%1-.5,q=(i*.4142+r()*.06)%1-.5;
    s.card(box,[o-up[0]*h*.5,.25+r()*.06,q-up[2]*h*.5],up,[-Math.sin(a),0,Math.cos(a)],h*2*box[2]/box[3]*(far?1.9:1.1),h,{low:.6,high:1.02,normal:[0,1,0],tint:[t,t*.98,t*.95],from:.45,to:1});
  }
  return s.done();
}
export function shootTile(far=false){
  const s=new Sheet(),r=random(13),count=far?13:24;
  for(let row=0;row<ROWS;row++)for(let i=0;i<count;i++){
    const x=(i+.5+(r()-.5)*.7)/count-.5,z=(row+.5+(r()-.5)*.4)/ROWS-.5;
    for(let j=0;j<3;j++){
      const a=r()*6.283,k=.12+r()*.3,h=.19+r()*.13,t=.8+r()*.3,b=h*(.12+r()*.45);
      s.blade([x+(r()-.5)*.02,0,z+(r()-.5)*.02],unit([Math.cos(a)*k,1,Math.sin(a)*k]),[-Math.sin(a),0,Math.cos(a)],far?.022:.0125,h,[Math.cos(a)*b,-b*.5,Math.sin(a)*b],[.34*t,.36*t,.3*t],[t,1.05*t,.8*t]);
    }
  }
  return s.done();
}
export function stubbleTile(far=false){
  const s=new Sheet(),r=random(5),count=far?18:44;
  for(let row=0;row<ROWS;row++)for(let i=0;i<count;i++){
    const x=(i+r())/count-.5,z=(row+.5+(r()-.5)*.34)/ROWS-.5,a=r()*6.283,k=r()*.35,t=.75+r()*.4;
    s.card([78,560,12,120],[x,-.004,z],unit([Math.cos(a)*k,1,Math.sin(a)*k]),[-Math.sin(a),0,Math.cos(a)],far?.02:.0095,.032+r()*.034,{low:.5,high:1.1,tint:[t,t*.95,t*.86]});
  }
  for(let i=0;i<(far?24:90);i++){                      // straw the rake has left
    const a=r()*6.283,d=[Math.cos(a),(r()-.5)*.08,Math.sin(a)],t=.8+r()*.4;
    s.card([78,500,12,180],[r()-.5-d[0]*.04,.019+r()*.012,r()-.5-d[2]*.04],d,[-Math.sin(a),0,Math.cos(a)],far?.018:.009,.07+r()*.09,{low:.9,high:1,normal:[0,1,0],tint:[t,t*.96,t*.88]});
  }
  return s.done();
}
// A hedge as pluckers keep it: steep flanks, a table on top that swells a little. a runs from flank (0) over the top to flank (pi).
const HEDGE=[-.25,.25],half=.155,top=.285;
const hull=a=>{const c=Math.cos(a),q=Math.sin(a);return [Math.sign(c)*Math.abs(c)**.52*half,.03+Math.abs(q)**.5*(top-.03)];};
const outward=a=>{const [z0,y0]=hull(Math.max(0,a-.05)),[z1,y1]=hull(Math.min(Math.PI,a+.05));return unit([0,-(z1-z0),y1-y0]);};
export function hedgeTile(far=false){
  const s=new Sheet(),r=random(19),uv=at(...dark);
  for(const z of HEDGE){
    const ring=[-.5,-.25,0,.25,.5].map((x,i)=>Array.from({length:9},(_,k)=>{const a=Math.PI*k/8,[dz,y]=hull(a),q=.86+.05*Math.sin(i%4*2.1+k*1.7+z*9);return s.point([x,k&&k<8?y*q:0,z+dz*q],outward(a),uv,.55+.4*Math.sin(a));}));
    for(let i=0;i<4;i++)for(let k=0;k<8;k++)s.quad(ring[i][k],ring[i+1][k],ring[i+1][k+1],ring[i][k+1]);
    for(const i of [0,4])for(let k=1;k<7;k++)s.index.push(...(i?[ring[i][0],ring[i][k],ring[i][k+1]]:[ring[i][0],ring[i][k+1],ring[i][k]]));
    for(let i=0,n=far?90:270;i<n;i++){
      const a=.1+(Math.PI-.2)*((i*.618+r()*.05)%1),x=r()-.5,n=outward(a),[dz,y]=hull(a),turn=r()*6.283,d=unit([Math.cos(turn)*.75,n[1]*.8+.35,n[2]+Math.sin(turn)*.6]),side=unit(cross(d,unit([r()-.5,r()-.5,r()-.5])));
      const k=(far?1.75:1)*(.082+r()*.04),box=tea[leafy[Math.floor(r()*leafy.length)]],t=(.82+r()*.3)*(.55+.45*Math.min(1,y/top)),p=[x,y-.03*n[1],z+dz-.03*n[2]];
      if(i%9===0){const e=i%2?1:-1;p[0]=.5*e;d[0]=e*(.5+r()*.4);}   // the ends of the row are leafy too
      s.card(box,p.map((v,j)=>v-d[j]*k*.3),d,side,k*box[2]/box[3],k,{low:.5,high:1.1,normal:unit(mixed(n,d,.35)),tint:[t,t,t]});
    }
  }
  return s.done();
}
export function flushTile(far=false){                   // two leaves and a bud, standing over the table
  const s=new Sheet(),r=random(43);
  for(const z of HEDGE)for(let i=0,n=far?26:92;i<n;i++){
    const a=.62+(Math.PI-1.24)*r(),[dz,y]=hull(a),turn=r()*6.283,d=unit([Math.cos(turn)*.4,1,Math.sin(turn)*.4]),side=unit(cross(d,[Math.cos(turn*3),0,Math.sin(turn*3)])),k=(far?1.7:1)*(.068+r()*.034),box=tea[fresh[Math.floor(r()*fresh.length)]],t=.9+r()*.25;
    s.card(box,[r()-.5,y-.012,z+dz*.96],d,side,k*box[2]/box[3],k,{low:.62,high:1.15,normal:unit([d[0]*.5,1,d[2]*.5]),tint:[t,t,t]});
  }
  return s.done();
}
// Ploughed ground: the drills run through from tile to tile.
export function soilTile(){
  const s=new Sheet(),n=ROWS*6;let last;
  for(let i=0;i<=n;i++){
    const z=i/n-.5,w=2*Math.PI*ROWS*(z+.5),y=-.012*Math.cos(w),nrm=unit([0,1,-.012*2*Math.PI*ROWS*Math.sin(w)]);
    const row=[s.point([-.5,y,z],nrm,[0,i/n],1),s.point([.5,y,z],nrm,[1,i/n],1)];
    if(last)s.quad(last[0],row[0],row[1],last[1]);last=row;
  }
  return s.done();
}
// Mip levels that keep their share of leaf: averaged alone, awns and stalks would fade out of the picture with distance.
export function keepCover(image){
  const levels=[];let share=0,w=image.width,h=image.height;
  for(let n=0;;n++){
    const c=Object.assign(document.createElement('canvas'),{width:w,height:h}),g=c.getContext('2d',{willReadFrequently:true});
    g.imageSmoothingQuality='high';g.drawImage(n?levels[n-1]:image,0,0,w,h);
    const d=g.getImageData(0,0,w,h),a=d.data,area=w*h,cover=k=>{let m=0;for(let i=3;i<a.length;i+=4)if(a[i]*k>=102)m++;return m/area;};
    if(!n)share=cover(1);
    else if(area>64){let lo=1,hi=6;for(let i=0;i<7;i++){const k=(lo+hi)/2;if(cover(k)<share)lo=k;else hi=k;}for(let i=3;i<a.length;i+=4)a[i]=Math.min(255,a[i]*lo);g.putImageData(d,0,0);}
    levels.push(c);
    if(w===1&&h===1)break;
    w=Math.max(1,w>>1);h=Math.max(1,h>>1);
  }
  return levels;
}
// The ridge that keeps the water on the field, trodden and uneven: once round a plot of size x size tiles.
export function bankRing(size=4){
  const s=new Sheet(),c=size/2-.02,n=size*7,across=[[-.085,0],[-.045,.034],[0,.046],[.05,.032],[.1,0]],pts=[];
  for(let e=0;e<4;e++)for(let i=0;i<n;i++){const t=i/n*2-1;pts.push([[t*c,-c],[c,t*c],[-t*c,c],[-c,-t*c]][e]);}
  const rows=pts.map(([x,z],i)=>{
    const out=unit([Math.sign(x)*Math.max(0,Math.abs(x)-c+.12),0,Math.sign(z)*Math.max(0,Math.abs(z)-c+.12)]),w=.018*Math.sin(i*1.9)+.012*Math.sin(i*.7),h=.86+.3*Math.sin(i*2.3)*Math.sin(i*.9);
    return across.map(([d,y])=>{const p=[x+out[0]*(d+w),y*h-.003,z+out[2]*(d+w)];return s.point(p,unit([out[0]*d*9,1,out[2]*d*9]),[p[0]*.5,p[2]*.5+y*2],1);});
  });
  rows.forEach((a,i)=>{const b=rows[(i+1)%rows.length];for(let k=0;k<across.length-1;k++)s.quad(a[k],b[k],b[k+1],a[k+1]);});
  return s.done();
}
const picture=async(name,fit)=>{
  const image=await loadAgain(new T.ImageLoader(),new URL('../assets/materials/'+name,import.meta.url).href),t=new T.Texture(image);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;fit?.(t,image);t.needsUpdate=true;return t;
};
// -> { material, yard } with the pictures in place, or null while they are on their way or if they never come
export function cropMaterials(clock,ready){
  Promise.all([picture('crops.webp',(t,image)=>{t.mipmaps=keepCover(image);t.generateMipmaps=false;t.minFilter=T.LinearMipmapLinearFilter;}),
    picture('yard.webp',t=>{t.wrapS=t.wrapT=T.RepeatWrapping;})]).then(([map,ground])=>{
    const make=(name,geo,colour)=>{
      const m=plantMaterial(name,{map,color:new T.Color(...colour),vertexColors:true,alphaTest:.4,side:T.DoubleSide,normalMap:null,normalScale:new T.Vector2(1,1)},geo,clock);
      m.normalNode=normalize(normalViewGeometry.mul(.55).add(cameraViewMatrix.mul(vec4(0,1,0,0)).xyz));   // the same light on either side of a leaf
      return m;
    };
    ready({wheat:make('wheat',wheatTile(true),[1.85,1.5,1.3]),tea:make('tea',hedgeTile(true),[2.1,1.95,1.7]),
      yard:new T.MeshStandardMaterial({map:ground,roughness:1,side:T.DoubleSide,color:new T.Color(1.05,1,.94)})});
  }).catch(error=>console.warn('No pictures of the crops',error));
}
export const cropShapes={wheat:wheatTile,shoots:shootTile,stubble:stubbleTile,hedge:hedgeTile,flush:flushTile};
