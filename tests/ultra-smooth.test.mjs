// What keeps Ultra Fidelity at the pace of the screen: things left out because nobody could see them, sent only when they changed,
// drawn simpler where they are small. None of it may cost the picture anything, which is what these tests hold on to.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
// In the browser 'three' is the build with WebGPU, as the page's import map says.
registerHooks({resolve:(name,context,next)=>next(name==='three'?'three/webgpu':name,context)});
const THREE=await import('three');
const { texture, uniform, vec3 }=await import('three/tsl');
const { waterMask, shadeReach, anyCopy, news, wholeBlocks }=await import('../src/sight.js');
const { AFAR, afarLevel, lighter }=await import('../src/render-quality.js');
const { createSteady, createRelief, STRICT, TARGET }=await import('../src/steady.js');
const { sprout, groundMask, groundCover }=await import('../src/ultra/ground-cover.js');
const { floraMaterial }=await import('../src/ultra/flora.js');
const { landCover }=await import('../src/land-cover.js');
const { readArms, storeGoods }=await import('../src/arms.js');
const { MAP_W, MAP_H, TERRAIN }=await import('../src/defs.js');

const { SunCascades }=await import('../src/cascades.js');

const looking=(x,y,z,tx,ty,tz)=>{const c=new THREE.PerspectiveCamera(36,1.75,.1,300);c.position.set(x,y,z);c.lookAt(tx,ty,tz);c.updateMatrixWorld();return c;};

test('the lake mirrors what stands over its water and leaves out what does not',()=>{
  const c=looking(0,10,20,0,0,0),m=waterMask(.02),begin=()=>m.begin(c.matrixWorldInverse.elements,c.projectionMatrix.elements);
  begin();assert.equal(m.shows(0,0,0,1),false,'no water, no mirror');
  begin();m.add(-2,-2,2,2,0);
  assert.equal(m.shows(0,0,0,1),true);
  assert.equal(m.shows(-9,0,0,.5),false);
  assert.equal(m.shows(-9,0,0,8),true,'a large thing reaches over');
  assert.equal(m.shows(0,10,60,1),false,'behind the eye');
  begin();m.add(-30,-30,30,30,0);m.add(-1,19,1,21,10);
  assert.equal(m.shows(-9,0,0,.5),true,'water around the eye mirrors everything');
});
test('a shadow map keeps whatever throws its shadow into its stretch of the view, even from outside the picture',()=>{
  const c=looking(0,12,16,0,0,0),reach=shadeReach(1),low=new THREE.Vector3(-1,-.35,0);
  reach.set(c,low,0,40);
  assert.equal(reach.reaches(0,1,0,1),true);
  const side=[16,4,0,1];
  assert.equal(reach.reaches(...side),true,'its shadow falls into the picture');
  reach.set(c,low.clone().setX(1),0,40);
  assert.equal(reach.reaches(...side),false,'now it falls away from it');
  reach.set(c,low,60,200);
  assert.equal(reach.reaches(0,1,0,1),false,'too near for the far map');
});
test('copies are asked one by one, each with its own size',()=>{
  const g=new THREE.BoxGeometry();g.computeBoundingSphere();
  const m=new THREE.InstancedMesh(g,null,3),M=new THREE.Matrix4();
  [[0,1],[10,1],[20,4]].forEach(([x,k],i)=>m.setMatrixAt(i,M.makeScale(k,k,k).setPosition(x,0,0)));
  const seen=[];assert.equal(anyCopy(m,(p,r)=>{seen.push([p.x,+r.toFixed(2)]);return false;}),false);
  assert.deepEqual(seen,[[0,.87],[10,.87],[20,3.46]]);
  assert.equal(anyCopy(m,p=>p.x>5),true);
});
test('a table goes to the graphics card when it changed, and only then',()=>{
  const there=new WeakMap(),card={},data=new Float32Array([1,2,3,4]);
  assert.equal(news(there,card,data),true);
  assert.equal(news(there,card,data),false);
  data[3]=5;assert.equal(news(there,card,data),true);assert.equal(news(there,card,data),false);
  assert.equal(news(there,{},data),true,'another buffer has not seen it');
  assert.equal(news(there,undefined,data),true);
  // through the engine's own door
  const sent=[],store=new Map(),backend={isWebGPUBackend:true,get:b=>store.get(b)||store.set(b,{buffer:{}}).get(b),updateBinding(b){sent.push(b);}};
  wholeBlocks(backend);
  const table={buffer:new Float32Array(8),updateRanges:[]};
  backend.updateBinding(table);backend.updateBinding(table);assert.equal(sent.length,1);
  table.buffer[2]=1;backend.updateBinding(table);assert.equal(sent.length,2);
  let cleared=0;const block={isUniformsGroup:true,byteLength:256,updateRanges:[1,2,3],clearUpdateRanges(){cleared++;}};
  backend.updateBinding(block);backend.updateBinding(block);assert.equal(sent.length,4,'a small block of values is always sent');assert.equal(cleared,2);
});

