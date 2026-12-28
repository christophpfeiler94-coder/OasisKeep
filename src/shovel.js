// The hand-forged shovel of the slave, the peasants' pit and the Dune Prospector. Its outline follows one photograph-like picture
// (tools/shovel/source.jpg), so that the picture's own iron, rust, rivets and wood lie on it exactly: front, back, and the shaft
// unrolled in two lengths. Hand space as in tools/forge.mjs: haft along +Y, the upper grip at 0, knuckles to +X, hollow to +Z.
import * as T from 'three';
import { texture } from 'three/tsl';

export const shovelId=30;                                 // in the place of a finish (surface-library.js) in _wcol, see armour.js
const TAG=8+shovelId+.5;                                  // gearTag, not imported: forge.js needs this file
const W=1600,H=1024,PX=.000184;                           // the sheet; the size of one pixel of the picture
const TOP=524,FOOT=1974,REACH=351,TIP=.638,END=-.082,LIP=.379,R=.0117;
const height=py=>TIP-(1968-py)*PX,row=y=>1968-(TIP-y)/PX;
const headUV=(x,y,back)=>[((back?502:2)+496*((back?-x:x)/PX+REACH)/(2*REACH))/W,(row(y)-TOP)/(FOOT-TOP)];
// Half the width of the plate from the socket to the tip, in pixels of the picture.
const OUTLINE=[[1052,71],[1080,83],[1105,105],[1122,150],[1134,262],[1150,290],[1172,312],[1210,335],[1280,341],[1400,332],[1510,321],[1610,295],[1710,252],[1800,197],[1880,121],[1940,51],[1967,9]];
const RIDGE=[1052,1500];                                  // the socket runs out into the blade as a ridge, hollow at the back

