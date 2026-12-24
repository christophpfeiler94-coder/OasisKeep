// tools/sources/insignia.png (horsehair, egret plume, engraved gilding, karakul fleece) and headcloth.png (undyed muslin, raw
// silk, quilted felt, a fringed cloth end), two photographed sheets generated with GPT Image 2.5 on ElevenLabs
// -> assets/materials/insignia.webp (colour; alpha cuts out hair, feather and fringe, and is the open sky on the turbans) and
// insignia-surface.webp (tangent normal in red and green, roughness in blue). Left half: four 512 px cells. Right half: two
// turbans of 1024 x 384, wound by src/turban.js and dyed here, then felt and cloth end, 512 x 256. Read by src/insignia.js.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { turbans,wound,outline,seamAt,PILE } from '../src/turban.js';
const at=p=>fileURLToPath(new URL('../'+p,import.meta.url)),N=512,W=4*N,H=2*N;
const clamp=v=>Math.max(0,Math.min(1,v)),step=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
// column, row, source window, cut out of the black, depth of the relief, roughness from dark to bright
const cells=[
  [0,0,{left:36,top:2,width:566,height:356},true,1.1,[.95,.58]],
  [1,0,{left:852,top:0,width:196,height:359},true,.8,[.8,.66]],
  [0,1,{left:20,top:372,width:600,height:336},false,2.6,[.78,.27]],
  [1,1,{left:652,top:368,width:600,height:344},false,3.4,[.97,.72]],
];
const colour=Buffer.alloc(W*H*4),surface=Buffer.alloc(W*H*3);
for(const [cx,cy,win,cut,depth,[dull,bright]] of cells){
  const {data}=await sharp(at('tools/sources/insignia.png')).extract(win).resize(N,N,{fit:'fill',kernel:'lanczos3'})
    .removeAlpha().raw().toBuffer({resolveWithObject:true});
  const lum=new Float32Array(N*N),alpha=new Float32Array(N*N).fill(1),rgb=Float32Array.from(data,v=>v/255);
  for(let i=0;i<N*N;i++){
    lum[i]=.3*rgb[3*i]+.59*rgb[3*i+1]+.11*rgb[3*i+2];
    if(!cut)continue;
    const x=i%N,y=i/N|0,edge=Math.min(x,N-1-x,cx?Math.min(y,N-1-y):N-1-y);
    alpha[i]=step(.05,.3,lum[i])*step(0,cx?14:7,edge);
  }
  if(cut){
    // A strand half covered by a pixel is dark there: give back the brightness of a whole one. Beyond it spread the same
    // colour outwards, or the black between the strands would creep in as the picture shrinks.
    const mean=[0,0,0];let n=0;
    for(let i=0;i<N*N;i++)if(alpha[i]>.8){n++;for(let c=0;c<3;c++)mean[c]+=rgb[3*i+c];}
    for(let c=0;c<3;c++)mean[c]/=n;
    const full=.3*mean[0]+.59*mean[1]+.11*mean[2];
    for(let i=0;i<N*N;i++){
      const lift=Math.max(1,.8*full/Math.max(.02,lum[i])),own=step(.1,.5,lum[i]);
      for(let c=0;c<3;c++)rgb[3*i+c]=rgb[3*i+c]*lift*own+mean[c]*.88*(1-own);
    }
  }
  if(cut&&!cx)for(let i=0;i<N*N;i++){ // dye pools between the strands: more contrast from one to the next, along their whole length
    const y=i/N|0;let around=0;for(let k=-24;k<=24;k+=4)around+=lum[y*N+Math.max(0,Math.min(N-1,i%N+k))];
    const k=Math.min(1.5,Math.max(.22,(lum[i]/Math.max(.05,around/13))**3.2)),t=alpha[i];
    for(let c=0;c<3;c++)rgb[3*i+c]*=k*t+(1-t)*.7;
  }
  let lo=1,hi=0;const sorted=Float32Array.from(lum).sort();lo=sorted[N*N*.02|0];hi=sorted[N*N*.98|0];
  const h=(x,y)=>lum[Math.max(0,Math.min(N-1,y))*N+Math.max(0,Math.min(N-1,x))];
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=y*N+x,k=(cy*N+y)*W+cx*N+x;
    const dx=(h(x+1,y)-h(x-1,y))*depth,dy=(h(x,y-1)-h(x,y+1))*depth,l=1/Math.hypot(dx,dy,1);
    for(let c=0;c<3;c++)colour[4*k+c]=Math.round(255*clamp(rgb[3*i+c]));
    colour[4*k+3]=Math.round(255*alpha[i]);
    surface[3*k]=Math.round(127.5*(1-dx*l));surface[3*k+1]=Math.round(127.5*(1-dy*l));
    surface[3*k+2]=Math.round(255*(dull+(bright-dull)*clamp((lum[i]-lo)/(hi-lo))));
  }
}

