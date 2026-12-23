// The glazed domes of the great buildings: one gore, drawn as vectors, wraps from the base ring (bottom) to the crown (top).
// It repeats sideways every four ribs. node tools/civic/gen_domes.mjs -> textures/dome_{star,rose,plain}{,_nrm}.png
//   dome_star   the university: a night-blue sky of stars over a girih band
//   dome_rose   the cathedral: turquoise fish-scale tiles, climbing roses and a gilt lancet arcade
//   dome_plain  barracks, tannery and armoury: turquoise courses with lapis zigzags
import sharp from 'sharp';
import path from 'node:path'; import { fileURLToPath } from 'node:url';
const out=path.join(path.dirname(fileURLToPath(import.meta.url)),'textures/'),S=1024,tau=2*Math.PI,f=x=>+x.toFixed(2);
const C={night:'#12336b',lapis:'#1b4f97',deep:'#0f6f80',turq:'#1b97a3',light:'#35b9bb',mint:'#a9e3d0',cream:'#fbeecb',gold:'#e8b04a',brown:'#8a5a24',rose:'#b8443a',ink:'#0c2440'};
let rnd=7;const rand=()=>(rnd=(rnd*16807)%2147483647)/2147483647;
const P=(d,fill='none',s='none',w=1)=>`<path d="${d}" fill="${fill}" stroke="${s}" stroke-width="${w}"/>`;
const O=(x,y,r,fill,s='none',w=1)=>`<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${fill}" stroke="${s}" stroke-width="${w}"/>`;
const R=(x,y,w,h,fill)=>`<rect x="${f(x)}" y="${f(y)}" width="${w}" height="${h}" fill="${fill}"/>`;
const star=(x,y,n,r,k,fill,s,w,a0=-Math.PI/2)=>P(Array.from({length:2*n},(_,i)=>{const a=a0+i*tau/(2*n),q=i%2?r*k:r;return(i?'L':'M')+f(x+q*Math.cos(a))+' '+f(y+q*Math.sin(a));}).join('')+'Z',fill,s,w);
// Anything drawn near one side is drawn again beyond the other, so the gores join without a seam.
const wrap=(x,g)=>[-S,0,S].map(d=>`<g transform="translate(${f(x+d)} 0)">${g}</g>`).join('');
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
function courses(a,b,h,w,y0=0,y1=S){                                               // glazed bricks in running bond
  let s='';for(let y=y0,j=0;y<y1;y+=h,j++)for(let i=0;i<S/w;i++){const x=i*w+(j%2?w/2:0),c=mix(a,b,rand());for(const d of [0,-S])s+=R(x+d+1.5,y+1.5,w-3,h-3,c);}return s;
}
const line=(y,h,c)=>R(0,y,S,h,c);
const designs={
  star(){
    let s=line(0,S,C.ink)+courses(C.night,C.lapis,32,64);
    for(let j=0;j<5;j++)for(let i=0;i<4;i++){                                          // stars, larger towards the foot
      const x=i*256+(j%2?128:0),y=96+j*124,r=30+j*9;
      s+=wrap(x,star(0,y,8,r+9,.62,C.ink)+star(0,y,8,r,.62,C.gold,C.brown,2)+star(0,y,8,r*.66,.6,C.cream)+O(0,y,r*.2,C.lapis)+O(128,y,7,C.mint,C.ink,3)+O(128,y-62,4,C.gold)+O(128,y+62,4,C.gold));
    }
    s+=line(676,348,C.deep)+courses(C.deep,C.turq,29,64,684,974);                      // the girih band at the foot
    const strap=(w,c)=>[0,1,2,3].map(i=>wrap(i*256,[0,1,2,3].map(k=>`<rect x="-88" y="-88" width="176" height="176" transform="translate(128 828) rotate(${k*22.5})" fill="none" stroke="${c}" stroke-width="${w}"/>`).join('')+P('M0 700L-42 828L0 956L42 828Z','none',c,w))).join('');
    s+=strap(17,C.ink)+strap(10,C.cream);
    for(let i=0;i<4;i++)s+=wrap(i*256+128,star(0,828,8,58,.66,C.night,C.gold,6)+star(0,828,8,34,.5,C.gold)+O(0,828,9,C.rose,C.cream,3))+wrap(i*256,star(0,828,4,30,.5,C.gold,C.ink,4));
    for(const y of [672,980])s+=line(y,26,C.ink)+line(y+4,18,C.gold)+line(y+9,8,C.night);
    return s+line(1006,18,C.lapis);
  },
  rose(){
    let s=line(0,S,C.ink);
    for(let j=0,y=-40;y<S;y+=46,j++)for(let i=0;i<8;i++){                              // scales overlap downward, so draw from the top
      const x=i*128+(j%2?64:0),c=mix(C.turq,C.light,rand()*.9),d=h=>`M${-61+h} ${y-30}V${y+28}Q${-58+h} ${y+66-h} 0 ${y+88-h}Q${58-h} ${y+66-h} ${61-h} ${y+28}V${y-30}Z`;
      s=wrap(x,P(d(0),c,C.ink,4)+P(`M0 ${y+30}V${y+74}`,'none',mix(c,C.cream,.35),4))+s.replace(line(0,S,C.ink),'');
    }
    s=line(0,S,C.ink)+s;
    for(let i=0;i<4;i++){                                                              // a rose stem climbs each rib
      let g=P('M0 760C-46 700 46 640 0 580S-34 470 0 410S18 330 0 270','none',C.ink,17)+P('M0 760C-46 700 46 640 0 580S-34 470 0 410S18 330 0 270','none',C.gold,9);
      for(const [y,q,k] of [[690,1,1],[640,-1,1],[520,1,.85],[470,-1,.85],[350,1,.65]])g+=`<g transform="translate(0 ${y}) scale(${q*k} ${k})">`+P('M2 0C30 -10 56 -36 60 -66C28 -62 4 -38 2 0Z',C.mint,C.ink,5)+P('M8 -8L46 -52','none',C.deep,4)+'</g>';
      for(const [y,r] of [[580,42],[410,34],[262,26]]){for(let k=0;k<6;k++){const a=k*tau/6;g+=O(r*.62*Math.cos(a),y+r*.62*Math.sin(a),f(r*.46),C.rose,C.ink,4);}g+=O(0,y,f(r*.5),C.cream,C.ink,3)+O(0,y,f(r*.24),C.gold);}
      s+=wrap(i*256+128,g);
    }
    s+=line(748,276,C.night)+courses(C.night,C.lapis,34,64,756,994);                   // the lancet arcade
    for(let i=0;i<8;i++){
      const arch=(w,t)=>`M${-w} 990V${t+80}Q${-w} ${t+30} 0 ${t}Q${w} ${t+30} ${w} ${t+80}V990Z`;
      s+=wrap(i*128+64,P(arch(56,768),C.ink)+P(arch(51,775),C.gold)+P(arch(41,792),C.ink)+P(arch(37,798),i%2?C.deep:C.lapis)+star(0,880,8,29,.5,C.cream,C.ink,3)+O(0,880,8,C.rose)+P('M0 978L-20 950L0 922L20 950Z',C.gold,C.ink,3));
    }
    for(const y of [736,994])s+=line(y,24,C.ink)+line(y+4,16,C.gold);
    return s+line(1016,8,C.lapis);
  },
  plain(){
    let s=line(0,S,C.ink)+courses(C.turq,C.light,32,64);
    const zig=(y,h,c,w)=>P('M-64 '+y+Array.from({length:18},(_,i)=>`L${i*64} ${i%2?y:y-h}`).join(''),'none',c,w);
    for(const y of [250,520])s+=zig(y,64,C.ink,30)+zig(y,64,C.lapis,20)+zig(y,64,C.mint,5);
    s+=line(790,234,C.night)+courses(C.night,C.lapis,32,64,800,1000);
    for(let i=0;i<8;i++)s+=wrap(i*128+64,P('M0 812L56 900L0 988L-56 900Z',C.ink)+P('M0 822L49 900L0 978L-49 900Z',C.light,C.mint,5)+star(0,900,8,26,.55,C.gold,C.ink,3))+wrap(i*128,O(0,900,8,C.gold,C.ink,3));
    for(const y of [782,1000])s+=line(y,22,C.ink)+line(y+4,14,C.gold);
    return s;
  },
};
// Broad waves that repeat across the sheet: the firing of the glaze.
const wave=(x,y,p)=>Math.sin(tau*(3*x+2*y)/S+p)*.4+Math.sin(tau*(-5*x+7*y)/S+2*p)*.3+Math.sin(tau*(11*x+4*y)/S+3*p)*.3;
for(const [name,draw] of Object.entries(designs)){
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${2*S}" height="${2*S}" viewBox="0 0 ${S} ${S}" stroke-linejoin="round" stroke-linecap="round">${draw()}</svg>`;
  const a=await sharp(Buffer.from(svg)).resize(S,S).removeAlpha().raw().toBuffer(),h=new Float32Array(S*S),rgb=Buffer.alloc(3*S*S),nrm=Buffer.alloc(3*S*S);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){
    const i=y*S+x,l=(a[3*i]+a[3*i+1]+a[3*i+2])/765,k=1+.05*wave(x,y,name.length)+.05*(rand()-.5);
    h[i]=Math.min(1,Math.max(0,(l-.12)/.14))*1.5+.02*rand();                          // dark ink lines are the sunk joints
    for(let c=0;c<3;c++)rgb[3*i+c]=Math.min(255,a[3*i+c]*k);
  }
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){
    const g=(u,v)=>h[((v+S)%S)*S+(u+S)%S],nx=g(x-1,y)-g(x+1,y),ny=g(x,y+1)-g(x,y-1),q=Math.hypot(nx*.6,ny*.6,1),i=3*(y*S+x);
    nrm[i]=127.5+127.5*nx*.6/q;nrm[i+1]=127.5+127.5*ny*.6/q;nrm[i+2]=127.5+127.5/q;
  }
  const raw={raw:{width:S,height:S,channels:3}};
  await sharp(rgb,raw).png().toFile(out+'dome_'+name+'.png');await sharp(nrm,raw).png().toFile(out+'dome_'+name+'_nrm.png');
}
