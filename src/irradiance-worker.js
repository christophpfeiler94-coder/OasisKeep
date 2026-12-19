import { bakeTransport, solveProbes } from './irradiance.js';

let cache;
self.onmessage=({data:{revision,source,light,bounces}})=>{
  if(source)cache=bakeTransport(source);
  const field=solveProbes(cache,light,bounces);
  const bent=source?cache.bent.slice():null;
  postMessage({revision,field,bent},bent?[field.buffer,bent.buffer]:[field.buffer]);
};