function build(){
  const pos=[],uv=[],col=[],idx=[],iron=[.150,.112,.087],wood=[.219,.145,.088];
  const put=(p,t,c)=>{pos.push(...p);uv.push(...t);col.push(...c,TAG);return pos.length/3-1;};
  const grid=(rows,flip)=>{for(let i=1;i<rows.length;i++)for(let j=1;j<rows[i].length;j++){
    const a=rows[i-1][j-1],b=rows[i-1][j],c=rows[i][j],d=rows[i][j-1];idx.push(...(flip?[a,c,b,a,d,c]:[a,b,c,a,c,d]));}};
  // The shaft, a little uneven as a hewn pole is, in two lengths of the sheet; its end is rounded off.
  const sides=10,mid=(END+LIP)/2,pole=(ys,strip)=>grid(ys.map(([y,r])=>Array.from({length:sides+1},(_,k)=>{
    const a=k/sides*Math.PI*2,q=r*(1+.045*Math.sin(a*2+y*17)*(r>.006));
    return put([Math.sin(a)*q+.0006*Math.sin(y*23),y,Math.cos(a)*q+.0006*Math.cos(y*19)],
      [(1002+300*strip+8+k/sides*280)/W,Math.min(1,Math.max(0,(y-(strip?mid:END)+(r<.009?r-.012:0)+(strip?0:.012))/(mid-END+.012)))],wood);})),false);
  pole([[END,.0001],[END,.0085],[END+.0035,R*1.03],[END+.02,R],[mid,R]],0);
  pole([[mid,R],[LIP-.06,R*1.02],[LIP+.004,.0129]],1);
  // The socket: a front and a back half, each with its side of the picture.
  const neck=height(OUTLINE[0][0]),tube=[[LIP,.01285],[height(586),.0132],[height(597),.0151],[height(740),.0141],[neck,.01306]];
  for(const back of [false,true])grid((back?tube:[...tube,[neck+.005,.0124]]).map(([y,r])=>Array.from({length:7},(_,k)=>{
    const a=(k/6-.5)*Math.PI+(back?Math.PI:0),x=Math.sin(a)*r;return put([x,y,Math.cos(a)*r],headUV(x*.975,y,back),iron);})),false);
  // The plate: dished, thicker along the middle, its rim worn thin.
  const sheet=back=>OUTLINE.map(([py,w],i)=>{
    const y=height(py),half=w*PX,t=Math.min(1,(py-RIDGE[0])/(RIDGE[1]-RIDGE[0])),r=.01306,rw=Math.min(half*.99,r*(1-.55*t)),up=r*(1-t)**1.25;
    const down=(py-1052)/916,dish=.019*Math.sin(Math.PI*Math.min(1,down*1.15+.06))**.7*Math.min(1,half/.05),sag=.012*down*down;
    const xs=[-1,-.72,-.4,0,.4,.72,1].map(q=>q*rw),wing=[.36,.72,1].map(q=>rw+(half-rw)*q),all=[...wing.map(x=>-x).reverse(),...xs,...wing];
    return all.map((x,j)=>{
      const edge=j===0||j===all.length-1||i===OUTLINE.length-1,inside=Math.abs(x)<rw?Math.sqrt(1-(x/rw)**2)**(1+t)*up:0;
      const z=dish*(x/Math.max(half,.001))**2-sag*.4+inside+(edge?.0004:.0013)*(back?-1:1);
      return put([x,y,z],headUV(x*.985,y,back),iron);});});
  const front=sheet(false),rear=sheet(true);grid(front,false);grid(rear,true);
  // Its rim wears the iron just inside it. rim: the numbers of two rows of corners, front and back
  const at=i=>pos.slice(i*3,i*3+3),rim=(near,far,flip)=>grid([near.map(i=>put(at(i),uv.slice(i*2,i*2+2),iron)),
    far.map((i,k)=>{const [x,y]=at(near[k]);return put(at(i),headUV(x*.94,y-.002-(k%2)*.0003,false),iron);})],flip);
  const last=front.length-1,end=front[0].length-1;
  rim(front.map(q=>q[0]),rear.map(q=>q[0]),false);rim(front.map(q=>q[end]),rear.map(q=>q[end]),true);rim(front[last],rear[last],false);
  // The end of the shaft in the shadow of the socket, which opens towards the blade.
  const disc=(x,z)=>put([x,neck-.001,z],headUV(x*.35,height(1082)+z*.25,true),wood),c=disc(0,0),ring=Array.from({length:13},(_,k)=>disc(Math.sin(k/6*Math.PI)*.0129,Math.cos(k/6*Math.PI)*.0129));
  for(let k=0;k<12;k++)idx.push(c,ring[k],ring[k+1]);
  // Heads of the rivets.
  for(const [px,py,r,back] of [[0,654,.0042],[0,884,.0042],[-14,716,.003,1],[-14,904,.003,1]]){
    const y=height(py),x=(back?-px:px)*PX,s=back?-1:1,z=s*(.0141+(740-py)*4e-6-.0006),head=Array.from({length:6},(_,k)=>{const a=k/6*Math.PI*2,u=x+Math.cos(a)*r,v=y+Math.sin(a)*r;return put([u,v,z],headUV(u,v,back),iron);});
    const top=put([x,y,z+s*r*.62],headUV(x,y,back),iron);for(let k=0;k<6;k++)idx.push(...(back?[top,head[(k+1)%6],head[k]]:[top,head[k],head[(k+1)%6]]));
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),3));
  g.setAttribute('uv',new T.BufferAttribute(new Float32Array(uv),2));
  g.setAttribute('_wcol',new T.BufferAttribute(new Float32Array(col),4));
  g.setIndex(idx);g.computeVertexNormals();
  // The seam of the shaft is one line, not an edge.
  const n=g.attributes.normal,p=g.attributes.position,same=new Map(),v=new T.Vector3();
  const poleEnd=(5+3)*(sides+1);
  for(let i=0;i<poleEnd;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(q=>Math.round(q*1e5)).join();(same.get(k)||same.set(k,[]).get(k)).push(i);}
  for(const all of same.values())if(all.length>1&&all.length<5){v.set(0,0,0);for(const i of all)v.add(new T.Vector3().fromBufferAttribute(n,i));v.normalize();for(const i of all)n.setXYZ(i,v.x,v.y,v.z);}
  return g;
}
let made;
export const shovelMesh=()=>(made||=build()).clone();

// Its colour and surface (relief in x and y, roughness, metal). Until they are here it is plain brown iron.
const flat=(c,space)=>{const t=new T.DataTexture(new Uint8Array(c),1,1);t.colorSpace=space;t.needsUpdate=true;return t;};
let maps=null,asked=null;
export const shovelNodes=()=>maps||=[texture(flat([108,94,83,255],T.SRGBColorSpace)),texture(flat([128,128,160,128],T.NoColorSpace))];
export const loadShovel=load=>asked||=Promise.all(['shovel-paint','shovel'].map(n=>load(new URL('../assets/units/'+n+'.ktx2',import.meta.url).href))).then(two=>{
  two.forEach((t,i)=>{t.colorSpace=i?T.NoColorSpace:T.SRGBColorSpace;t.anisotropy=8;t.needsUpdate=true;shovelNodes()[i].value=t;});
},e=>{asked=null;console.warn('Shovel without its picture',e);});
