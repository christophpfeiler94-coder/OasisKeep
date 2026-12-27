// The leaf charts of Ultra Fidelity, drawn from numbers when the mode is first chosen: half a date frond (the other half is its
// mirror), a sprig of desert scrub and a feathered acacia twig. R tone of the leaflet, G 1 leaf .. 0 wood, B depth, A cover.
export const SHEET_W=512,SHEET_H=1024;
// left, bottom, right, top as shares of the sheet
export const FROND=[0,0,.5,1],SPRIG=[.5,0,1,.5],FEATHER=[.5,.5,1,1];
export const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const {sin,cos,min,max,PI,hypot,round}=Math;

export function leafSheet(){
  const data=new Uint8Array(SHEET_W*SHEET_H*4);
  for(let i=0;i<data.length;i+=4){data[i]=150;data[i+1]=235;data[i+2]=150;}
  // One lance-shaped blade, or a piece of stem, over what is there already.
  function blade([l,b,r,t],x0,y0,x1,y1,wide,tone,leaf,depth,stem=false){
    const W=(r-l)*SHEET_W,H=(t-b)*SHEET_H,ox=l*SHEET_W,oy=b*SHEET_H;
    x0*=W;x1*=W;y0*=H;y1*=H;wide*=W;
    const dx=x1-x0,dy=y1-y0,len=hypot(dx,dy)||1,ux=dx/len,uy=dy/len;
    for(let y=max(0,Math.floor(min(y0,y1)-wide-1));y<min(H,max(y0,y1)+wide+1);y++)for(let x=max(0,Math.floor(min(x0,x1)-wide-1));x<min(W,max(x0,x1)+wide+1);x++){
      const px=x+.5-x0,py=y+.5-y0,k=(px*ux+py*uy)/len;if(k<-.01||k>1.01)continue;
      const off=px*uy-py*ux,half=stem?wide*(1-.6*k):wide*min(1,.25+k*4)*(1-max(0,k-.3)/.7)**.7,a=min(1,max(0,half-Math.abs(off)+.5));if(a<=0)continue;
      const o=((y+oy)*SHEET_W+x+ox)*4,rib=stem?1:.86+.26*min(1,Math.abs(off)/max(.6,half)),lit=tone*rib*(.8+.28*k);
      if(a>.35||!data[o+3]){data[o]=min(255,lit*255);data[o+1]=leaf*255;data[o+2]=min(255,depth*(.6+.4*k)*255);}
      data[o+3]=max(data[o+3],a*255);
    }
  }
  const r=rng(77),pairs=58;
  for(const pass of [0,1])for(let i=0;i<pairs;i++){
    if(i%2!==pass)continue;
    const t=.1+.86*(i+r()*.7)/pairs,reach=.93*(.3+.7*sin(PI*min(1,t*.86+.13))**.7)*(.86+r()*.2)*(r()<.05?.55:1),slope=1.12-.74*t+(r()-.5)*.16;
    // u runs over .24 tiles and v over a whole frond, about four times as far
    blade(FROND,.01,t,reach*sin(slope),min(.998,t+reach*cos(slope)*.25),.017*(1-.3*t),.6+r()*.34,1,pass*.35+.62);
  }
  blade(FROND,0,0,0,.99,.05,.8,.3,.7,true);
  // Scrub: narrow leaves in tufts along thin twigs.
  const twig=(chart,x0,y0,a,len,depth,leaves,small)=>{
    const x1=x0+sin(a)*len,y1=y0+cos(a)*len;blade(chart,x0,y0,x1,y1,.005*(depth+1),.55,0,.5,true);
    for(let i=0;i<leaves;i++){
      const k=.16+.84*(i+r()*.6)/leaves,s=i%2?1:-1,q=a+s*(.5+r()*.6),l=small*(.7+r()*.6);
      blade(chart,x0+(x1-x0)*k,y0+(y1-y0)*k,x0+(x1-x0)*k+sin(q)*l,y0+(y1-y0)*k+cos(q)*l,.017*(.8+r()*.5),.56+r()*.4,1,.45+.55*k);
    }
    if(depth>0)for(let i=0;i<(depth>1?6:3);i++){const k=.22+.7*(i+r()*.5)/(depth>1?6:3);
      twig(chart,x0+(x1-x0)*k,y0+(y1-y0)*k,a+(i%2?1:-1)*(.45+r()*.35),len*(.56-.2*k),depth-1,leaves*.75|0,small*.9);}
  };
  twig(SPRIG,.5,.01,.04,.82,2,15,.085);
  // Acacia: a flat spray of twigs, each with short double rows of tiny leaflets.
  const pinna=(x0,y0,a,len)=>{
    const tone=.56+r()*.4;
    for(let i=0;i<8;i++)for(const s of [-1,1]){const k=.12+.88*i/8,l=.027*(1-.4*k),q=a+s*1.05;
      blade(FEATHER,x0+sin(a)*len*k,y0+cos(a)*len*k,x0+sin(a)*len*k+sin(q)*l,y0+cos(a)*len*k+cos(q)*l,.0078,tone*(.85+r()*.3),1,.5+.5*k);}
  };
  const limb=(x0,y0,a,len,deep)=>{const n=len*21|0;blade(FEATHER,x0,y0,x0+sin(a)*len,y0+cos(a)*len,.004*(1+deep),.5,0,.5,true);
    for(let i=0;i<n;i++){const k=.16+.84*(i+r()*.6)/n;pinna(x0+sin(a)*len*k,y0+cos(a)*len*k,a+(i%2?1:-1)*(.55+r()*.7),.085*(.75+r()*.5));}
    if(deep)for(let i=0;i<6;i++){const k=.14+.8*i/6;limb(x0+sin(a)*len*k,y0+cos(a)*len*k,a+(i%2?1:-1)*(.62+r()*.4),len*(.62-.36*k),deep-1);}};
  limb(.5,.01,.02,.86,1);limb(.5,.1,-.62,.62,1);limb(.5,.1,.64,.6,1);
  return data;
}

// Smaller and smaller copies in which thin leaves keep their cover instead of melting away.
export function leafLevels(base,w=SHEET_W,h=SHEET_H,cut=.3){
  const levels=[{data:base,width:w,height:h}],share=(d,k=1)=>{let n=0;for(let i=3;i<d.length;i+=4)if(d[i]*k>=cut*255)n++;return n/(d.length/4);},goal=share(base);
  let raw=base;
  while(w>1||h>1){
    const W=max(1,w>>1),H=max(1,h>>1),out=new Uint8Array(W*H*4);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      let a=0;const c=[0,0,0],o=(y*W+x)*4;
      for(let j=0;j<2;j++)for(let i=0;i<2;i++){const q=(min(h-1,y*2+j)*w+min(w-1,x*2+i))*4,k=raw[q+3]+.5;a+=raw[q+3];for(let n=0;n<3;n++)c[n]+=raw[q+n]*k;}
      for(let n=0;n<3;n++)out[o+n]=round(c[n]/(a+2));out[o+3]=round(a/4);
    }
    raw=out;w=W;h=H;
    const kept=out.slice();
    if(W>4){let lo=.5,hi=4;for(let i=0;i<9;i++){const m=(lo+hi)/2;if(share(out,m)<goal)lo=m;else hi=m;}
      for(let i=3;i<kept.length;i+=4)kept[i]=min(255,out[i]*min(1.5,1+(hi-1)*.5));}
    levels.push({data:kept,width:W,height:H});
  }
  return levels;
}
