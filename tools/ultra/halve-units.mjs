// The figures' surface maps for High: node tools/ultra/halve-units.mjs [kind ...]
// A map of Ultra Fidelity (assets/ultra/units/<kind>.ktx2) holds its own smaller copies. This writes the file without its largest one
// to assets/units/, so nothing is compressed a second time. For figures whose maps pack-units.mjs has not already halved.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const from=new URL('../../assets/ultra/units/',import.meta.url),to=new URL('../../assets/units/',import.meta.url);
export function dropTop(b){
  const levels=b.readUInt32LE(40);if(b.toString('latin1',1,7)!=='KTX 20'||levels<2)throw Error('Not a KTX2 file with smaller copies');
  const start=80,rows=levels-1,at=[48,56];                       // the level index begins at byte 80
  const meta=at.map(o=>[b.readUInt32LE(o),b.readUInt32LE(o+4)]),global=[Number(b.readBigUInt64LE(64)),Number(b.readBigUInt64LE(72))];
  if(global[1])throw Error('Global compression data are not expected');
  const parts=[Buffer.from(b.subarray(0,start)),Buffer.alloc(rows*24)],head=parts[0];
  let size=start+rows*24;const add=(d,align)=>{const pad=(align-size%align)%align;if(pad){parts.push(Buffer.alloc(pad));size+=pad;}const o=size;parts.push(d);size+=d.length;return o;};
  head.writeUInt32LE(Math.max(1,b.readUInt32LE(20)>>1),20);head.writeUInt32LE(Math.max(1,b.readUInt32LE(24)>>1),24);head.writeUInt32LE(rows,40);
  meta.forEach(([o,n],i)=>{if(n)head.writeUInt32LE(add(b.subarray(o,o+n),4),at[i]);});
  for(let i=rows;i>0;i--){                                                            // smallest first, as the format asks
    const o=start+i*24,[off,len]=[0,8].map(k=>Number(b.readBigUInt64LE(o+k))),d=b.subarray(off,off+len),row=parts[1],r=(i-1)*24;
    row.writeBigUInt64LE(BigInt(add(d,16)),r);b.copy(row,r+8,o+8,o+24);
  }
  return Buffer.concat(parts);
}
if(process.argv[1]===new URL(import.meta.url).pathname){
  const have=new Set(readdirSync(to)),all=readdirSync(from).filter(f=>f.endsWith('.ktx2')&&!f.includes('-mask')).map(f=>f.slice(0,-5));
  for(const kind of process.argv.length>2?process.argv.slice(2):all.filter(k=>!have.has(k+'.ktx2'))){
    const small=dropTop(readFileSync(new URL(kind+'.ktx2',from)));writeFileSync(new URL(kind+'.ktx2',to),small);console.log(kind,(small.length/1e6).toFixed(2)+' MB');
  }
}
