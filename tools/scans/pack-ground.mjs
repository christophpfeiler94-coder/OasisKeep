// The ground's eight layers from photographed surfaces: node tools/scans/pack-ground.mjs [cache] [layer ...]
// Which scan goes where, and the colour it is brought to: ground.json. Files are fetched once into the cache and checked against
// ground-sources.json. For each layer it writes assets/materials/<layer>.webp (colour), -small.webp, -surface.webp (slope x and y,
// roughness, occlusion as measured) and <layer>.json. The scans already repeat without a seam.
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const here=new URL('.',import.meta.url).pathname,out=join(here,'../../assets/materials');
const [cache='artifacts/ground',...only]=process.argv.slice(2),plan=JSON.parse(readFileSync(here+'ground.json'));
const book=here+'ground-sources.json',known=existsSync(book)?JSON.parse(readFileSync(book)):{};
const SIDE=512,clamp=v=>Math.max(0,Math.min(255,Math.round(v)));

async function get(name,url){
  const file=join(cache,name);mkdirSync(join(file,'..'),{recursive:true});
  if(!existsSync(file)){
    const r=await fetch(url,{headers:{'User-Agent':'oasis-build'}});if(!r.ok)throw Error(r.status+' '+url);
    writeFileSync(file,Buffer.from(await r.arrayBuffer()));
  }
  const sha256=createHash('sha256').update(readFileSync(file)).digest('hex');
  if(known[name]&&known[name].sha256!==sha256)throw Error(name+' is not the file the ground was made from');
  known[name]={url,sha256};return file;
}
async function maps(scan){
  const [from,id]=scan.split(':');
  if(from==='polyhaven'){
    const at=(map,k)=>get(`${id}/${map}-${k}.jpg`,`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/${k}/${id}/${id}_${map}_${k}.jpg`);
    const [colour,normal,arm]=await Promise.all([at('diff','2k'),at('nor_gl','1k'),at('arm','1k')]);
    return {colour,normal,rough:[arm,1],shut:[arm,0],credit:'https://polyhaven.com/a/'+id};
  }
  const zip=await get(id+'/2k.zip',`https://ambientcg.com/get?file=${id}_2K-JPG.zip`),dir=join(cache,id,'maps');
  mkdirSync(dir,{recursive:true});execFileSync('unzip',['-oqj',zip,'*.jpg','-d',dir]);
  const pick=key=>{const f=readdirSync(dir).find(n=>n.endsWith(key+'.jpg'));return f&&join(dir,f);};
  return {colour:pick('_Color'),normal:pick('_NormalGL'),rough:[pick('_Roughness'),0],shut:[pick('_AmbientOcclusion'),0],credit:'https://ambientcg.com/view?id='+id};
}
// Made smaller with its neighbours round it, or the rim would be averaged on one side only and the repeat show a line.
async function shrink(rgb,from,to){
  if(from===to)return rgb;
  const rim=from/to*8,wide=from+2*rim,out=to+16;
  const round=await sharp(rgb,{raw:{width:from,height:from,channels:3}}).extend({top:rim,bottom:rim,left:rim,right:rim,extendWith:'repeat'}).raw().toBuffer();
  const small=await sharp(round,{raw:{width:wide,height:wide,channels:3}}).resize(out,out).raw().toBuffer();
  return sharp(small,{raw:{width:out,height:out,channels:3}}).extract({left:8,top:8,width:to,height:to}).raw().toBuffer();
}
async function raw(file,n){
  const {data,info}=await sharp(file).toColourspace('srgb').removeAlpha().raw().toBuffer({resolveWithObject:true});
  return shrink(data,info.width,n);
}
// A soft copy that wraps round, so that evening out the broad tones leaves the repeat without a seam.
async function broad(rgb,n){
  const s=64,small=await sharp(rgb,{raw:{width:n,height:n,channels:3}}).resize(s,s).extend({top:s,bottom:s,left:s,right:s,extendWith:'repeat'}).raw().toBuffer();
  const soft=await sharp(small,{raw:{width:3*s,height:3*s,channels:3}}).blur(7).raw().toBuffer();
  const k=n/s,big=await sharp(soft,{raw:{width:3*s,height:3*s,channels:3}}).resize(3*s*k/4,3*s*k/4,{kernel:'cubic'}).extract({left:n/4,top:n/4,width:n/4,height:n/4}).raw().toBuffer();
  return sharp(big,{raw:{width:n/4,height:n/4,channels:3}}).resize(n,n,{kernel:'linear'}).raw().toBuffer();
}
for(const [name,{scan,colour,gain,even,size:n,quality}] of Object.entries(plan)){
  if(only.length&&!only.includes(name))continue;
  const m=await maps(scan),rgb=await raw(m.colour,n),soft=await broad(rgb,n),mean=[0,1,2].map(k=>{let a=0;for(let i=k;i<rgb.length;i+=3)a+=rgb[i];return a/(n*n);});
  // Tones are scaled, not shifted, as light would do it: a dark crack stays dark and keeps its hue.
  for(let i=0;i<rgb.length;i++){const k=i%3,v=rgb[i]-(soft[i]-mean[k])*even;rgb[i]=clamp((mean[k]+(v-mean[k])*gain)*colour[k]/mean[k]);}
  const full=sharp(rgb,{raw:{width:n,height:n,channels:3}});
  await full.clone().webp({quality,effort:6,smartSubsample:true}).toFile(join(out,name+'.webp'));
  await sharp(await shrink(rgb,n,SIDE),{raw:{width:SIDE,height:SIDE,channels:3}}).webp({quality:90,effort:6,smartSubsample:true}).toFile(join(out,name+'-small.webp'));
  const [slope,rough,shut]=await Promise.all([m.normal,m.rough[0],m.shut[0]].map(f=>f?raw(f,SIDE):null)),d=Buffer.alloc(SIDE*SIDE*4);
  for(let i=0;i<SIDE*SIDE;i++){d[4*i]=slope[3*i];d[4*i+1]=slope[3*i+1];d[4*i+2]=rough[3*i+m.rough[1]];d[4*i+3]=shut?Math.max(1,shut[3*i+m.shut[1]]):255;}
  await sharp(d,{raw:{width:SIDE,height:SIDE,channels:4}}).webp({quality:92,alphaQuality:85,effort:5}).toFile(join(out,name+'-surface.webp'));
  writeFileSync(join(out,name+'.json'),JSON.stringify({name,size:n,credit:m.credit,license:'CC0'},null,2)+'\n');
  console.log(name,m.credit);
}
writeFileSync(book,JSON.stringify(Object.fromEntries(Object.entries(known).sort(([a],[b])=>a<b?-1:1)),null,1)+'\n');
