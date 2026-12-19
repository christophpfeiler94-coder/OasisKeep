import * as THREE from 'three';

// Surveyed in the placed model. The tiled floor is a 255-degree sector
// between two ends of the parapet. The quadrant descends below that level.
export const DECK={x:-.059816,z:-.062927,height:2.18736,radius:1.574,first:20,last:275};
const rad=Math.PI/180;
const polar=(a,r,y)=>[DECK.x+Math.cos(a*rad)*r,y,DECK.z+Math.sin(a*rad)*r];
const joint=[.508,DECK.height,.139];

export function replaceDeck(g){
  // Remove the flat fan and four long overlapping faces from the ceiling
  // which crossed the sighting slot. The instrument feet stay in place.
  const p=g.attributes.position, t=g.index.array, kept=[];
  let fan=0,overhang=0;
  for(let i=0;i<t.length;i+=3){
    const a=t[i],b=t[i+1],c=t[i+2];
    const y0=Math.min(p.getY(a),p.getY(b),p.getY(c)),y1=Math.max(p.getY(a),p.getY(b),p.getY(c));
    if(y0>2.186&&y1<2.189&&[a,b,c].some(k=>Math.hypot(p.getX(k)-DECK.x,p.getZ(k)-DECK.z)<.001)){
      fan++;continue;
    }
    if((y0>2.15&&y1<2.17&&Math.min(p.getZ(a),p.getZ(b),p.getZ(c))< -1.6)||
        (y0>2.06&&y1<2.074&&Math.max(p.getX(a),p.getX(b),p.getX(c))>1.3&&Math.min(p.getZ(a),p.getZ(b),p.getZ(c))< -1.12)){
      const cross=(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a))-(p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a));
      if(Math.abs(cross)>2){overhang++;continue;}
    }
    kept.push(a,b,c);
  }
  if(fan!==51||overhang!==4){console.warn('The observatory model changed. Check its roof survey.');return null;}
  g.setIndex(kept);
  return {fan,overhang};
}
export function deckGeometry(){
  const {x,z,height,radius,first,last}=DECK;
  const p=[x,height,z],t=[];
  for(let a=first;a<=last;a+=5){
    p.push(...polar(a,radius,height));
    const i=p.length/3-1;
    if(i>1)t.push(0,i,i-1);
  }
  const corner=p.length/3;
  p.push(...joint);
  t.push(0,corner,corner-1,0,1,corner);
  // One planar chart. Texture density is independent of wedge width,
  // position, and camera angle. A little bleed is reserved at the rim.
  const uv=[];
  for(let i=0;i<p.length;i+=3)uv.push((p[i]-x)/3.2+.5,(p[i+2]-z)/3.2+.5);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(t);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  return g;
}

