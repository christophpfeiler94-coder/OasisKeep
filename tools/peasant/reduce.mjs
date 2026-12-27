// Called by reduce.py: welded mesh in, lighter mesh out: hands, forearms and head each keep their own share
import { readFileSync,writeFileSync } from 'node:fs';
import { MeshoptSimplifier as S } from 'meshoptimizer';
await S.ready;const j=JSON.parse(readFileSync(process.argv[2]+'weld.json'));
const P=Float32Array.from(j.p),N=Float32Array.from(j.n);const n=P.length/3;
const seen=new Int32Array(n).fill(-1),lock=new Uint8Array(n);j.parts.forEach((p,k)=>p.idx.forEach(i=>{if(seen[i]>=0&&seen[i]!==k)lock[i]=1;seen[i]=k;}));
const out=[];for(const p of j.parts){const [i,e]=S.simplifyWithAttributes(Uint32Array.from(p.idx),P,3,N,3,[p.w,p.w,p.w],lock,Math.min(p.tris*3,p.idx.length),.2,[]);console.log(p.name,p.idx.length/3,'->',i.length/3,'err',e.toFixed(4));out.push(Array.from(i));}
writeFileSync(process.argv[2]+'light.json',JSON.stringify(out));
