// All vector drawings are original. Supersample each chart independently
// to keep the fine tracery legible in the mip chain.
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { chart } from './faience.mjs';
import { seedRand,tau } from './meshcraft.mjs';

const ink='#0b2339',blue='#193d75',cobalt='#104e7e',sea='#087784',aqua='#2cb7b3',
 mint='#9adfc6',sand='#fce7ac',ivory='#fff4d5',gold='#ecb74f',amber='#bf712a',
 rust='#933722',red='#bc4729',oak='#864424',shade='#31191a';
const fix=x=>+x.toFixed(2);
function design(name,w,h){
  let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w*2}" height="${h*2}" viewBox="0 0 ${w} ${h}" stroke-linecap="round" stroke-linejoin="round">`;
  const shape=(desc,c,s,t)=>svg+=`<${desc} fill="${c}" stroke="${s||'none'}" stroke-width="${t||1}"/>`;
  const rect=(x,y,b,d,...arg)=>shape(`rect x="${x}" y="${y}" width="${b}" height="${d}"`,...arg);
  const circle=(x,y,r,...arg)=>shape(`circle cx="${x}" cy="${y}" r="${r}"`,...arg);
  const path=(d,...arg)=>shape(`path d="${d}"`,...arg);
  const line=(d,c,t)=>path(d,'none',c,t);
  const group=(x,y,a,k,fn)=>{
    svg+=`<g transform="translate(${x},${y}) rotate(${a}) scale(${Array.isArray(k)?k.join(' '):k})">`;
    fn();svg+='</g>';
  };
  const star=(x,y,n,r,k,c,s,t,angle=0)=>{
    let d='';
    for(let i=0;i<2*n;i++){
      const a=i*tau/(2*n)+angle,b=i%2?r*k:r;
      d+=(i?'L':'M')+fix(x+b*Math.cos(a))+' '+fix(y+b*Math.sin(a));
    }
    path(d+'Z',c,s,t);
  };
  const leaf=(x,y,a,r,c=aqua,g=ivory)=>group(x,y,a,r/100,()=>{
    path('M0 0 Q-44 -34 -19 -72 L0 -100 L19 -72 Q44 -34 0 0Z',c,ink,3.8);
    path('M0 -7 Q-22 -35 0 -81 Q22 -35 0 -7Z',g);
    path('M0 -34l-13 -21l13 7l13 -7Z',sea);
  });
  const tulip=(x,y,a,r,c=rust,g=sand)=>group(x,y,a,r/100,()=>{
    path('M0 0C-17 -9 -43 -19 -36 -48Q-33 -68 -53 -80Q-22 -79 -20 -53Q-20 -74 0 -100Q20 -74 20 -53Q22 -79 53 -80Q33 -68 36 -48Q43 -19 17 -9 0 0Z',c,g,3.4);
    path('M0 -8Q-21 -23 0 -76Q21 -23 0 -8Z',g);
    circle(0,-29,6,gold);
  });
  const rosette=(x,y,r,c=aqua,g=sand,rich=true)=>group(x,y,0,r/100,()=>{
    star(0,0,8,105,.762,ink,g,2);
    star(0,0,8,100,.762,c,ink,2.1);
    star(0,0,8,91,.755,blue,g,3.9);
    if(rich)for(let i=0;i<8;i++){
      group(0,0,45*i,1,()=>{
        leaf(0,-30,0,52,c,g);
        circle(22,-55,4.6,gold,ink,1.9);
      });
    }
    star(0,0,8,rich?42:66,.7,c,g,3.7);
    star(0,0,8,rich?32:51,.46,g,ink,1.6);
    circle(0,0,rich?12:19,blue,gold,2.6);
    circle(0,0,rich?7:13,gold);
  });
  function frame(cols,widths,gap=0){
    let r=gap;
    for(let i=0;i<cols.length;i++){
      const t=widths[i];r+=t*.5;
      rect(r,r,w-2*r,h-2*r,'none',cols[i],t+.4);r+=t*.5;
    }
  }
  function knots(n,bg,fg,trim,thick){
    const step=w/n,a=step*.5;
    rect(0,0,w,h,bg);
    for(let i=0;i<=n;i++)for(let j=0;j<=Math.ceil(h/step);j++){
      const x=step*i,y=step*j;
      const diamond=`M${x} ${y-a}l${a} ${a}l-${a} ${a}l-${a} -${a}Z`;
      for(const [col,t] of [[ink,.112],[trim,.073],[fg,.036]])line(diamond,col,step*t*thick);
      star(x,y,8,a*.69,.738,fg,trim,step*.026);
      star(x,y,8,a*.495,.66,bg,ink,step*.019);
      star(x,y,8,a*.30,.52,trim);
      circle(x,y,step*.047,fg);
      star(x+a,y+a,4,a*.89,.48,fg,trim,.026*step);
      star(x+a,y+a,4,a*.67,.4,bg,ink,.036*step);
      circle(x+a,y+a,.086*step,trim);
    }
  }
  const vine=(x,y,k,col=aqua)=>{
    group(x,y,0,k,()=>{
      const stem='M-128 0C-86 -88 18 105 93 23C153 -27 65 -83 33 -44C3 -10 43 23 62 -1';
      for(const [color,t] of [[ink,12],[sand,8],[gold,3]])line(stem,color,t);
      leaf(-68,-16,-33,55,col);
      leaf(35,47,159,49,col);
      tulip(-23,3,121,65,rust);
      rosette(66,-12,28,col,ivory,false);
    });
  };
  const plait=(y,b,s,rs)=>{
    for(let x=b;x<=w-b;x+=s){
      star(x,y,4,s*.51,.47,sea,sand,s*.028);
      rosette(x,y,s*.39,rs,sand,false);
    }
  };
  const palm=(x,y,k,c)=>group(x,y,0,k,()=>{
    for(const mirror of [-1,1])group(0,0,0,[mirror,1],()=>{
      path('M0 8Q1 103 20 154L-8 154V7Z',c);
      for(let j=0;j<4;j++)group(0,0,19+j*29,1,()=>{
        path('M0 1Q-32 -96 15 -150Q49 -75 0 1Z',c);
        for(let i=0;i<5;i++)line(`M${i*2-4} ${-19-i*19}l-26 -21`,blue,3.1);
      });
      circle(17,21,9,c);circle(27,30,6,c);
      line('M-3 154h103v-22h-26v11H38',c,11);
    });
  });
  const border=()=>frame([ink,sand,sea,ivory,blue,gold,ink],[6,9,16,6,9,6,5]);
  if(name==='gate'){
    // A mirrored pair of winged deer beneath a sunburst. The lower
    // opening follows the same pointed arch as the modelled brick courses.
    rect(0,0,w,h,blue);
    for(let i=0;i<=12;i++)for(let j=0;j<12;j++){
      const x=i*128+64*(j%2),y=j*128+26;
      star(x,y,8,58,.62,cobalt,sea,3);
      circle(x,y,11,sea);
      circle(x,y,6,sand);
    }
    for(const q of [-1,1])group(w/2,0,0,[q,1],()=>{
      for(let i=0;i<6;i++)vine(583,140+i*222,.77,i%2?mint:aqua);
      for(let j=0;j<4;j++)vine(92+148*j,113,.61);
      group(361,296,0,1.26,()=>{
        const body='M-129 -25Q-99 -5 -64 11C-17 42 17 -15 85 -4Q108 -8 91 -27Q131 -16 112 15Q94 39 61 39L112 78L179 94L176 107L92 100L31 62Q9 89 -47 68L-82 89L-136 120L-152 118L-107 74L-76 41Q-106 36 -125 6L-147 -15L-178 -18L-186 -28L-149 -43L-148 -64L-136 -45L-108 -57L-117 -36Z';
        path(body,gold,ink,8);path(body,'none',ivory,3);
        path('M-77 33Q-31 -77 60 -86Q68 -37 -9 20Q-4 0 4 -14Q-58 42 -77 33Z',aqua,sand,5);
        for(let j=0;j<4;j++)line(`M-68 ${28-j*5}Q-7 ${5-j*17} ${52-j*12} ${-77+j*3}`,ink,3);
        line('M-122 -42Q-105 -115 -26 -111M-122 -42Q-91 -59 -56 -86M-124 -44L-112 -101',sand,5);
        circle(-148,-31,5,ink);
        for(let j=0;j<6;j++)circle(-62+j*23,40+6*Math.cos(j),5,amber,ink,1.8);
      });
      rosette(514,642,88);
      rosette(576,873,56,gold);
      for(let j=0;j<4;j++)group(651,972+133*j,0,1,()=>{
        star(0,0,4,62,.45,sea,sand,3);rosette(0,0,46,mint,ivory,false);
      });
      const arch='M0 510 Q470 749 530 1112V1536';
      for(const [c,t] of [[ink,85],[gold,74],[ivory,66],[ink,51],[sea,39],[sand,10]])line(arch,c,t);
    });
    circle(768,267,188,blue,ink,12);star(768,267,24,202,.686,gold,sand,4);
    rosette(768,267,137,sea,ivory);
    border();
  }else if(name==='scroll'){
    knots(4,blue,sea,sand,1.23);
    for(let x=0;x<=w;x+=384)for(let y=0;y<=h;y+=384){
      rosette(x,y,133,aqua,ivory);
      tulip(x+192,y+202,0,102,red);
      tulip(x+192,y+182,180,102,aqua);
    }
  }else if(name==='door'){
    rect(0,0,w,h,oak);
    for(let x=0;x<w;x+=64){
      rect(x,0,64,h,'none',shade,6);
      rect(x+7,2,52,h-4,'none','#b67438',3);
    }
    for(const x of [256,768]){
      rect(x-210,53,420,1430,shade,amber,16);
      for(const y of [327,768,1209]){
        rect(x-190,y-204,380,408,oak,gold,7);
        rect(x-173,y-190,346,380,shade,amber,16);
        star(x,y,8,162,.71,oak,gold,9);
        rosette(x,y,106,amber,gold);
      }
      const k=x<512?x+93:x-93;
      circle(k,783,61,amber,shade,11);circle(k,783,47,gold);
      circle(k,822,37,'none',ink,18);circle(k,821,37,'none',gold,9);
    }
    rect(496,0,32,h,shade,gold,5);
    border();
  }else if(name==='braid'||name==='vine'){
    rect(0,0,w,h,name==='braid'?sea:blue);
    for(let j=0;j<2;j++)group(0,j*h,0,[1,j?-1:1],()=>{
      for(const [y,c,t] of [[12,ink,24],[29,gold,11],[46,blue,24],[66,sand,14],[92,ink,38],[117,gold,8]])
        line(`M0 ${y}H${w}`,c,t);
      for(let x=0;x<w;x+=64)path(`M${x} 94l32 -15l32 15l-32 12Z`,j?aqua:ivory);
    });
    if(name==='vine'){
      for(let i=0;i<6;i++)vine((i+.5)*w/6,h/2,1.49);
    }else{
      for(let x=0;x<=w;x+=256){
        star(x,256,4,154,.54,blue,gold,9);
        rosette(x,256,104,x%512?rust:aqua,ivory);
      }
    }
  }else if(name==='rug'){
    knots(12,rust,red,gold,.75);
    for(const x of [335,768,1201]){
      star(x,h/2,4,306,.63,ink,sand,14);
      star(x,h/2,4,281,.63,sea,red,16);
      rosette(x,h/2,196,rust,ivory);
    }
    for(const y of [108,h-108]){
      rect(0,y-70,w,140,ink,gold,10);
      plait(y,60,117,rust);
    }
    frame([shade,gold,rust,sand,blue,gold],[9,9,13,8,16,6]);
  }else if(name==='banner'){
    rect(0,0,w,h,blue);
    for(let i=0;i<2;i++)for(let x=0;x<=w;x+=96){
      const y=i?h-92:92;
      star(x,y,4,51,.5,cobalt,gold,3);circle(x,y,8,gold);
    }
    for(const x of [161,1375])for(let y=208;y<1024;y+=148)rosette(x,y,43,gold,sand,false);
    star(w/2,h/2,12,385,.875,cobalt,amber,5);
    star(w/2,h/2,12,365,.875,blue,gold,12);
    palm(w/2,h*.492,1.63,gold);
    frame([ink,gold,blue,gold],[14,12,12,6]);
  }else if(name==='rose'||name==='sun'){
    knots(6,name==='sun'?red:blue,name==='sun'?amber:cobalt,gold,.86);
    rosette(512,512,466,name==='sun'?amber:aqua,ivory);
    border();
  }else if(name==='dome'){
    rect(0,0,w,h,sea);
    for(let i=0;i<8;i++)for(let j=0;j<16;j++){
      const x=i*128,y=j*64;
      rect(x,y,128,64,(i+j)%3===1?'#25969c':'#18838e',cobalt,3);
    }
    for(let x=0;x<=w;x+=256){
      tulip(x,744,0,450,blue,mint);leaf(x,614,0,198,gold,ivory);
      tulip(x+128,291,180,272,sea,gold);
      rosette(x,811,98,blue,gold);
    }
    plait(962,0,128,mint);
  }else if(name==='screen'){
    rect(0,0,w,h,'#160f13');
    for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){
      const x=i*128,y=j*128;
      star(x,y,8,83,.77,'none',shade,18);
      star(x,y,8,83,.77,'none',amber,10);
      star(x,y,8,71,.77,'none',gold,3);
      circle(x+64,y+64,18,oak,amber,4);
    }
    frame([oak,amber,shade,gold],[19,12,9,5]);
  }else{
    knots(7,cobalt,aqua,ivory,1);
    for(let y=0;y<=1024;y+=256)for(let x=0;x<=1024;x+=256)rosette(x,y,75,gold);
  }
  return Buffer.from(svg+'</svg>');
}

