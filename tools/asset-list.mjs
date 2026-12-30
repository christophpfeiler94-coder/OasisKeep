// What the loading screen fetches before the menu (src/loading.js): every file under assets/ that the game may ask for, with its size and
// a version. The web build writes it down as assets/manifest.json with real checksums; the local server makes it up on request.
import { createHash } from 'node:crypto';
import { open, readFile, readdir, stat } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { declined } from '../src/config.js';

const WRAP="export default 'Z2xUR";
// Notes, the picture set for hosts without the real one, and creatures that are switched off.
const spare=path=>/\.(json|md|txt)$/.test(path)||path==='terrain/terrain.js'||
  declined('units','sandworm')&&/(^|\/)(ramlak|sandworm)[.-]/.test(path);
async function wrapped(path){
  const file=await open(path);
  try{const {buffer,bytesRead}=await file.read(Buffer.alloc(WRAP.length),0,WRAP.length,0);return buffer.toString('ascii',0,bytesRead)===WRAP;}
  finally{await file.close();}
}
// exact: checksums and true sizes, for files that are served as they lie there. Otherwise the time of the last change stands for the
// checksum, and a model still in its wrapper is listed as the bare GLB that the local server makes of it.
export async function assetList(assets,exact=false){
  const names=(await readdir(assets,{recursive:true,withFileTypes:true})).filter(f=>f.isFile()&&!f.name.startsWith('.'))
    .map(f=>relative(assets,join(f.parentPath,f.name)).split(sep).join('/')).filter(p=>!spare(p)).sort();
  const files=await Promise.all(names.map(async path=>{
    const at=join(assets,path);
    if(exact){const body=await readFile(at);return [path,body.length,createHash('sha256').update(body).digest('hex').slice(0,16)];}
    const {size,mtimeMs}=await stat(at),version=Math.round(mtimeMs).toString(36)+'-'+size.toString(36);
    return /^models\/[\w-]+\.js$/.test(path)&&await wrapped(at)?[path.slice(0,-3)+'.glb',Math.floor((size-19)*3/4),version]:[path,size,version];
  }));
  return {exact,files};
}
