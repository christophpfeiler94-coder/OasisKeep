// npm start uses loopback only. npm run lan is an explicit opt-in to a
// trusted private network. Only web content is served, never the project root.
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extname, join, relative, resolve, sep } from 'node:path';
import { stat, realpath, readFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { relay } from './rooms.mjs';
import { assetList } from './asset-list.mjs';
import { unwrapModel } from '../src/model-stream.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8','.json':'application/json','.webm':'video/webm',
  '.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.wasm':'application/wasm',
  '.woff2':'font/woff2','.png':'image/png','.ogg':'audio/ogg','.mp3':'audio/mpeg','.glb':'model/gltf-binary',
  '.bin':'application/octet-stream','.ktx2':'image/ktx2'};
const special=new Set(['index.html','src/render-assets.js','src/building-worker.js','src/figure-worker.js']);
export function localImports(text){
  return text.replaceAll('https://cdn.jsdelivr.net/npm/three@0.187.0/','/vendor/three/')
    .replaceAll('https://cdn.jsdelivr.net/npm/meshoptimizer@1.3.0/','/vendor/meshoptimizer/');
}
function asset(path){
  if(path==='/')return 'index.html';
  if(!/^\/(?:[A-Za-z0-9_@.+ -]+\/)*[A-Za-z0-9_@.+ -]+$/.test(path)||
    path.split('/').some(s=>s.startsWith('.')))return null;
  const name=path.slice(1);
  if(['index.html','theme.css','thumb.jpg'].includes(name)||/^(src|assets|examples)\//.test(name))return name;
  if(/^vendor\/three\/(?:build|examples\/jsm)\//.test(name)||name==='vendor/meshoptimizer/meshopt_simplifier.js')
    return 'node_modules/'+name.slice(7);
  return null;
}
export function localHost(req){
  const port=req.socket.localPort;
  const local=req.socket.localAddress?.replace(/^::ffff:/,'');
  const ok=[local,...(local==='127.0.0.1'?['localhost']:[])];
  return ok.some(h=>req.headers.host===h+':'+port||port===80&&req.headers.host===h);
}
async function serve(req,res,lan){
  const fail=code=>{res.writeHead(code);res.end();};
  if(!localHost(req))return fail(403);
  if(req.method!=='GET'&&req.method!=='HEAD')return fail(405);
  let name;
  try{name=asset(decodeURIComponent(req.url.split('?')[0]));}catch{return fail(400);}
  const type=name&&types[extname(name)];
  if(!type)return fail(404);
  if(name==='assets/manifest.json'){                                        // what the loading screen fetches (asset-list.mjs)
    const output=JSON.stringify(await assetList(join(root,'assets')));
    res.setHeader('Cache-Control','private, no-cache');res.setHeader('Content-Type',type);
    return res.end(req.method==='HEAD'?null:output);
  }
  // Source checkouts keep the existing wrapped GLBs for static hosting.
  // Offline distributions ship just the native compressed bytes.
  let unwrap=false;
  if(/^assets\/models\/[\w-]+\.glb$/.test(name)){
    const native=await stat(join(root,name)).catch(e=>{
      if(e.code!=='ENOENT')throw e;
    });
    if(!native){unwrap=true;name=name.slice(0,-4)+'.js';}
  }
  const path=join(root,name);
  const [file,abs]=await Promise.all([stat(path),realpath(path)]);
  if(!file.isFile()||relative(root,abs)!==name.split('/').join(sep))return fail(404);
  const etag='"'+file.mtimeMs+'-'+file.size+'-'+(lan?'lan':'local')+(unwrap?'-binary':'')+'"';
  res.setHeader('Cache-Control','private, no-cache');
  res.setHeader('ETag',etag);
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('X-Frame-Options','SAMEORIGIN');
  res.setHeader('Referrer-Policy','no-referrer');
  if(req.headers['if-none-match']===etag&&!special.has(name))return fail(304);
  res.setHeader('Content-Type',type);
  if(unwrap){
    const text=await readFile(path,'ascii');
    if(!text.startsWith("export default 'Z2xUR"))return fail(404);
    const output=Buffer.from(unwrapModel(text),'base64');
    res.setHeader('Content-Length',output.length);
    return res.end(req.method==='HEAD'?null:output);
  }
  if(special.has(name)){
    const text=localImports(await readFile(path,'utf8'));
    const output=name==='index.html'?text.replace('<head>',
      '<head>\n<meta name="oasis-binary-models" content="1">\n<meta name="oasis-rooms" content="'+(lan?'lan':'local')+'">'):text;
    res.setHeader('Content-Length',Buffer.byteLength(output));
    return res.end(req.method==='HEAD'?null:output);
  }
  let start=0,end=file.size-1;
  if(name.endsWith('.webm')){
    res.setHeader('Accept-Ranges','bytes');
    const parts=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
    if(parts){
      start=Number(parts[1]);if(parts[2])end=Math.min(end,Number(parts[2]));
      if(start>end){res.setHeader('Content-Range','bytes */'+file.size);return fail(416);}
      res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${file.size}`);
    }
  }
  res.setHeader('Content-Length',end-start+1);
  if(req.method==='HEAD'||!file.size)return res.end();
  await pipeline(createReadStream(path,{start,end}),res);
}
export async function hostGame({port=8080,lan=false}={}){
  if(!Number.isInteger(port)||port>65535||port<0)throw Error('Use a port between 0 and 65535.');
  const server=createServer((req,res)=>serve(req,res,lan).catch(e=>{
    if(res.headersSent||res.destroyed){res.destroy();return;}
    res.writeHead(['ENOENT','ENOTDIR'].includes(e.code)?404:500);res.end();
  }));
  const hub=relay(server,localHost);
  await new Promise((ok,no)=>{
    server.once('error',no);
    server.listen(port,lan?'0.0.0.0':'127.0.0.1',ok);
  });
  const bound=server.address().port;
  return {server,hub,port:bound,url:'http://127.0.0.1:'+bound,
    close(){hub.close();server.closeAllConnections();return new Promise(done=>server.close(done));}};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const lan=process.argv.includes('--lan');
  const port=Number(process.argv.find(a=>a.startsWith('--port='))?.slice(7)??process.env.PORT??8080);
  const game=await hostGame({lan,port});
  console.log('Oasis Keep   '+game.url);
  if(lan){
    console.log('Private network game. Only share the address and room code with trusted players.');
    for(const net of Object.values(networkInterfaces()).flat()){
      if(!net.internal&&net.family==='IPv4')console.log('  http://'+net.address+':'+game.port);
    }
  }else console.log('Only this computer can join. Use npm run lan for a private network game.');
  console.log('Press Ctrl+C to stop.');
}
