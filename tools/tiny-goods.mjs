// Adds a fourth, tiny level to the goods in store (assets/models/stores.bin) for Ultra, which draws them a dozen pixels wide by the
// hundred. Works on the packed file, so stores.raw is not needed; run it again after tools/pack-goods.mjs. node tools/tiny-goods.mjs
import fs from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { MeshoptSimplifier as S } from 'meshoptimizer';
await S.ready;
const file=new URL('../assets/models/stores.bin',import.meta.url),raw=gunzipSync(fs.readFileSync(file)),n=raw.readUInt32LE(0),head=JSON.parse(raw.toString('utf8',4,4+n)),parts=[];
let at=4+n;const four=x=>Math.ceil(x/4)*4;
const take=(Type,count)=>{const size=count*Type.BYTES_PER_ELEMENT,a=new Type(raw.buffer.slice(raw.byteOffset+at,raw.byteOffset+at+size));at+=four(size);return a;};
const push=a=>parts.push(Buffer.from(a.buffer,a.byteOffset,a.byteLength),Buffer.alloc(four(a.byteLength)-a.byteLength));
for(const [name,item] of Object.entries(head)){
  const v=item.vertices,own=[take(Int16Array,v*3),take(Int8Array,v*3),take(Int16Array,v*2),take(Uint8Array,v*3)],levels=item.levels.map(c=>take(Uint16Array,c)).slice(0,3);
  own.forEach(push);
  const last=Uint32Array.from(levels[2]),pos=Float32Array.from(own[0],x=>x/item.scale),look=Float32Array.from({length:v*4},(_,i)=>i%4<3?own[1][(i>>2)*3+i%4]/127*.2:own[3][(i>>2)*3+2]/255*.3);
  if(last.length>120*3){
    const [tiny]=S.simplifyWithAttributes(last,pos,3,look,4,[1,1,1,1],null,100*3,.12,['Permissive','Prune']);
    if(tiny.length<last.length*.7)levels.push(Uint16Array.from(tiny));
  }
  item.levels=levels.map(l=>l.length);levels.forEach(push);
  console.log(name,levels.map(l=>l.length/3).join(' / '));
}
const json=Buffer.from(JSON.stringify(head)),pad=Buffer.alloc(four(json.length)-json.length,32),size=Buffer.alloc(4);size.writeUInt32LE(json.length+pad.length);
fs.writeFileSync(file,gzipSync(Buffer.concat([size,json,pad,...parts]),{level:9}));