export function observatoryShell(level=0){
  const pos=[],rgb=[],exposure=[],indices=[];
  const bottom=.018,roof=DECK.height;
  const colour=new THREE.Color();
  function face(color,open,...pts){
    const a=pos.length/3;
    colour.setHex(color);
    for(const v of pts){
      pos.push(...v);rgb.push(colour.r,colour.g,colour.b);exposure.push(open);
    }
    indices.push(a,a+1,a+2);
    if(pts.length===4)indices.push(a,a+2,a+3);
  }
  const palette=[0xc28b5b,0xc99262,0xd09b6c,0xc79563,0xc6905e];
  const stone=(i,j)=>palette[((Math.imul(i+78,73856093)^Math.imul(j+39,19349663))>>>0)%palette.length];
  const at=(p,h)=>[p[0],h,p[2]];
  const steps=[36,18,9][level];
  const start=polar(DECK.first,DECK.radius,roof),end=polar(DECK.last,DECK.radius,roof);
  function wall(A,B,rows,cols){
    const point=(u,y)=>[A[0]+u*(B[0]-A[0]),y,A[2]+u*(B[2]-A[2])];
    for(let i=0;i<rows;i++){
      const lo=roof*i/rows,hi=roof*(i+1)/rows;
      const shift=(i%2)*.5;
      for(let j=0;j<cols+shift;j++){
        const a=Math.max(0,(j-shift)/cols),b=Math.min(1,(j+1-shift)/cols);
        face(stone(i,j),.44,point(a,lo),point(b,lo),point(b,hi),point(a,hi));
      }
    }
  }
  // The cut has real returns all the way to the foundation. The brass rail
  // runs along the exposed lip and leaves the path of the quadrant clear.
  for(const [a,b] of [[start,joint],[joint,end]]){
    const L=Math.hypot(b[0]-a[0],b[2]-a[2]);
    const inset=p=>[p[0]-.135,p[1],p[2]+.086];
    wall(inset(a),inset(b),[20,10,3][level],Math.ceil(L*[5,3,1][level]));
    face(0x885735,.38,at(a,roof-.045),at(b,roof-.045),at(inset(b),roof-.045),at(inset(a),roof-.045));
    const out=[(a[2]-b[2])*.036/L,0,(b[0]-a[0])*.036/L];
    const point=(p,h)=>[p[0]+out[0],h,p[2]+out[2]];
    face(0xd8ab73,.96,at(a,roof+.008),at(b,roof+.008),point(b,roof+.008),point(a,roof+.008));
    face(0x175e79,.69,point(a,roof-.099),point(b,roof-.099),point(b,roof),point(a,roof));
    face(0xf1ba52,.9,point(a,roof),point(b,roof),point(b,roof+.012),point(a,roof+.012));
    if(level<2){
      const o=(t,h,r=0)=>[a[0]+(b[0]-a[0])*t+out[0]*r,roof+h,a[2]+(b[2]-a[2])*t+out[2]*r];
      const n=Math.ceil(L/.24);
      for(let j=0;j<=n;j++){
        const l=j/n-.014/L,r=j/n+.014/L;
        face(0x905222,.91,o(l,0,.8),o(r,0,.8),o(r,.116,.8),o(l,.116,.8));
        face(0xc38530,.9,o(l,0,0),o(l,0,.8),o(l,.116,.8),o(l,.116,0));
        face(0xc38530,.9,o(r,0,0),o(r,0,.8),o(r,.116,.8),o(r,.116,0));
        face(0xaf6b25,.9,o(l,0,0),o(r,0,0),o(r,.116,0),o(l,.116,0));
      }
      face(0xe4b65b,1,o(0,.122,.85),o(1,.122,.85),o(1,.122,-.05),o(0,.122,-.05));
      for(const r of [-.05,.85])face(0xaf712c,.95,o(0,.099,r),o(1,.099,r),o(1,.122,r),o(0,.122,r));
    }
  }
  const samples=[[274,1.613,2.14],[283,1.67,2.085],[303,1.773,2.053],
    [315,1.865,1.88],[333,1.924,1.664],[349.2,1.914,1.648]];
  function shape(a){
    for(let i=1;i<samples.length;i++){
      const [x,r,h]=samples[i-1],[x2,r2,h2]=samples[i];
      if(a<=x2+.0001){
        const t=Math.max(0,Math.min(1,(a-x)/(x2-x)));
        return [r+(r2-r)*t,h+(h2-h)*t];
      }
    }
    return [1.914,1.648];
  }
  for(let i=0;i<steps;i++){
    const a=274+i*75.2/steps,b=274+(i+1)*75.2/steps;
    const [ar,ha]=shape(a),[br,hb]=shape(b);
    const ra=ar+.041,rb=br+.041;
    const rows=[17,8,2][level];
    for(let j=0;j<rows;j++){
      const t=j/rows,u=(j+1)/rows;
      face(stone(i,j),.31+.47*t,polar(a,ra,ha*t),polar(b,rb,hb*t),polar(b,rb,hb*u),polar(a,ra,ha*u));
    }
    face(0x76442a,.28,polar(a,ra+.085,.14),polar(b,rb+.085,.14),polar(b,rb+.085,0),polar(a,ra+.085,0));
  }
  // A continuous foundation and dark backing behind open window shells.
  const n=steps*4;
  for(let i=0;i<n;i++){
    const a=i*360/n,b=(i+1)*360/n;
    const r=(a<274||a>349)?1.636:shape(a)[0]+.087;
    const q=(b<274||b>349)?1.636:shape(b)[0]+.087;
    face(0xb18863,.46,[DECK.x,bottom,DECK.z],polar(b,q,bottom),polar(a,r,bottom));
    if(a>=20&&b<=275)face(0x673c27,.28,polar(a,1.52,0),polar(b,1.52,0),polar(b,1.52,roof-.008),polar(a,1.52,roof-.008));
    face(stone(i,1),.52,polar(a,r,0),polar(b,q,0),polar(b,q,.115),polar(a,r,.115));
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  g.setAttribute('_shelter',new THREE.Float32BufferAttribute(exposure,1));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  return g;
}

// The six-tile Timurid monument has a complete circular instrument table.
// The brass line is rotated into the north–south axis of the paired rails.
export function timuridGeometry(level=0){
  const n=[48,32,16][level],r=1.867;
  const p=[0,2.608,0],uv=[.5,.5],indices=[];
  for(let i=0;i<n;i++){
    const a=2*Math.PI*i/n;
    const u=a-Math.atan(.25);
    p.push(r*Math.sin(a),2.608,r*Math.cos(a));
    uv.push(.5+.49*Math.sin(u),.5+.49*Math.cos(u));
    indices.push(0,i+1,(i+1)%n+1);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  return geo;
}

// These sets of loose parts are separate components of the source file.
// Require the whole triangle inside the surveyed volume. Keep the meridian,
// stone parapet and original fabric if any piece has changed.
const pieces=[
  [-1.35,-.59,.02,.77,2868],
  [-.405,-.061,-.9,-.22,1031],
  [-.38,.09,.53,1.04,276],
  [-.06,.36,.1,.52,1190],
  [-1.28,-1,-1.04,-.4,924]
];
export function liftInstruments(g){
  const p=g.attributes.position,t=g.index.array;
  const kept=[],removed=pieces.map(()=>0);
  const within=(a,x,X,z,Z)=>p.getY(a)>2.14&&p.getX(a)>x&&p.getX(a)<X&&p.getZ(a)>z&&p.getZ(a)<Z;
  for(let i=0;i<t.length;i+=3){
    const a=t[i],b=t[i+1],c=t[i+2];
    let group=-1;
    if(p.getY(a)>2.14)for(let k=0;k<pieces.length;k++){
      const [x,X,z,Z]=pieces[k];
      if(within(a,x,X,z,Z)&&within(b,x,X,z,Z)&&within(c,x,X,z,Z)){group=k;break;}
    }
    if(group<0)kept.push(a,b,c);
    else removed[group]++;
  }
  if(removed.some((n,k)=>n!==pieces[k][4]))return null;
  g.setIndex(kept);
  return removed;
}

export function observatoryBanner(level){
  const cols=[18,10,4][level],rows=[22,10,4][level];
  const p=[],t=[],uv=[];
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    const u=j/cols,v=i/rows;
    const drape=.008*Math.sin(u*Math.PI*5)*Math.sin(v*Math.PI*.85)+v*.006;
    p.push(-1.128+.12*u+drape,DECK.height+.945-v*(.641+.151*(1-2*Math.abs(u-.5))),-.502-.448*u);
    uv.push(u,v);
    if(i&&j){
      const d=p.length/3-1,c=d-1,b=d-cols-1,a=b-1;
      t.push(a,c,b,b,c,d);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(t);geo.computeVertexNormals();geo.computeBoundingSphere();geo.computeBoundingBox();
  return geo;
}