// ---------- cloth ----------
const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,srgb=v=>v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055;
const rgbOf=hex=>[hex>>16&255,hex>>8&255,hex&255].map(v=>linear(v/255));
const photo=async(left,top,width,height)=>{ // brightness of a panel against its own average, in linear light
  const {data}=await sharp(at('tools/sources/headcloth.png')).extract({left,top,width,height}).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const rgb=Float32Array.from(data,v=>linear(v/255)),v=new Float32Array(width*height);let mean=0;
  for(let i=0;i<v.length;i++)mean+=v[i]=.2126*rgb[3*i]+.7152*rgb[3*i+1]+.0722*rgb[3*i+2];
  mean/=v.length;for(let i=0;i<v.length;i++)v[i]/=mean;
  const read=(map,x,y,c=0,n=1)=>{ // between four pixels
    x=Math.max(0,Math.min(width-1.001,x));y=Math.max(0,Math.min(height-1.001,y));
    const X=x|0,Y=y|0,f=x-X,g=y-Y,p=(a,b)=>map[n*((Y+b)*width+X+a)+c];
    return (p(0,0)*(1-f)+p(1,0)*f)*(1-g)+(p(0,1)*(1-f)+p(1,1)*f)*g;
  };
  return {width,height,v,rgb,at:(x,y)=>read(v,x,y),colour:(x,y,c)=>read(rgb,x,y,c,3)};
};
function blur(src,w,h,r,round){ // three box passes, near enough to a Gaussian; round: the left edge meets the right one
  let a=src;
  for(let pass=0;pass<2;pass++)for(const across of [true,false]){
    const b=new Float32Array(w*h),n=across?w:h,m=across?h:w,step=across?1:w,line=across?w:1;
    for(let j=0;j<m;j++){
      const get=i=>a[j*line+(across&&round?(i+n)%n:Math.max(0,Math.min(n-1,i)))*step];
      let sum=0;for(let i=-r;i<=r;i++)sum+=get(i);
      for(let i=0;i<n;i++){b[j*line+i*step]=sum/(2*r+1);sum+=get(i+r+1)-get(i-r);}
    }
    a=b;
  }
  return a;
}
const mirror=t=>1-Math.abs(((t%2)+2)%2-1);
// pixel: { rgb in linear light, rough }, height in metres, size of a pixel in metres
function press(x0,y0,w,h,height,[dx,dy],pixel,{round=false,alpha=null,deep=[[2,.55,900],[8,.72,560],[26,.55,240]]}={}){
  const soft=blur(height,w,h,1,round),open=new Float32Array(w*h).fill(1);
  for(const [r,most,k] of deep){ // sky seen from the bottom of a crease, at three widths
    const around=blur(height,w,h,r,round);
    for(let i=0;i<w*h;i++)open[i]*=1-most*(1-Math.exp(-k*Math.max(0,around[i]-height[i])));
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,k=(y0+y)*W+x0+x,l=round?(x+w-1)%w:Math.max(0,x-1),r=round?(x+1)%w:Math.min(w-1,x+1);
    let sx=(soft[y*w+r]-soft[y*w+l])/(2*dx),sy=(soft[Math.max(0,y-1)*w+x]-soft[Math.min(h-1,y+1)*w+x])/(2*dy);
    const steep=Math.hypot(sx,sy),hold=steep>1.5?1.5/steep:1;sx*=hold;sy*=hold;
    const n=1/Math.hypot(sx,sy,1),p=pixel(x,y,i,open[i]);
    for(let c=0;c<3;c++)colour[4*k+c]=Math.round(255*clamp(srgb(p.rgb[c])));
    colour[4*k+3]=Math.round(255*(alpha?alpha[i]:open[i]));
    surface[3*k]=Math.round(127.5*(1-sx*n));surface[3*k+1]=Math.round(127.5*(1-sy*n));
    surface[3*k+2]=Math.round(255*clamp(p.rough));
  }
}
const muslin=await photo(6,4,628,350),rawSilk=await photo(646,4,628,350);
let row=0;
for(const turban of Object.values(turbans)){
  const w=2*N,h=384,cloth=turban.silk?rawSilk:muslin,height=new Float32Array(w*h),tone=new Float32Array(w*h),lie=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=seamAt(x/w),{h:pile,on,across}=wound(turban,a,(y+.5)/h),l=turban.windings[on];
    // each winding is another stretch of the same cloth; its picture runs to and fro, so the ends meet at the nape
    const share=Math.min(.62,l.w*2.6),start=(on*.381)%1*(1-share);
    const u=mirror(x/w*2+on*.47)*cloth.width,v=(start+share*(across*.5+.5))*cloth.height;
    const i=y*w+x;tone[i]=cloth.at(u,v);height[i]=pile*PILE;lie[i]=[l,across,on,a];
  }
  // light on a pleat says how it stands: broad brightness is its body, fine brightness the thread
  const body=blur(tone,w,h,3,true);
  for(let i=0;i<w*h;i++)height[i]+=.0011*Math.min(1.35,body[i])+.00022*(tone[i]-body[i]);
  press(2*N,row*h,w,h,height,[.42/w,.062/h],(x,y,i,open)=>{
    const [l,t,on,a]=lie[i],v=tone[i],gold=l.hem&&t>.52&&t<.8,dye=rgbOf(l.dye);
    const worn=.94+.12*((on*.618)%1),deep=clamp((1-v)*1.2),dust=.05*clamp(v-.9);
    const thread=gold&&(t<.56||t>.76||Math.sin(a*96)*Math.cos((t-.66)*40)>-.25);     // a woven border: two lines and a row of lozenges
    const rgb=thread?rgbOf(0xc08f3c).map(c=>c*(.35+.75*v)):dye.map((c,k)=>{
      const wet=c**(1+.28*deep);                                                    // dye gathers where the cloth is pinched
      return (wet*(1-dust)+[.62,.5,.36][k]*dust)*Math.max(.12,v)**1.25*worn;
    });
    const rough=turban.silk?.68-.2*clamp(v-.7):.92-.1*clamp(v-.8);
    return {rgb:rgb.map(c=>c*(.5+.5*open)),rough:thread?.46:rough};
  },{round:true});
  row++;
}
{ // felt: one quarter of the crown between two seams, to and fro; undyed, so the game can dye it; the thread is lifted to stay cream under the green
  const w=N,h=256,felt=await photo(6,366,628,348),height=new Float32Array(w*h),tone=new Float32Array(w*h),warm=[];
  const from=90,to=390;                                                            // from one row of stitches to the third
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=from+(to-from)*x/(w-1),v=y/h*felt.height,i=y*w+x;tone[i]=felt.at(u,v);
    const thread=Math.min(Math.abs(u-90),Math.abs(u-228),Math.abs(u-384));
    height[i]=.0022*(1-Math.exp(-((thread/26)**2)))+.0005*Math.min(1.6,tone[i])+(thread<6&&tone[i]>1.25?.0016:0);
    warm[i]=thread<8?clamp((felt.colour(u,v,0)/Math.max(.01,felt.colour(u,v,2))-1.18)*2.4):0;
  }
  press(2*N,768,w,h,height,[.09/w,.05/h],(x,y,i)=>{
    const v=tone[i],s=warm[i];return {rgb:[1,.88,.62].map((c,k)=>clamp(.3*Math.min(2.2,v)**1.15)*(1-s)+s*Math.min(1,[9,3.4,3.6][k]*c*.32*Math.min(1.2,v*.5))),rough:.95};
  });
}
{ // the loose end, with its fringe cut out of the black
  const w=N,h=256,end=await photo(646,366,628,346),height=new Float32Array(w*h),tone=new Float32Array(w*h),alpha=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/(w-1)*(end.width-1),v=y/(h-1)*(end.height-1),i=y*w+x;tone[i]=end.at(u,v);
    alpha[i]=v<238?1:step(.05,.16,tone[i]);height[i]=.0016*Math.min(1.4,tone[i]);
  }
  press(3*N,768,w,h,height,[.03/w,.06/h],(x,y,i)=>({rgb:[1,.95,.84].map(c=>c*(alpha[i]<.5?.5:.62*Math.max(.1,tone[i]))),rough:.9}),{alpha});
}
const size=channels=>({raw:{width:W,height:H,channels}});
await sharp(colour,size(4)).webp({quality:88,alphaQuality:92,effort:6,exact:true,smartSubsample:true}).toFile(at('assets/materials/insignia.webp'));
await sharp(surface,size(3)).webp({quality:88,effort:6,smartSubsample:true}).toFile(at('assets/materials/insignia-surface.webp'));