const W=4096,raw={width:W,height:W,channels:3},rgb=Buffer.alloc(W*W*3),rand=seedRand(92183);
const byte=x=>Math.round(Math.max(0,Math.min(x,255)));
// Draw height, metal coverage and roughness from the original masks.
// The same gold pigment is silk thread, fired glaze or leaf depending on
// the chart. Never infer the height of a joint from the final brightness.
const S=W/2,material=Buffer.alloc(S*S*4);
const clamp=x=>Math.max(0,Math.min(1,x));
for(const [id,[x0,y0,w,h]] of Object.entries(chart)){
  const image=await sharp(design(id,w,h)).resize(w,h).removeAlpha().raw().toBuffer();
  const cloth=id==='banner'||id==='rug',wood=id==='door'||id==='screen';
  const dim=cloth?2:wood?65:id==='dome'?64:83;
  const variation=Array.from({length:Math.ceil(w/dim)*Math.ceil(h/dim)},()=>.994+(rand()-.5)*.084);
  const relief=new Float32Array(w*h),orm=new Uint8Array(w*h*2);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=(y*w+x)*3,i=((y0+y)*W+x+x0)*3;
    const grain=(rand()-.5)*.085,fleck=rand()<.005?.62:1;
    const u=x/dim,v=y/dim;
    const grout=(u%1)*dim<1.035||(v%1)*dim<1.035;
    const shadow=variation[Math.floor(v)*Math.ceil(w/dim)+Math.floor(u)];
    const weave=cloth?.98+.073*(Math.cos(x*2.7)+Math.cos(y*2.85)):
      wood?1.06+.097*Math.sin(x*.31+1.5*Math.sin(y*.011+x*.043)):1.01-.18*grout;
    const light=(shadow+grain)*fleck*weave+.035*Math.sin((x+y)*.025);
    for(let k=0;k<3;k++)rgb[i+k]=byte(image[j+k]*light);
    const r=image[j],g=image[j+1],b=image[j+2];
    const leaf=clamp((r-g-19)/37)*clamp((g-b-22)/52)*clamp((r-159)/57);
    const wire=clamp((r-40)/98);
    const edge=Math.min(u%1,1-u%1,v%1,1-v%1)*dim;
    const gap=clamp(1-edge/2.5);
    const raised=id==='screen'?wire*2.7:wood?leaf*1.9+(weave-1)*1.3:
      cloth?1.4*(weave-1)+.3*leaf:leaf*.89+clamp((g-119)/96)*.35-1.6*gap+(shadow-1)*3;
    const metal=cloth?0:leaf*(wood?.88:id==='dome'?.18:.57);
    const rough=cloth?.81-leaf*.17:wood?.61-leaf*.31:.31-leaf*.074+.42*gap;
    const offset=y*w+x;
    relief[offset]=raised+grain-1.08*(1-fleck);
    orm[offset*2]=byte(metal*255);
    orm[offset*2+1]=byte((rough+grain+(.994-shadow)*.68)*255);
  }
  // Average a 2x2 footprint without crossing a chart boundary. Flip the
  // vertical slope because image rows advance in the opposite direction to V.
  for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
    const index=((y0+y)*S+x0+x)*2;
    const dx=Math.min(x+2,w-1),sx=Math.max(x-1,0),dy=Math.min(y+2,h-1),sy=Math.max(y-1,0);
    let nx=0,ny=0,b=0,a=0;
    for(let k=0;k<2;k++){
      nx+=relief[(y+k)*w+sx]-relief[(y+k)*w+dx];
      ny+=relief[dy*w+x+k]-relief[sy*w+x+k];
      for(let j=0;j<2;j++){
        const i=((y+k)*w+x+j)*2;
        b+=orm[i];a+=orm[i+1];
      }
    }
    const f=127/Math.hypot(4.5,nx,ny);
    material[index]=byte(128+nx*f); material[index+1]=byte(128+ny*f);
    material[index+2]=byte(b/4); material[index+3]=byte(a/4);
  }
  console.log(id,w,h);
}
for(const [n,suffix,quality] of [[4096,'',89],[1024,'-small',87]]){
  const result=await sharp(rgb,{raw}).resize(n,n).webp({quality,effort:5,smartSubsample:true}).toBuffer();
  await writeFile(new URL('../assets/materials/faience'+suffix+'.webp',import.meta.url),result);
  console.log(n,result.length);
  // Store four independent greyscale panels. Weighted WebP chroma and
  // premultiplied alpha would otherwise shift the normals at every edge.
  const s=n/2,packed=Buffer.alloc(s*s*4);
  for(let i=0;i<4;i++){
    const channel=Buffer.alloc(S*S);
    for(let k=0;k<channel.length;k++)channel[k]=material[4*k+i];
    const data=await sharp(channel,{raw:{width:S,height:S,channels:1}})
      .resize(s,s).greyscale().raw().toBuffer();
    if(data.length!==s*s)throw Error('Missing material channel '+i);
    for(let y=0;y<s;y++)data.copy(packed,(4*y+i)*s,y*s,(y+1)*s);
  }
  const prop=await sharp(packed,{raw:{width:s*4,height:s,channels:1}})
    .webp({quality:93,effort:5}).toBuffer();
  await writeFile(new URL('../assets/materials/faience-surface'+suffix+'.webp',import.meta.url),prop);
  console.log('Relief',s,prop.length);
}
