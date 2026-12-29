// Cuts the woodcutter's 32 paintings out of their two sheets (4 x 4 each, parted by magenta lines) and lays them together.
//   node tools/woodcutter/pictures.mjs folder-with-icons-a-and-icons-b
// A single picture named after its icon, such as back.jpg, takes the place of the one on the sheet.
// Writes assets/ui/woodcraft.webp; src/wood-icons.js has the order.
import fs from 'node:fs';import path from 'node:path';import sharp from 'sharp';
import { ICONS } from '../../src/wood-icons.js';
const from=process.argv[2],root=new URL('../../',import.meta.url).pathname,CELL=256,put=[];
for(const [s,name] of ['icons-a','icons-b'].entries()){
  const file=path.join(from,fs.readdirSync(from).find(f=>f.startsWith(name+'.'))),{data:d,info:{width:w,height:h}}=await sharp(file,{limitInputPixels:false}).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const row=new Float32Array(h),col=new Float32Array(w);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*3;if(d[i]>170&&d[i+2]>170&&d[i+1]<95){row[y]+=1/w;col[x]+=1/h;}}
  const spans=(line,n)=>{const out=[];let a=-1;for(let i=0;i<=n;i++){const gap=i===n||line[i]>.6;if(!gap&&a<0)a=i;if(gap&&a>=0){if(i-a>n*.12)out.push([a,i-a]);a=-1;}}return out;},X=spans(col,w),Y=spans(row,h);
  if(X.length!==4||Y.length!==4)throw Error(`${name}: found ${X.length} x ${Y.length} paintings`);
  for(let i=0;i<16;i++){
    const [x,l]=X[i%4],[y,t]=Y[i>>2],side=Math.min(l,t),in_=Math.ceil(side*.032),k=s*16+i; // a little less than all: the magenta glows into the pictures
    const own=fs.readdirSync(from).find(f=>f.replace(/\.\w+$/,'')===ICONS[k]);
    if(own){put.push({input:await sharp(path.join(from,own)).resize(CELL,CELL,{fit:'cover'}).removeAlpha().png().toBuffer(),left:k%8*CELL,top:(k>>3)*CELL});continue;}
    put.push({input:await sharp(file,{limitInputPixels:false}).extract({left:x+Math.floor((l-side)/2)+in_,top:y+Math.floor((t-side)/2)+in_,width:side-2*in_,height:side-2*in_}).resize(CELL,CELL,{kernel:'lanczos3'}).sharpen({sigma:.5}).removeAlpha().png().toBuffer(),left:k%8*CELL,top:(k>>3)*CELL});
  }
}
await sharp({create:{width:CELL*8,height:CELL*4,channels:3,background:'#000'}}).composite(put).webp({quality:86,effort:6}).toFile(root+'assets/ui/woodcraft.webp');
console.log((fs.statSync(root+'assets/ui/woodcraft.webp').size/1024).toFixed(0),'KB');
