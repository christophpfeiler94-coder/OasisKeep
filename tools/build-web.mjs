// The game as plain files for a web host: node tools/build-web.mjs [dist]
// Only web content is copied. Wrapped models become native GLBs, a quarter smaller, and Three.js comes from the same address.
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { unwrapModel } from '../src/model-stream.js';
import { assetList } from './asset-list.mjs';
import { localImports } from './serve.mjs';

const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(root,process.argv[2]??'dist');
if(root.startsWith(out+'/')||out+'/'===root)throw Error('Choose an output folder of its own.');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const name of ['src','assets','theme.css','thumb.jpg'])await cp(join(root,name),join(out,name),{recursive:true});
for(const name of ['three/build','three/examples/jsm','meshoptimizer/meshopt_simplifier.js'])
  await cp(join(root,'node_modules',name),join(out,'vendor',name),{recursive:true});

const page=localImports(await readFile(join(root,'index.html'),'utf8'));
// Vercel also runs api/rooms.js, the relay for online battles. A plain file server cannot, so there rooms join tabs only.
const rooms=process.env.VERCEL||process.env.ROOMS==='cloud'?'\n<meta name="oasis-rooms" content="cloud">':'';
await writeFile(join(out,'index.html'),page.replace('<head>','<head>\n<meta name="oasis-binary-models" content="1">'+rooms));
for(const entry of await readdir(join(out,'src'),{recursive:true,withFileTypes:true})){          // with its folders (src/ultra)
  if(!entry.isFile()||!entry.name.endsWith('.js'))continue;
  const name=entry.name,path=join(entry.parentPath,name),text=await readFile(path,'utf8'),local=localImports(text);
  if(local.includes('cdn.jsdelivr.net/npm/'))throw Error('A library still comes from the CDN: '+name);
  if(local!==text)await writeFile(path,local);
}
let models=0;
for(const name of await readdir(join(out,'assets/models'))){
  if(!name.endsWith('.js'))continue;
  const path=join(out,'assets/models',name),text=await readFile(path,'ascii');
  if(!text.startsWith("export default 'Z2xUR"))continue;
  await writeFile(path.slice(0,-3)+'.glb',Buffer.from(unwrapModel(text),'base64'));await rm(path);models++;
}
if(!models)throw Error('No models were unwrapped.');
await writeFile(join(out,'assets/manifest.json'),JSON.stringify(await assetList(join(out,'assets'),true)));
console.log('Built '+out+' with '+models+' models');