test('a building gets simpler with its size on the screen and does not flicker between two levels',()=>{
  assert.deepEqual([1200,700,300,150,80,30].map(p=>afarLevel(p)),[0,1,2,3,4,5]);
  for(const edge of AFAR){
    const near=afarLevel(edge*1.05),far=afarLevel(edge*.85,near);
    assert.equal(far,near+1);
    assert.equal(afarLevel(edge*.96,near),near);assert.equal(afarLevel(edge*.96,far),far);
  }
});
test('of two shapes the one with fewer triangles is drawn, and a model without far levels keeps its usual ones',()=>{
  const g=n=>({index:{count:n}}),md={geo:g(900),lods:[null,g(500),g(100)],afar:[g(600),g(300)]};
  assert.equal(lighter(md,0,1),md.afar[0]);assert.equal(lighter(md,1,1),md.lods[1]);
  assert.equal(lighter(md,1,2),md.afar[1]);assert.equal(lighter(md,2,2),md.lods[2]);
  assert.equal(lighter(md,0,0),md.geo);assert.equal(lighter({geo:md.geo},0,2),md.geo);
});
test('every good in store has a tiny level for Ultra that is no heavier than the one before',async()=>{
  const items=await readArms(await readFile(new URL('../assets/models/stores.bin',import.meta.url)));
  let lighterOnes=0;
  for(const good of storeGoods){
    const n=items[good].filter(Boolean).map(g=>g.index.count/3),tiny=(items[good].tiny||items[good].at(-1)).index.count/3;
    assert.ok(tiny<=n[2],good);if(tiny<n[2]*.7)lighterOnes++;
  }
  assert.ok(lighterOnes>=storeGoods.length/2,String(lighterOnes));
});

test('Ultra gives up sharpness for a few late frames that High puts up with',()=>{
  const run=strict=>{const rule=createSteady(),range={lo:.8,hi:2,strict};let ratio=1.25;
    for(let i=0;i<900;i++){const late=ratio>1&&i%18===0;const next=rule.frame(late?2*TARGET:TARGET,ratio,range);if(next)ratio=next;}return ratio;};
  assert.ok(run(STRICT)<=1.125,String(run(STRICT)));
  assert.ok(run(null)>=1.25,String(run(null)));
});
test('late frames while new surfaces are made ready do not count against the pixels',()=>{
  const run=busy=>{const rule=createSteady(),range={lo:.8,hi:2};let ratio=1.5;
    for(let t=0;t<14;){const dt=t<9?.03:TARGET;t+=dt;const next=rule.frame(dt,ratio,range,busy&&t<9);if(next)ratio=next;}return ratio;};
  assert.ok(run(true)<=run(false),run(true)+' '+run(false));
});

