// Free offline build tool. Node 22+, sharp 0.34.5. See docs/terrain-art.md.
// Accept either the CC0 maps listed below, or the matching lowercase stems
// from the Work Mode handoff. Never modifies the input directory.
import sharp from 'sharp';
import { periodic } from './periodic.mjs';
import { meadowNormals } from './grass.mjs';
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';

const sources={
  sand:['sand_03',[204,160,107]], water:['ganges_river_pebbles',[156,139,112]],
  mud:['brown_mud_02',[126,92,62]], grass:['grass_ground',[111,131,62]],
  rock:['dry_ground_rocks',[168,122,80]], road:['gravelly_sand',[189,142,90]],
  wadi:['mud_cracked_dry_riverbed_002',[184,135,88]], farm:['farm_soil',[119,77,43]]
};
const dir=process.argv[2], out=resolve(process.argv[3]||'assets/materials');
if(!dir || resolve(dir)===out) throw Error('Specify different source and output directories.');
const files=await readdir(dir);
await mkdir(out,{recursive:true});
const clamp=x=>Math.round(Math.max(0,Math.min(255,x)));
const sample=(file,n)=>sharp(join(dir,file),{limitInputPixels:8192**2}).rotate()
  .toColourspace('srgb').removeAlpha().resize(n,n).raw().toBuffer();

const grain=process.argv.find(x=>x.startsWith('--grain='))?.slice(8);
const signature=async file=>createHash('sha256').update(await readFile(file)).digest('hex');

// Preserve the user's dune pattern, palette and pebbles. Only spatial
// frequencies finer than the source come from the secondary quartz scan.
async function fineSand(data,size) {
  const n=4096;
  const file=sharp(grain,{limitInputPixels:n*n});
  const m=await file.metadata();
  if(m.width!==n||m.height!==n)throw Error('The grain source must be native 4096 × 4096.');
  const grey=await file.clone().greyscale().raw().toBuffer();
  const blur=await file.clone().greyscale().blur(1.7).raw().toBuffer();
  const base=await sharp(data,{raw:{width:size,height:size,channels:3}})
    .resize(n,n,{kernel:'lanczos3'}).raw().toBuffer();
  for(let i=0;i<grey.length;i++){
    const high=clamp(128+1.12*(grey[i]-blur[i]))-128;
    for(let k=0;k<3;k++)base[3*i+k]=clamp(base[3*i+k]+high);
  }
  return base;
}
async function bake(file,id,stem,palette,isScan) {
  const source=await sharp(join(dir,file),{limitInputPixels:8192**2}).metadata();
  if(!['jpeg','webp','png'].includes(source.format) || source.height!==source.width ||
    source.width<256 || source.pages>1) throw Error('Expected a single square texture at least 256 px wide: '+file);
  const n=Math.min(source.width,stem==='sand'?4096:2048);
  const rgb=await sample(file,n);
  const clover=stem==='grass'&&file==='ref_grass.jpg';
  // The replacement is already periodic. Decode and pack the whole tile
  // losslessly, without any overlap cuts, colour matching or resynthesis.
  const {data,size}=isScan||clover?{data:rgb,size:n}:periodic(rgb,n);
  const mean=[0,0,0];
  for(let i=0;i<data.length;i+=3)for(let k=0;k<3;k++)mean[k]+=data[i+k];
  for(let k=0;k<3;k++)mean[k]/=size*size;
  if(isScan) {
    // Match the palette without clipping every light-coloured pebble.
    const gain=stem==='sand'?1.43:stem==='grass'?1.4:stem==='rock'?.94:1.04;
    for(let i=0;i<data.length;i+=3)for(let k=0;k<3;k++)data[i+k]=clamp((data[i+k]-mean[k])*gain+palette[k]);
  }
  const composite=stem==='sand' && !isScan && !!grain;
  const full=composite?4096:size;
  const albedo=sharp(data,{raw:{width:size,height:size,channels:3}});
  const hero=composite?sharp(await fineSand(data,size),{raw:{width:full,height:full,channels:3}}):albedo;

  for(const [suffix,side,q] of [['-small',Math.min(size,512),clover?92:84],['',full,composite?87:93]]) {
    const settings=clover&&!suffix?{lossless:true,effort:6}:{quality:q,effort:5,smartSubsample:true};
    await (suffix?albedo:hero).clone().resize(side,side).webp(settings).toFile(join(out,stem+suffix+'.webp'));
  }
  // Store signed X/Y normal, roughness and cavity in a single RGBA tile.
  // Alpha is losslessly compressed by the WebP encoder.
  const m=Math.min(512,size);
  const relief=Buffer.alloc(m*m*4);
  if(isScan) {
    const normal=await sample(id+'_nor_gl_1k.jpg',m), arm=await sample(id+'_arm_1k.jpg',m);
    for(let i=0;i<m*m;i++) {
      relief[4*i]=normal[3*i];relief[4*i+1]=normal[3*i+1];
      relief[4*i+2]=arm[3*i+1];relief[4*i+3]=Math.max(1,arm[3*i]);
    }
  } else if(clover){
    const data=await albedo.clone().resize(m,m).raw().toBuffer();
    meadowNormals(data,m).copy(relief);
  } else {
    // Conservative luminance-derived detail when no measured normals exist.
    const h=await albedo.clone().resize(m,m).greyscale().blur(.62).raw().toBuffer();
    const get=(x,y)=>h[(y+m)%m*m+(x+m)%m];
    for(let y=0;y<m;y++) for(let x=0;x<m;x++) {
      const i=(y*m+x)*4;
      const l=get(x-1,y),r=get(x+1,y),u=get(x,y-1),d=get(x,y+1);
      const reliefScale=stem==='sand'?1.25:stem==='grass'?1.15:1.84;
      relief[i]=clamp(128+(l-r)*reliefScale);relief[i+1]=clamp(128+(d-u)*reliefScale);
      relief[i+2]=clamp((stem==='mud'?151:204)+.5*(128-get(x,y)));
      relief[i+3]=Math.max(1,clamp(252+(get(x,y)-(l+r+u+d)/4)*1.5));
    }
  }
  await sharp(relief,{raw:{width:m,height:m,channels:4}}).webp({quality:94,alphaQuality:85,effort:5})
    .toFile(join(out,stem+'-surface.webp'));
  const credit=isScan?'https://polyhaven.com/a/'+id:'Oasis Keep supplied material';
  const info={name:stem,size:full,credit,source:file,sourceWidth:source.width,sha256:await signature(join(dir,file))};
  if(clover){info.canopy='clover';info.lossless=true;}
  if(composite){
    info.grain='https://polyhaven.com/a/sand_03';
    info.grainSHA256=await signature(grain);
  }
  await writeFile(join(out,stem+'.json'),JSON.stringify(info,null,2)+'\n');
  console.log(stem,full,credit);
}
let count=0;
for(const [stem,[id,palette]] of Object.entries(sources)) {
  const custom=stem==='grass'&&files.includes('ref_grass.jpg')?'ref_grass.jpg':
    files.find(f=>new RegExp('^'+stem+'[.](png|jpe?g|webp)$','i').test(f));
  const file=custom||[id+'_diff_4k.jpg',id+'_diff_2k.jpg'].find(f=>files.includes(f));
  if(!file) continue;
  await bake(file,id,stem,palette,!custom);
  count++;
}
if(!count) throw Error('No matching material names found.');

