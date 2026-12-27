// Packs the scans of Ultra's ground and walls: node tools/ultra/pack-materials.mjs <dir> [layer ...]  (needs npm i --no-save ktx2-encoder)
// <dir>/<scan>/diff.jpg, nor.jpg, arm.jpg, 2K from Poly Haven (assets/ultra/materials/SOURCES.md) -> <layer>.ktx2, 1024, UASTC with mipmaps:
// relief x and y, tone, roughness. Each channel is a departure from its own mean and rests at 128, so the smaller mips fade to "no change".
import { encodeToKTX2 } from 'ktx2-encoder';
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
// keep: how much of the patches wider than an eighth of the picture stays. They are what gives a repeat away.
export const SCANS={sand:['gravelly_sand',.25],earth:['dirt_floor',.45],scree:['dry_ground_rocks',.3],cracked:['mud_cracked_dry_riverbed_002',.3],
  stone:['rock_boulder_dry',.8],plaster:['clay_plaster',.8],wood:['wood_table_worn',.35]};
const N=1024,out=new URL('../../assets/ultra/materials/',import.meta.url).pathname;
const read=(f,channels=3)=>sharp(f).resize(N,N,{kernel:'lanczos3'}).removeAlpha().raw().toBuffer().then(d=>(c)=>Float32Array.from({length:N*N},(_,i)=>d[i*channels+c]/255));
function blur(h,r){                                            // box, wrapped, both ways
  for(const [a,b] of [[1,N],[N,1]]){
    const t=new Float32Array(N*N);
    for(let j=0;j<N;j++){let s=0;for(let k=-r;k<=r;k++)s+=h[j*b+((k+N)%N)*a];for(let i=0;i<N;i++){t[j*b+i*a]=s/(2*r+1);s+=h[j*b+((i+r+1)%N)*a]-h[j*b+((i-r+N)%N)*a];}}
    h=t;
  }
  return h;
}
function level(h,keep){
  const wide=blur(blur(h,N/16),N/16),mean=h.reduce((a,b)=>a+b)/h.length;
  const v=h.map((x,i)=>x-wide[i]+(wide[i]-mean)*keep),spread=Math.sqrt(v.reduce((a,b)=>a+b*b,0)/v.length);
  return v.map(x=>x/spread);                                   // one standard deviation is 1
}
const byte=v=>Math.max(0,Math.min(255,Math.round(v)));
let total=0;
for(const [name,[scan,keep]] of Object.entries(SCANS)){
  if(process.argv.length>3&&!process.argv.slice(3).includes(name))continue;
  const dir=process.argv[2]+'/'+scan+'/',[diff,nor,arm]=await Promise.all(['diff.jpg','nor.jpg','arm.jpg'].map(f=>read(dir+f)));
  const [r,g,b]=[0,1,2].map(diff),ao=arm(0),light=r.map((x,i)=>Math.log(Math.max(.02,.3*x+.59*g[i]+.11*b[i]))+.7*Math.log(Math.max(.2,ao[i])));
  const tone=level(light,keep),rough=level(arm(1),keep),bend=[nor(0),nor(1)].map(h=>{const m=h.reduce((a,b)=>a+b)/h.length;return h.map(x=>(x-m)*2);});
  const steep=Math.sqrt(bend[0].reduce((a,x,i)=>a+x*x+bend[1][i]**2,0)/(2*N*N)),data=new Uint8Array(N*N*4);
  for(let i=0;i<N*N;i++)data.set([byte(128+bend[0][i]/steep*32),byte(128+bend[1][i]/steep*32),byte(128+tone[i]*36),byte(128+rough[i]*36)],i*4);
  const k=await encodeToKTX2(data,{generateMipmap:true,isYFlip:false,isPerceptual:false,isSetKTX2SRGBTransferFunc:false,imageDecoder:()=>({width:N,height:N,data}),
    isUASTC:true,uastcLDRQualityLevel:1,enableRDO:true,rdoQualityLevel:1.2,needSupercompression:true});
  writeFileSync(out+name+'.ktx2',k);total+=k.length;console.log(name,scan,(k.length/1e6).toFixed(2)+' MB','relief',steep.toFixed(3));
}
console.log('total',(total/1e6).toFixed(1)+' MB');
