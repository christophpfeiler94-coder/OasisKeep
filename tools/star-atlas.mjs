// Original drawings in the coordinates of the celestial instruments.
// Uses only SVG primitives so a rebuild has no installed font dependency.
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';
const tau=2*Math.PI;
let state=307;
const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
let svg='<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048">';
const rect=(x,y,w,h,fill)=>svg+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
const dot=(x,y,r,fill)=>svg+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const line=(x,y,u,v,c,w=1)=>svg+=`<path d="M${x.toFixed(2)} ${y.toFixed(2)}L${u.toFixed(2)} ${v.toFixed(2)}" stroke="${c}" stroke-width="${w}"/>`;
const ring=(x,y,r,c,w=1)=>svg+=`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
function mark(x,y,r,col,n=4){
  const vertices=[];
  for(let i=0;i<2*n;i++){
    const a=tau*i/(2*n),d=r*(i%2?.32:1);
    vertices.push([x+d*Math.cos(a),y+d*Math.sin(a)].join(','));
  }
  svg+=`<polygon points="${vertices.join(' ')}" fill="${col}"/>`;
}
const teal='#139b9e',lapis='#172c50',night='#061538',gold='#eabc62',ivory='#ffefd2',ink='#4f2817',red='#a4452a';
rect(0,0,2048,2048,'#fff');
rect(0,0,2048,1024,night);
for(let i=0;i<=24;i++)line(i*2048/24,0,i*2048/24,1024,i%6?'#224678':'#3667a0',i%6?1.7:3);
for(let j=1;j<12;j++)line(0,j*1024/12,2048,j*1024/12,j===6?gold:'#31568a',j===6?3:2);
for(let j=0;j<2580;j++){
  const x=rnd()*2048,y=Math.acos(2*rnd()-1)*1024/Math.PI;
  const r=.7+Math.pow(rnd(),6)*2.65;
  dot(x,y,r,r>2.65?'#ffe9b9':rnd()>.5?'#84b5d6':'#a2b9cd');
}
const ecliptic=x=>512-Math.atan(Math.tan(.4091)*Math.sin(tau*x/2048))*1024/Math.PI;
for(let x=0;x<2048;x+=4)line(x,ecliptic(x),x+4,ecliptic(x+4),teal,4);
for(let j=0;j<24;j++){
  const x=j*2048/24,y=ecliptic(x);
  line(x,y-9,x,y+9,gold,2.1);
  if(j%2)mark(x,y,11,gold,8);
}
// Bright-star asterisms in approximate hours of right ascension and degrees
// of declination. Fainter decorative points are illustrative.
const groups=[
  [[11.06,61.75],[11.03,56.38],[11.9,53.7],[12.25,57],[11.06,61.75]],
  [[12.25,57],[12.9,55.96],[13.4,54.9],[13.8,49.3]],
  [[2.52,89.25],[17.54,86.6],[16.77,82],[15.73,77.8],[16.29,75.8],[15.35,71.8],[14.84,74.2],[15.73,77.8]],
  [[.15,59.15],[.675,56.54],[.945,60.7],[1.43,60.2],[1.91,63.67]],
  [[5.92,7.4],[5.58,9.9],[5.42,6.35],[5.53,-.3],[5.60,-1.2],[5.68,-1.9],[5.92,7.4]],
  [[5.53,-.3],[5.24,-8.2],[5.8,-9.6],[5.68,-1.9]],
  [[6.38,-17.95],[6.75,-16.72],[7.14,-26.4],[7.4,-29.3],[6.98,-28.97],[6.38,-17.95]],
  [[19.51,27.96],[20.37,40.26],[20.69,45.28]],[[19.75,45.1],[20.37,40.26],[20.77,33.97]],
  [[11.82,14.57],[11.24,15.4],[11.24,20.52],[11.82,14.57],[10.14,11.97],[10.12,16.76],[10.33,19.84],[10.28,23.42],[9.88,26.01],[9.76,23.77]],
  [[16.1,-11.4],[16,-22.6],[16.35,-25.6],[16.49,-26.43],[16.6,-28],[16.84,-34.3],[16.87,-38],[16.91,-42.3],[17.62,-43],[17.62,-37.1],[17.56,-37.3]],
  [[12.44,-63.1],[12.52,-57.1]],[[12.25,-58.7],[12.79,-59.7]],
  [[14.66,-60.8],[14.06,-60.37],[13.67,-53.46],[13.83,-41.7],[14.59,-42.16],[14.66,-60.8]],
  [[18.62,38.78],[18.75,37.6],[18.98,32.69],[18.83,33.36],[18.75,37.6]],
  [[6.4,52.7],[6,44.95],[5.99,37.2],[5.44,28.6],[4.95,33.16],[5.28,46.0],[6.4,52.7]],
  [[3.79,24.1],[4.48,19.18],[4.6,16.5],[5.63,21.14]],
  [[21.53,-5.57],[22.1,-.3],[22.36,-1.4],[22.48,-12],[22.96,-15.8],[22.91,-7.59]],
];
const project=([ra,dec])=>[ra*2048/24,(90-dec)*1024/180];
for(const stars of groups)for(let i=1;i<stars.length;i++){
  const [x,y]=project(stars[i-1]),[u,v]=project(stars[i]);
  if(Math.abs(x-u)<1024)line(x,y,u,v,gold,2.9);
}
for(const stars of groups)for(const p of stars){
  const [x,y]=project(p);
  dot(x,y,6,lapis);mark(x,y,11,gold);dot(x,y,3.8,ivory);
}
for(const y of [26,998]){
  for(let j=0;j<2;j++)line(0,y+j*6,2048,y+j*6,gold,j?1.7:3.4);
}

// Facing pages. The left has a polar chart, the right a chord diagram
// and engraved tables. Sides are bordered in lapis, gold leaf and madder.
const paper='#efd6a1';
for(let n=0;n<2;n++){
  const ox=n*512,oy=1024;
  rect(ox,oy,512,768,paper);
  for(let j=0;j<800;j++)dot(ox+rnd()*512,oy+rnd()*768,rnd()*2,'#d7b781');
  for(const [pad,c,w] of [[22,red,2],[32,lapis,8],[42,gold,5],[52,red,2]]){
    const l=ox+pad,r=ox+512-pad,t=oy+pad,b=oy+768-pad;
    line(l,t,r,t,c,w);line(l,b,r,b,c,w);line(l,t,l,b,c,w);line(r,t,r,b,c,w);
  }
  for(const u of [ox+38,ox+474])for(const v of [1062,1754]){
    dot(u,v,20,lapis);mark(u,v,19,gold,8);dot(u,v,6,teal);
  }
  for(const y of [1116,1706])for(let i=-5;i<=5;i++){
    const u=ox+256+i*35;
    mark(u,y,i===0?36:i%2?17:24,i%2?lapis:red,8);
    mark(u,y,i===0?29:i%2?13:18,gold,8);
    dot(u,y,5,lapis);
  }
  const x=ox+256,y=1344;
  for(let i=0;i<36;i++){
    const a=tau*i/36;
    const r=i%3?162:129;
    line(x+r*Math.cos(a),y+r*Math.sin(a),x+179*Math.cos(a),y+179*Math.sin(a),ink,i%3?2:4);
  }
  ring(x,y,190,red,4);ring(x,y,182,lapis,3);ring(x,y,158,ink,2);
  if(!n){
    for(let i=1;i<=5;i++)ring(x,y,i*30,i===5?red:ink,i===5?4:1.75);
    for(let i=0;i<12;i++){
      const a=i*tau/12;
      line(x,y,x+153*Math.cos(a),y+153*Math.sin(a),ink,1.75);
    }
    for(const group of groups){
      const onPage=group.filter(([ra,dec])=>dec>0).map(([ra,dec])=>[
        x+(90-dec)*1.61*Math.cos(ra*tau/24),y+(90-dec)*1.61*Math.sin(ra*tau/24)]);
      for(let j=1;j<onPage.length;j++)line(...onPage[j-1],...onPage[j],red,3);
      for(const point of onPage)dot(...point,4.7,lapis);
    }
    mark(x,y,19,red,8);
  }else{
    for(let i=1;i<12;i++){
      const a=i*tau/12;
      line(x+146,y,x+146*Math.cos(a),y+146*Math.sin(a),i%3?ink:red,i%3?2:4);
      dot(x+146*Math.cos(a),y+146*Math.sin(a),6,lapis);
    }
    ring(x-13,y+4,91,red,4);ring(x-32,y-62,55,teal,3);
    dot(x+146,y,8,red);
  }
  for(let j=0;j<=4;j++)line(x-178,1558+j*24,x+178,1558+j*24,red,2.4);
  for(let j=0;j<=6;j++)line(x-178+j*59.33,1558,x-178+j*59.33,1654,red,2.4);
  for(let j=0;j<4;j++)for(let i=0;i<6;i++)for(let b=0;b<3;b++){
    const u=x-164+i*59.33+b*13,v=1569+j*24;
    if(rnd()>.2)line(u,v+5,u+2,v-5,ink,2.9);
    if(rnd()>.4)line(u+2,v-5,u+8,v-5,ink,3.2);
    if(rnd()>.3)line(u+8,v-5,u+6,v+5,ink,2.55);
  }
}
// Brass ruling and contrasting enamel bands.
for(let j=0;j<2;j++){
  const x=1024,y=1024+j*160;
  rect(x,y,1024,160,j?lapis:'#e8ad4c');
  for(const dy of [10,150])line(x,y+dy,x+1024,y+dy,j?gold:ink,4);
  for(let i=0;i<90;i++){
    const px=x+i*1024/90;
    line(px,y+10,px,y+(i%10===0?114:i%5===0?88:57),j?gold:ink,i%5?2.45:4.7);
    if(i%10===5)mark(px,y+121,16,j?teal:ink,4);
  }
}
rect(1024,1344,1024,448,'#a55d31');
for(let i=0;i<370;i++){
  const y=1348+rnd()*440,amp=2+rnd()*5,a=rnd()*tau;
  const col=rnd()<.48?'#74351f':'#bd7541';
  const w=rnd()*2+.46;
  for(let j=0;j<32;j++){
    const f=z=>y+Math.sin(z*.26+a)*amp+Math.sin(z*.47+a)*2;
    line(1024+j*32,f(j),1056+j*32,f(j+1),col,w);
  }
}
rect(1024,1792,1024,256,teal);
for(let i=0;i<=16;i++)for(let j=0;j<4;j++){
  const x=1024+i*64,y=1824+j*64;
  mark(x,y,36,lapis,8);mark(x,y,27,ivory,8);mark(x,y,23,lapis,8);dot(x,y,9,gold);dot(x,y,6,teal);
}
svg+='</svg>';
const raw=await sharp(Buffer.from(svg)).webp({quality:96,smartSubsample:true}).toBuffer();
await writeFile(new URL('../assets/materials/star-atlas.webp',import.meta.url),raw);
console.log('Star atlas',raw.length);