const land=()=>{
  const terrain=new Uint8Array(MAP_W*MAP_H).fill(TERRAIN.SAND);
  for(let y=30;y<60;y++)for(let x=30;x<60;x++)terrain[y*MAP_W+x]=TERRAIN.FERTILE;
  return {map:{terrain},buildings:new Map([[1,{x:40,y:40,w:4,h:4}]]),navVersion:1,mapVersion:1};
};
test('only what can grow in a cell is handed over, inside the cell and always the same',()=>{
  const s=land(),mask=groundMask(s,landCover(s.map)),seeds=new Float32Array(400*4),out=new Float32Array(1600),again=new Float32Array(1600);
  for(let i=0;i<400;i++)seeds.set([i%20/5,(i/20|0)/5,(i*.618)%1,(i*.377)%1],i*4);
  const n=sprout(seeds,mask,9,9,0,out);assert.ok(n>200,String(n));
  assert.equal(sprout(seeds,mask,9,9,0,again),n);assert.deepEqual(again,out);
  for(let i=0;i<n*4;i+=4)assert.ok(out[i]>=0&&out[i]<=4&&out[i+1]>=0&&out[i+1]<=4);
  assert.ok(sprout(seeds,mask,2,2,0,out)<=8,'next to no grass in the desert');
  assert.ok(sprout(seeds,mask,10,10,0,out)<=8,'nor on a floor');
});
test('a whole meadow is a handful of draws, and nothing is sent again while the view stays',()=>{
  const s=land(),scene=new THREE.Scene(),dot=new THREE.DataTexture(new Uint8Array(4),1,1),camera=looking(45,14,62,45,0,46);
  const cover=groundCover({scene,terrain:{cover:landCover(s.map),noise:uv=>texture(dot,uv),time:uniform(0)}},'high'),cam={x:45,y:46,dist:20};
  cover.frame(s,cam,camera,1);
  const drawn=()=>cover.group.children.filter(m=>m.visible),state=()=>drawn().map(m=>[m.geometry.instanceCount,m.geometry.attributes.spot.version]);
  assert.ok(cover.shown>12,String(cover.shown));assert.ok(drawn().length>0&&drawn().length<=7,String(drawn().length));
  for(const m of drawn()){const a=m.geometry.attributes.spot.array;for(let i=0;i<m.geometry.instanceCount*4;i+=4)assert.ok(!(a[i]>40.2&&a[i]<43.8&&a[i+1]>40.2&&a[i+1]<43.8),'grass on a floor');}
  const first=state();cover.frame(s,cam,camera,1);assert.deepEqual(state(),first);
  const away=looking(45,14,30,45,0,14);cover.frame(s,{x:45,y:14,dist:20},away,1);cover.frame(s,cam,camera,1);
  assert.deepEqual(state().map(a=>a[0]),first.map(a=>a[0]));
  cover.dispose();assert.equal(scene.children.length,0);
});
test('leaves of Ultra do not blend: a chip that draws in tiles would shade every leaf behind another',()=>{
  const dot=()=>texture(new THREE.DataTexture(new Uint8Array(4),1,1));
  for(const kind of ['palm','acacia','scrub','cypress'])for(const far of [false,true]){
    const m=floraMaterial({kind,far,sheet:dot(),paint:dot(),relief:dot(),tick:uniform(0),noise:uv=>vec3(uv,0)});
    assert.equal(m.blending,THREE.NormalBlending);assert.equal(m.transparent,false);assert.equal(m.alphaToCoverage,true);
  }
});
test('shadows are drawn less often only while the processor is late, and that does not come and go',()=>{
  const relief=createRelief(),run=(ms,n)=>{let on;for(let i=0;i<n;i++)on=relief(ms);return on;};
  assert.equal(run(10,600),false);assert.equal(relief(400),false,'one hitch');
  assert.equal(run(16,600),true);assert.equal(run(12,600),true,'the relief itself must not end it');assert.equal(run(9,600),false);
  const lights=[0,1].map(()=>({shadow:{needsUpdate:false}})),c=Object.assign(Object.create(SunCascades.prototype),{lights,main:{aspect:1,fov:36},sizes:[1,1]});
  const drawn=spare=>{c.frame(30,false,0,spare);const n=[0,0];let most=0;for(let b=0;b<8;b++){c.frame(30,false,b,spare);const now=lights.map(l=>+l.shadow.needsUpdate);now.forEach((x,i)=>n[i]+=x);most=Math.max(most,now[0]+now[1]);}return [...n,most];};
  assert.deepEqual(drawn(false),[4,2,1]);assert.deepEqual(drawn(true),[2,1,1]);
});

test('the renderer asks for as much room in a shader as the card has, and leaves cards with the promised 16 alone',async()=>{
  const {roomForShaders}=await import('../src/sight.js');
  const card=n=>({requestAdapter:async()=>n&&{limits:{maxSampledTexturesPerShaderStage:n,maxInterStageShaderVariables:28}}});
  const ask=async gpu=>{const b={parameters:{requiredLimits:{}}};await roomForShaders(b,gpu);return b.parameters.requiredLimits.maxSampledTexturesPerShaderStage;};
  assert.equal(await ask(card(48)),32);assert.equal(await ask(card(17)),17);
  assert.equal(await ask(card(16)),undefined);assert.equal(await ask(card(0)),undefined);
  assert.equal(await ask({requestAdapter:async()=>{throw Error('no');}}),undefined);
  const b={parameters:{}};await roomForShaders(b,card(16));assert.deepEqual(b.parameters.requiredLimits,{maxInterStageShaderVariables:28});
  await roomForShaders({},null);
});
test('the older leaves blend only while the picture is not closed as a whole',async()=>{
  const {sealEdges,sealLeaves}=await import('../src/foliage.js');
  const a=sealEdges(new THREE.MeshBasicMaterial({alphaToCoverage:true}));assert.equal(a.blending,THREE.CustomBlending);
  sealLeaves(false);assert.equal(a.blending,THREE.NormalBlending);assert.equal(a.transparent,false);
  assert.equal(sealEdges(new THREE.MeshBasicMaterial()).blending,THREE.NormalBlending);
  sealLeaves(true);assert.equal(a.blending,THREE.CustomBlending);
});
