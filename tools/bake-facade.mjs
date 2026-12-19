// Original 4K exterior trim sheet and a linear 2K material atlas. Two
// samples per axis retain the shape of the fine mortar joints at distance.
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { design } from './glazed-tiles.mjs';
import { cuts,WIDTH as N } from './observatory-trims.mjs';

const rgb=Buffer.alloc(N*N*3),surface=new Float32Array(N*N);
const byte=x=>Math.min(255,Math.max(0,Math.round(x)));
const sat=x=>Math.min(1,Math.max(0,x));
const cubic=x=>x*x*(3-2*x);
const mod=(a,b)=>a-b*Math.floor(a/b);
function hash(i,j){
  let h=(Math.imul(i,0x68e31da4)^Math.imul(j,0xb5297a4d))|0;
  h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
}
function noise(x,y,s){
  x/=s;y/=s;
  const i=Math.floor(x),j=Math.floor(y),u=cubic(x-i),v=cubic(y-j);
  const a=hash(i,j)*(1-u)+hash(i+1,j)*u;
  const b=hash(i,j+1)*(1-u)+hash(i+1,j+1)*u;
  return a+(b-a)*v-.5;
}
const clay=[0xc9946c,0xcc976b,0xd3986c,0xdfa572,0xcc8957,0xcb8853,0xda9f71,0xd09963];
const masonry=[0xe9bc89,0xe3b685,0xd8ae7c,0xdfad78,0xe2b283,0xe4b581,0xd9a36f,0xe7bd92];
const flat={limestone:0xf0cd98,slate:0x49332b,brass:0xe9aa4d,cedar:0x9b5226,turquoise:0x28a8ad,lapis:0x133568};
for(const [key,[x0,y0,w,h]] of Object.entries(cuts)){
  const drawing=await design(key,w,h);
  const ashlar=key==='blocks',brick=key==='brick',wood=['cedar','gate','screen','shutter'].includes(key);
  const base=flat[key];
  const W=ashlar?256:128,H=ashlar?128:64;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const X=x0+x,Y=y0+y;
    const broad=noise(X,Y,117),medium=noise(X,Y,29),fleck=noise(X,Y,5),grain=hash(X,Y)-.5;
    const pattern=.44*broad+.32*medium+.117*fleck+.124*grain;
    const scratch=noise(X+14*medium,Y,1.8);
    const pore=sat((-fleck-.28)*3+(-scratch-.14)*1.6);
    let rough=.78,metal=0,height=.526,ao=1,fade=1,wear=1;
    let r=0,g=0,b=0;
    if(ashlar||brick){
      const offset=2*fleck+medium*2+.57*grain;
      const row=Math.floor(y/H),along=x+(row%2)*W*.5;
      const i=Math.floor(along/W),t=hash(i+255,row+103);
      const u=mod(along,W),v=mod(y,H);
      const distance=Math.min(u,W-u,v,H-v)+offset;
      const lip=cubic(sat((distance-1.6)/(ashlar?6:4.7)));
      const col=(ashlar?masonry:clay)[Math.floor(t*8)];
      r=col>>16;g=col>>8&255;b=col&255;
      const edge=.55+.45*lip+.03*Math.sin(lip*Math.PI);
      fade=(.948+t*.087)*edge;
      height=.206+lip*(.356+.088*(t-.5));
      rough=.94-.161*lip;ao=.67+.33*lip;
    }else if(drawing){
      const ix=(x+y*w)*3;
      r=drawing[ix];g=drawing[ix+1];b=drawing[ix+2];
      if(!wood&&key!=='wedge'&&key!=='graduations'){
        wear=.62;
        const bright=sat((g+b-78)/50);
        const glaze=sat((b-r+26)/54);
        const gilt=sat((r-g-32)/30)*sat((g-b-22)/32)*sat((r-161)/49);
        metal=.68*gilt;
        rough=.49-.19*glaze-.162*gilt;
        height=.31+.23*bright+.034*glaze+.1*gilt;
        ao=.66+.34*bright;
        const hairline=Math.abs(noise(X+27*broad,Y,35)+fleck*.12);
        if(hairline<.007&&medium<-.166){fade*=.74;height-=.082;rough+=.128;}
      }else if(key==='wedge'){
        height=.23+.36*sat((g-45)/74);
        ao=.68+.32*sat((g-55)/53);
      }else if(key==='graduations'){
        height=.36+.23*sat((r-54)/120);
        rough=.49;
      }
    }else{
      r=base>>16;g=base>>8&255;b=base&255;
      if(key==='brass'){rough=.32;metal=.79;wear=.54;}
      if(key==='lapis'||key==='turquoise'){
        const d=Math.min(mod(x,128),128-mod(x,128),mod(y,128),128-mod(y,128));
        const lip=cubic(sat((d+fleck*1.35-1)/3));
        height=.28+.281*lip;
        rough=.47-.179*lip;
        wear=.65;fade=.6+.4*lip;
      }
    }
    if(wood){
      const U=x+8*noise(X,Y*.27,66)+1.4*medium;
      const band=noise(U,Y*.08,3.8)+noise(U,Y*.036,1.43)*.45;
      const stripes=Math.cos(U*.51+Math.sin(U*.38)+1.8*medium);
      const thin=band*32+stripes*5.2;
      const bright=sat((r-49)/36);
      const brass=sat((r-180)/47)*sat((g-b-36)/34);
      height=.305+.244*bright+.126*brass+thin*.003;
      wear=.58;metal=.68*brass;rough=.694-.213*brass;
      fade*=1+.0041*thin;ao=.7+bright*.30;
    }
    const relief=.039*medium+.053*fleck+.059*scratch+.045*grain-.097*pore;
    const detail=(pattern*54+scratch*9+grain*11-42*pore)*wear;
    const stain=sat(-.38-medium*.41-broad)*.47;
    const out=(X+Y*N)*3;
    rgb[out]=byte(r*fade+detail);
    rgb[out+1]=byte(g*fade+detail*.97-stain*28);
    rgb[out+2]=byte(b*fade+detail*.88-stain*64);
    const off=((X>>1)+(Y>>1)*(N>>1))*4;
    surface[off]+=sat(height+relief*wear);
    surface[off+1]+=sat(rough+pattern*.164+pore*.093);
    surface[off+2]+=metal;
    surface[off+3]+=sat(ao-pore*.139);
  }
  console.log(key);
}
const base=sharp(rgb,{raw:{width:N,height:N,channels:3}});
async function save(key,image,options){
  const b=await image.webp(options).toBuffer();
  await writeFile(new URL('../assets/materials/arcade'+key+'.webp',import.meta.url),b);
  console.log(key,b.length);
}
await save('-small',base.clone().resize(1024),{quality:96,smartSubsample:true});
await save('',base.clone(),{quality:94,smartSubsample:true});
const packed=Buffer.from(surface.map(x=>byte(x*255/4)));
await save('-surface',sharp(packed,{raw:{width:N/2,height:N/2,channels:4}}),{lossless:true});
// Average the four channels independently. Image resamplers normally
// premultiply by opacity, but alpha here is ambient occlusion.
const size=N/8,small=Buffer.alloc(size*size*4);
for(let y=0;y<size;y++)for(let x=0;x<size;x++)for(let c=0;c<4;c++){
  let sum=0;
  for(let dy=0;dy<4;dy++)for(let dx=0;dx<4;dx++){
    sum+=packed[((y*4+dy)*size*4+x*4+dx)*4+c];
  }
  small[(x+y*size)*4+c]=Math.round(sum/16);
}
await save('-surface-small',sharp(small,{raw:{width:size,height:size,channels:4}}),{lossless:true});
