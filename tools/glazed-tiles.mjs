// Glazed tile, cedar screen and metalwork drawings. All work is generated
// directly for this building. No font files, external images or network.
import sharp from 'sharp';

const night='#112d54',cobalt='#145287',ink='#101e30',teal='#1c8889',azure='#3ac1bd',pale='#fff0c6',
  gold='#efb856',copper='#c07c36',wood='#87411e',shadow='#301a1a';
const tau=2*Math.PI;
const two=v=>+v.toFixed(2);
export async function design(key,width,height){
  let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" stroke-linejoin="round">`;
  const rect=(x,y,w,h,c,s='none',t=1)=>svg+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="${s}" stroke-width="${t}"/>`;
  const circle=(x,y,r,c,s='none',t=1)=>svg+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${s}" stroke-width="${t}"/>`;
  const path=(d,c,s='none',t=1)=>svg+=`<path d="${d}" fill="${c}" stroke="${s}" stroke-width="${t}"/>`;
  const line=(x,y,x2,y2,c,t)=>path('M'+x+' '+y+' L'+x2+' '+y2,'none',c,t);
  const local=(x,y,rotation,scale,fn)=>{
    svg+=`<g transform="translate(${x} ${y}) rotate(${rotation}) scale(${scale})">`;
    fn();svg+='</g>';
  };
  function star(x,y,n,r,k,c,s,t,angle=0){
    let d='';
    for(let i=0;i<2*n;i++){
      const a=i*tau/(2*n)+angle,b=i%2?r*k:r;
      d+=(i?'L':'M')+two(x+b*Math.cos(a))+' '+two(y+b*Math.sin(a));
    }
    path(d+'Z',c,s,t);
  }
  // An eight-pointed seal with split palmettes flowing out into the field.
  function rose(x,y,r,colour=teal,light=azure){
    local(x,y,0,r/100,()=>{
      star(0,0,8,103,.761,ink,ink,4);
      star(0,0,8,100,.761,colour,pale,4.7);
      star(0,0,8,90,.761,night,ink,2.7);
      for(let i=0;i<8;i++)local(0,0,45*i,1,()=>{
        path('M0 -34Q-26 -45 -12 -62Q-4 -70 0 -81Q4 -70 12 -62Q26 -45 0 -34Z',light,ink,1.9);
        path('M0 -39Q-14 -53 0 -64Q14 -53 0 -39Z',pale,colour,2);
        circle(0,-51,3.8,colour);
        circle(22,-53,4.5,gold,ink,1.6);
      });
      star(0,0,8,44,.68,colour,pale,3);
      star(0,0,8,33,.56,pale,ink,2);
      circle(0,0,14,cobalt,ink,2.4);star(0,0,8,11,.57,gold);
    });
  }
  function leaf(x,y,angle,r,paint=azure){
    local(x,y,angle,r/100,()=>{
      path('M0 0 Q-44 -52 -13 -78L0 -100 L13 -78 Q44 -52 0 0Z',paint,ink,3.8);
      path('M0 -12Q-10 -52 0 -81Q10 -52 0 -12Z',pale);
    });
  }
  function frame(x,y,w,h,broad=0){
    for(const [a,s,t] of [[4,ink,9],[12,gold,6],[20,night,10],[28,pale,5],[34,ink,3]]){
      const offset=a*(broad||1);
      rect(x+offset,y+offset,w-2*offset,h-2*offset,'none',s,t*(broad||1));
    }
  }
  function field(step){
    rect(0,0,width,height,night);
    for(let row=0;row<=height/step;row++)for(let col=0;col<=width/step;col++){
      const x=step*col,y=step*row;
      for(const [w,c] of [[step*.124,ink],[step*.096,pale],[step*.05,teal]]){
        path(`M${x} ${y-step*.5}l${step*.5} ${step*.5}l-${step*.5} ${step*.5}l-${step*.5} -${step*.5}Z`,'none',c,w);
      }
    }
    for(let row=0;row<=height/step;row++)for(let col=0;col<=width/step;col++){
      const x=step*col,y=step*row,r=step/2;
      rose(x,y,r*.76,cobalt,teal);
      rose(x+r,y+r,r*.61,teal,azure);
      for(const [u,v] of [[x+r,y],[x,y+r]]){
        star(u,v,8,r*.32,.46,ink,pale,3.8);
        star(u,v,8,r*.24,.44,azure);
        circle(u,v,r*.064,gold);
      }
    }
  }
  function lattice(x,y,w,h,d){
    rect(x,y,w,h,'#1c1520');
    // Crossed square grids, with interlocking eight-point openings.
    for(const [t,col] of [[12,'#552a16'],[8,'#c18241'],[3.5,'#e2af62']]){
      for(let j=0;j<h;j+=d)for(let i=0;i<w;i+=d){
        const u=x+i+d*.5,v=y+j+d*.5;
        rect(u-d*.358,v-d*.358,d*.716,d*.716,'none',col,t);
        path(`M${u} ${v-d*.5}l${d*.5} ${d*.5}l-${d*.5} ${d*.5}l-${d*.5} -${d*.5}Z`,'none',col,t);
        star(u,v,8,d*.303,.69,'none',col,t*.73);
      }
    }
  }
  function gate(){
    rect(0,0,1536,2048,shadow);
    for(const x of [0,768]){
      rect(x+15,0,738,2048,wood,shadow,14);
      for(let u=0;u<7;u++)line(x+88+u*100,5,x+88+u*100,2048,'#4e2514',5);
      for(const [y,h] of [[26,548],[607,830],[1470,549]]){
        for(const [d,c,t] of [[59,shadow,33],[62,'#be6c2a',14],[78,gold,5],[92,shadow,23],[102,'#aa5823',9]]){
          const inset=d-39;
          rect(x+d,y+inset,768-2*d,h-2*inset,'none',c,t);
        }
        const cy=y+h/2;
        const r=h>800?283:185;
        for(let i=0;i<8;i++)local(x+384,cy,45*i,r/250,()=>{
          path('M0 0L-75 -181L0 -248 L75 -181Z','#682d15',shadow,11);
          path('M0 -47L-56 -175L0 -226L56 -175Z','#91421a','#cf8c3f',7);
          path('M0 -95L-24 -170L0 -206L24 -170Z','#421d12',gold,4);
          circle(0,-164,8,gold,shadow,3);
        });
        star(x+384,cy,8,r*.556,.77,'#401f18',gold,7);
        star(x+384,cy,8,r*.46,.75,copper,shadow,7);
        star(x+384,cy,8,r*.37,.59,'#793214',gold,7);
        circle(x+384,cy,r*.13,gold,shadow,8);
        for(const u of [x+147,x+621])for(const v of [y+105,y+h-105])star(u,v,8,42,.61,copper,shadow,5);
      }
      for(const u of [x+31,x+737]){
        rect(u-9,0,18,2048,'#442526');
        for(let y=44;y<2048;y+=76)circle(u,y,8,gold,shadow,3);
      }
      const dir=x?-1:1;
      for(const y of [327,1450,1890])local(x+(x?725:43),y,0,dir,()=>{
        path('M0 -24H172L220 -43L288 0L220 43L172 24H0Z','#3f3028','#271821',5);
        for(const px of [25,118,210])circle(px,0,11,gold,shadow,3);
      });
    }
  }

  switch(key){
    case 'field':field(256);break;
    case 'gate':gate();break;
    case 'screen':
    case 'shutter':{
      const cool=key==='shutter';
      rect(0,0,width,height,shadow);
      lattice(48,24,672,960,cool?112:96);
      for(const [w,c] of [[86,shadow],[74,cool?teal:wood],[37,shadow],[21,copper],[7,gold]]){
        rect(0,0,width,height,'none',c,w);
      }
      for(const h of [62,894,965]){
        rect(0,h-19,width,38,shadow);
        rect(0,h-14,width,28,cool?teal:wood);
        line(0,h+6,width,h+6,gold,3.8);
        for(let x=45;x<768;x+=84)circle(x,h-2,7,copper,shadow,2);
      }
      if(cool)for(let y=116;y<900;y+=224)for(let x=104;x<700;x+=224)rose(x,y,38);
      break;
    }
    case 'vine':{
      rect(0,0,width,height,night);
      for(let j=0;j<=4;j++)for(let i=0;i<=4;i++)local(i*256,j*256,0,1,()=>{
        for(let k=0;k<4;k++)local(0,0,k*90,1,()=>{
          path('M0 0Q-159 -50 0 -256','none',ink,18);
          path('M0 0Q-159 -50 0 -256','none',pale,8);
          leaf(-67,-102,-35,115);
          leaf(-60,-102,22,93,teal);
        });
        rose(0,0,78);
        star(128,128,8,42,.53,azure,pale,5);
      });
      break;
    }
    case 'sun':{
      rect(0,0,width,height,night);
      for(let k=0;k<16;k++)local(512,512,k*22.5,1,()=>{
        path('M0 -122 Q-119 -342 0 -492 Q119 -342 0 -122Z',k%2?cobalt:teal,ink,14);
        path('M0 -161 Q-91 -342 0 -465 Q91 -342 0 -161Z',night,pale,6);
        leaf(0,-234,0,151,k%2?teal:azure);
        star(0,-404,8,27,.56,gold);
        leaf(0,-473,0,144,teal);
      });
      rose(512,512,238);
      break;
    }
    case 'flowers':
    case 'frieze':{
      const paleBlue=key==='flowers';
      rect(0,0,width,height,paleBlue?teal:night);
      for(let j=0;j<3;j++){
        const x=256+j*512;
        local(x,256,0,1,()=>{
          for(let k=0;k<4;k++)local(0,0,k*90,1,()=>{
            path('M0 -154L82 -236L236 -82L154 0','none',ink,36);
            path('M0 -154L82 -236L236 -82L154 0','none',pale,22);
            path('M0 -154L82 -236L236 -82L154 0','none',paleBlue?teal:gold,8);
            leaf(+105,-98,45,91,paleBlue?night:azure);
            star(189,-189,8,41,.63,night,pale,6);
            circle(189,-189,11,gold);
          });
          rose(0,0,199,paleBlue?cobalt:teal,paleBlue?azure:pale);
        });
      }
      for(let j=0;j<=3;j++)rose(j*512,256,88,paleBlue?teal:night);
      for(const y of [16,496]){
        line(0,y,width,y,ink,25);
        line(0,y,width,y,gold,9);
      }
      break;
    }
    case 'braid':
    case 'chain':{
      rect(0,0,width,height,key==='braid'?teal:night);
      for(let j=0;j<=8;j++){
        const x=256*j;
        for(const y of [24,232])for(const [w,c] of [[32,ink],[23,pale],[10,cobalt]]){
          path(`M${x-128} 128L${x} ${y}L${x+128} 128`,'none',c,w);
        }
        if(key==='chain')rose(x,128,73);
        else{
          star(x,128,8,77,.61,night,ink,7);
          star(x,128,8,61,.64,teal,pale,8);
          circle(x,128,24,gold,ink,6);
        }
      }
      for(const y of [11,245])line(0,y,width,y,gold,14);
      break;
    }
    case 'graduations':{
      rect(0,0,width,height,'#ecd2a2');
      for(const y of [17,239])line(0,y,width,y,'#683c20',14);
      for(let k=0;k<90;k++){
        const x=(k+.5)*2048/90;
        const h=k%10===0?152:k%5===0?113:68;
        line(x,17,x,h,ink,k%5?3:6);
        if(k%10===0)star(x,192,8,28,.58,teal,ink,3);
      }
      break;
    }
    case 'wedge':{
      rect(0,0,width,height,ink);
      for(let i=0;i<16;i++){
        const x=i*128;
        rect(x+3,4,122,248,i%2?'#e4bc81':'#f8dca8');
        line(x+10,18,x+10,238,'#b08654',4);
        for(const y of [31,224])line(x+4,y,x+124,y,copper,5);
        if(i%2)star(x+64,128,8,43,.56,'#b17134','#dbb475',6);
      }
      break;
    }
    default:return null;
  }
  return sharp(Buffer.from(svg+'</svg>')).removeAlpha().raw().toBuffer();
}
