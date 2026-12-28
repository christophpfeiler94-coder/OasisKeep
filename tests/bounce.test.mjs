import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { bounceBake, blocks, suns, QUARTERS } from '../src/bounce.js';

// A box from its two corners, wound outwards, each side cut into n x n squares.
function box(out,[x0,y0,z0],[x1,y1,z1],n=6){
  const lo=[x0,y0,z0],hi=[x1,y1,z1];
  for(let k=0;k<3;k++)for(const s of [0,1]){
    const u=(k+1)%3,v=(k+2)%3,first=out.position.length/3;
    for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
      const p=[0,0,0],m=[0,0,0];p[k]=s?hi[k]:lo[k];m[k]=s?1:-1;
      p[u]=lo[u]+(hi[u]-lo[u])*i/n;p[v]=lo[v]+(hi[v]-lo[v])*j/n;out.position.push(...p);out.normal.push(...m);
    }
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){const a=first+i*(n+1)+j;out.index.push(a,a+1,a+n+1,a+1,a+n+2,a+n+1);}
  }
  return out;
}
const mesh=()=>({position:[],normal:[],index:[]});
const bake=(m,extra)=>bounceBake(Float32Array.from(m.position),Float32Array.from(m.normal),Uint32Array.from(m.index),extra).map(a=>new Uint8Array(a.buffer));
const mean=(m,b,q,pick)=>{let s=0,n=0;for(let i=0;i<m.position.length/3;i++)if(pick(m.position.slice(3*i,3*i+3),m.normal.slice(3*i,3*i+3))){s+=b[i*QUARTERS+q];n++;}assert.ok(n);return s/n;};
const quarter=(x,z)=>suns.reduce((best,s,i)=>s[0]*x+s[2]*z>suns[best][0]*x+suns[best][2]*z?i:best,0);

test('a wall in the shade gets light from the sunlit wall across the yard, and most near the sunlit sand',()=>{
  const m=box(box(mesh(),[-1,0,-1],[-.8,1,1]),[.8,0,-1],[1,1,1]),[b]=bake(m);
  // The sun stands in the east (+x). The western wall is lit and shines on the back of the eastern one.
  const east=quarter(1,0),west=quarter(-1,0),shaded=(p,n)=>n[0]<-.5&&Math.abs(p[0]-.8)<1e-6&&p[1]>.2;
  const inside=mean(m,b,east,shaded),lone=box(mesh(),[.8,0,-1],[1,1,1]),alone=mean(lone,bake(lone)[0],east,shaded);
  assert.ok(inside>alone+3,`${inside} beside a lit wall, ${alone} without it`);
  assert.ok(Math.abs(mean(m,b,west,(p,n)=>n[0]>.5&&Math.abs(p[0]+.8)<1e-6&&p[1]>.2)-inside)<3,'the same the other way round');
});
test('open sand lights the foot of a wall and nothing falls on an open roof',()=>{
  const m=box(mesh(),[-.5,0,-.5],[.5,1,.5]),[b]=bake(m);
  for(let q=0;q<QUARTERS;q++)assert.ok(mean(m,b,q,(p,n)=>n[1]>.5)<2);
  const south=quarter(0,1),front=(p,n)=>n[2]>.5&&p[1]>.1;
  assert.ok(mean(m,b,south,front)>mean(m,b,quarter(0,-1),front)*1.5,'the sand before the sunny side is lit, that behind lies in the shadow');
  assert.ok(b.every(v=>v>0&&v<200),'never near the full sun');
});
test('moving parts are lit where they hang, and a mesh without triangles stays dark',()=>{
  const m=box(mesh(),[-.5,0,-.5],[.5,1,.5]),part={position:Float32Array.from([0,.2,.6]),normal:Float32Array.from([0,0,1])};
  const [body,hung]=bake(m,[part]);
  assert.equal(body.length,m.position.length/3*QUARTERS);assert.equal(hung.length,QUARTERS);assert.ok(hung[quarter(0,1)]>10);
  const none=bounceBake(new Float32Array(9),new Float32Array(9),new Uint32Array(0),[part]);
  assert.equal(none.length,2);assert.ok(none.every(a=>a.every(v=>v===0)));
});
test('blocks keep a free layer around the model',()=>{
  const m=box(mesh(),[2,0,3],[3,.4,3.5]),{full,nx,ny,nz}=blocks(m.position,m.index);
  assert.ok(full.some(Boolean));
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(!i||!k||i===nx-1||k===nz-1||j===ny-1)assert.equal(full[i+nx*(j+ny*k)],0);
});
test('masonry, which has no vertex buffer to spare, goes without',async()=>{
  const text=await readFile(new URL('../src/render-assets.js',import.meta.url),'utf8');
  assert.match(text,/if \(!rampart\) reserveBounce\(g\)/,'the pieces of a wall are turned one by one');
});

test('a town wall gets more light from the sand the higher up and the shorter its shadow',async()=>{
  const {beyond}=await import('../src/bounce-light.js');
  assert.equal(beyond(.5,0),1);                                   // the sunny side: sand from the foot on
  assert.ok(beyond(.2,1)<beyond(.8,1)&&beyond(.8,2)<beyond(.8,1));
  assert.ok(beyond(.03,3)>0&&beyond(9,1)<1);
});
