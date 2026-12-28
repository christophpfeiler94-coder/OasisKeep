// The shipping unit bakes without a browser: the game's own loader runs on geometry with the materials taken out,
// so feet, hands and gait can be measured in Node. Used by tests/gait.test.mjs and tools/measure-gait.mjs.
import { readFile } from 'node:fs/promises';
import { unwrapModel } from '../src/model-stream.js';
import { UNITS } from '../src/defs.js';
import { registerHooks } from 'node:module';

// The page's import map points every 'three' at the WebGPU build.
registerHooks({resolve:(name,context,next)=>next(name==='three'?'three/webgpu':name,context)});

function bare(text){
  const bytes=Buffer.from(unwrapModel(text),'base64');
  const end=20+bytes.readUInt32LE(12),data=JSON.parse(bytes.toString('utf8',20,end));
  delete data.images;delete data.textures;delete data.materials;delete data.samplers;
  for(const list of ['extensionsUsed','extensionsRequired'])if(data[list])data[list]=data[list].filter(x=>!/texture|material/.test(x));
  for(const mesh of data.meshes)for(const p of mesh.primitives)delete p.material;
  const json=Buffer.from(JSON.stringify(data)),size=(json.length+3)&~3;
  const glb=Buffer.concat([bytes.subarray(0,20),json,Buffer.alloc(size-json.length,32),bytes.subarray(end)]);
  glb.writeUInt32LE(size,12);glb.writeUInt32LE(glb.length,8);
  return "export default '"+glb.toString('base64')+"';";
}
let job;
export function unitBakes(only){
  return job||=(async()=>{
    const real=globalThis.fetch,warn=console.warn;
    const wanted=new Set(only||[...Object.keys(UNITS),'horse','camel','trebuchet_packed','ramlak']);
    globalThis.fetch=async url=>{
      const u=new URL(url);
      if(u.protocol!=='file:')return real(url);
      const name=u.pathname.split('/').pop().replace(/\.\w+$/,'');
      if(name==='forge'||name==='engines')return new Response(await readFile(u));
      // GLTFLoader names its progress target from the browser's window
      if(name==='horsearcher'||name==='camelknight'||!u.pathname.endsWith('.js')||!wanted.has(name))return new Response('',{status:404});
      return new Response(bare(await readFile(u,'utf8')));
    };
    globalThis.self??=globalThis;
    console.warn=(...a)=>process.env.BAKE_LOG&&console.log(...a.map(x=>String(x?.stack||x).slice(0,300)));
    try{
      const assets=await import('../src/render-assets.js');
      await assets.loadModels(new URL('../assets/models/',import.meta.url).href);
      const expect=Object.keys(UNITS).filter(k=>k!=='crossbowman'&&(!only||only.includes(k)));
      for(let i=0;i<1200&&expect.some(k=>!assets.getUnitModel(k));i++){
        for(const k of expect)if(!assets.getUnitModel(k))assets.wantUnit(k); // the late ones come on request
        await new Promise(r=>setTimeout(r,50));
      }
      await new Promise(r=>setTimeout(r,100)); // riders and the final ground snap follow in the same task
      return Object.fromEntries([...expect,'slave@torch','trebuchet@packed'].map(k=>[k,assets.getUnitModel(k)]).filter(x=>x[1]));
    }finally{globalThis.fetch=real;console.warn=warn;}
  })();
}
