// Bake transparent HUD miniatures from the in-game models. Run from the
// source checkout with Node and Chrome/Chromium, no external art service.
import { mkdir, writeFile } from 'node:fs/promises';
import { strict as assert } from 'node:assert';
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
import sharp from 'sharp';

const views={
  madrasa:[.33,.58],
  bazaar:[.48,.46],
  goatfarm:[.52,.507],
  stockpile:[.42,.62],
  granary:[.4,.52],
  observatory:[.49,.77],
  chaikhana:[.52,.47],
  ulughbeg:[.50,.69],
  sultanhan:[.37,.52],
  mausoleum:[.47,.38],
  cathedral:[.46,.5],
  university:[.4,.56],
  barracks:[.42,.56],
  tannery:[.46,.6],
  camelyard:[.4,.6],
  armoury:[.44,.56],
  keep:[.42,.5],
  keep2:[.42,.5],
  arkkeep:[.4,.62],
};
const types=process.argv.length>2?process.argv.slice(2):Object.keys(views);
for(const type of types)assert.ok(Object.hasOwn(views,type));
const destination=new URL('../assets/icons/architecture/',import.meta.url);
await mkdir(destination,{recursive:true});
const host=await hostGame({port:0}),b=await browser();
try{
  const {page,errors}=await testPage(await b.newContext(),host.url,{fast:false});
  await page.waitForFunction(async()=> (await import('./src/render-assets.js')).modelsReady(),null,{timeout:120000});
  await page.evaluate(async types=>{
    const A=await import('./src/render-assets.js'),T=await import('three');
    const {fitPart}=await import('./src/precincts.js');
    await A.finishBuildings(types.map(type=>({b:{type}})),false);
    const {herd,coats,yard}=await import('./src/herd.js'); // the farm's goats are drawn by the game, not by the building
    if(types.includes('goatfarm'))while(!['nanny','billy'].every(k=>{A.wantUnit(k);return A.getUnitModel(k);}))await new Promise(r=>setTimeout(r,200));
    const {YARDS,RISE,shareOf,layOut}=await import('./src/stores.js'); // so are the goods in store: here a few of each
    if(types.some(k=>YARDS[k]))while(!A.getStored('fish'))await new Promise(r=>setTimeout(r,200));
    const renderer=new T.WebGPURenderer({alpha:true,antialias:true,forceWebGL:true});
    await renderer.init();
    renderer.setSize(1024,1024);
    renderer.setClearColor(0,0);
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    window.portrait=(type,yaw,pitch)=>{
      const scene=new T.Scene(),md=A.getModel(type);
      const body=new T.Mesh(md.geo,md.mat[0]);
      scene.add(body);
      for(const sp of md.parts){
        const m=new T.Mesh(sp.geo,sp.mat?.[0]||md.mat[0]);
        fitPart(m,sp);
        body.add(m);
      }
      if(type==='goatfarm')herd.forEach((g,i)=>{
        const [kind,coat]=coats[i],u=A.getUnitModel(kind),m=new T.Mesh(u.frames[g.drink?'sip2':i%2?'lower2':'idle']||u.frames.idle,u.mat[coat]);
        m.position.set(g.x,yard,g.z);m.rotation.y=g.yaw-Math.PI/2;m.scale.setScalar(g.size);body.add(m);
      });
      if(YARDS[type]){
        const {pads,floor}=YARDS[type],share=shareOf(type,{wood:80,stone:60,iron:30,wheat:30,flour:20,tea:20,leather:30,bread:60,dates:40,cheese:40,fish:30});
        for(const [good,bay,layer] of layOut(type,share)){
          const g=A.getStored(good),m=new T.Mesh(g.geo,g.mat);
          m.position.set(pads[bay][0],floor+layer*RISE[good],pads[bay][1]);m.rotation.y=layer%2*Math.PI/2;body.add(m);
        }
      }
      const target=new T.Vector3(0,md.height*.47,0);
      const camera=new T.OrthographicCamera(-1,1,1,-1,.1,80);
      camera.position.set(26*Math.cos(pitch)*Math.sin(yaw),26*Math.sin(pitch),
        26*Math.cos(pitch)*Math.cos(yaw)).add(target);
      camera.lookAt(target);
      camera.updateMatrixWorld(true);
      body.updateMatrixWorld(true);
      const bounds=new T.Box3(),v=new T.Vector3();
      body.traverse(m=>{
        m.castShadow=!m.material.transparent;m.receiveShadow=true;
        const p=m.geometry.attributes.position;
        for(let i=0;i<p.count;i++){
          v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
          bounds.expandByPoint(v);
        }
      });
      const center=bounds.getCenter(new T.Vector3()),extent=bounds.getSize(new T.Vector3());
      const radius=.518*Math.max(extent.x,extent.y);
      camera.left=center.x-radius;camera.right=center.x+radius;
      camera.top=center.y+radius;camera.bottom=center.y-radius;
      camera.updateProjectionMatrix();
      const key=new T.DirectionalLight(0xffefd6,3.55);
      key.position.set(-5.3,9.5,6.6);
      key.castShadow=true;key.shadow.mapSize.set(2048,2048);
      Object.assign(key.shadow.camera,{left:-6,right:6,top:7,bottom:-5,near:.1,far:31});
      key.shadow.camera.updateProjectionMatrix();
      key.shadow.normalBias=.012;
      const rim=new T.DirectionalLight(0xffddaa,2.1);
      rim.position.set(4,4,-3);
      scene.add(key,rim,new T.HemisphereLight(0xfffdf1,0xc0ad98,2.17));
      renderer.render(scene,camera);
      const image=renderer.domElement.toDataURL('image/png').split(',')[1];
      key.shadow.dispose();
      return image;
    };
  },types);
  for(const type of types){
    const data=await page.evaluate(args=>portrait(...args),[type,...views[type]]);
    const png=sharp(Buffer.from(data,'base64'));
    const img=await png.resize(256,256).webp({quality:96,alphaQuality:100,smartSubsample:true}).toBuffer();
    const meta=await sharp(img).metadata();
    assert.ok(meta.hasAlpha);
    const alpha=await sharp(img).extractChannel('alpha').raw().toBuffer();
    assert.ok(alpha.filter(v=>v>128).length>13000);
    assert.ok(!alpha[0]&&!alpha.at(-1));
    await writeFile(new URL(type+'.webp',destination),img);
    console.log(type,img.length);
  }
  assert.deepEqual(errors,[]);
}finally{
  await b.close();await host.close();
}
