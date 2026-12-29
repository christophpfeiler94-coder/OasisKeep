// A picture of 4096 x 4096 takes half a second to unpack. An <img> is unpacked when it is handed to the graphics card, in the middle
// of a frame; here the browser does it beside the game, and the card gets finished pixels. For WebGPU only: WebGL turns such pictures
// the wrong way up. Whatever cannot be fetched this way (a page without its own server) loads as before.
import { ImageLoader } from 'three';
import { KEPT } from './fetch-again.js';

export const aside={on:false};
const plain=ImageLoader.prototype.load;
ImageLoader.prototype.load=function(url,onLoad,onProgress,onError){
  if(!aside.on||typeof createImageBitmap!=='function'||/^(data|blob):/.test(url)&&!url.endsWith(KEPT))return plain.call(this,url,onLoad,onProgress,onError);
  const at=this.manager.resolveURL((this.path||'')+url);
  this.manager.itemStart(at);
  fetch(at).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.blob();})
    .then(b=>createImageBitmap(b,{premultiplyAlpha:'none'}))
    .then(onLoad,()=>plain.call(this,url,onLoad,onProgress,onError))
    .finally(()=>this.manager.itemEnd(at));
};
