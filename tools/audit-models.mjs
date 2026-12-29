// Render the in-game meshes and materials on a consistent, neutral stage.
// node tools/audit-models.mjs [output] [--only=keep,archer] [--size=720] [--views=front,back,play]
// The registry is exposed to this local diagnostic page only.
import { readFile,writeFile,mkdir,readdir } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { browser } from './browser.mjs';
import { hostGame } from './serve.mjs';
const arg=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.split('=')[1];
const out=process.argv.slice(2).find(a=>!a.startsWith('--'))||'artifacts/fidelity';
const views=(arg('views')||'front,back,play').split(',');
const size=Math.round(Math.max(100,Math.min(4096,Number(arg('size')||720))));
const selected=(arg('only')||'').split(',').filter(Boolean);
const metricsOnly=process.argv.includes('--metrics');
const webgpu=process.argv.includes('--gpu');
await mkdir(out,{recursive:true});
const previous=new Set(process.argv.includes('--resume')?await readdir(out):[]);
const host=await hostGame({port:0}),b=await browser({webgpu}),page=await b.newPage();
const issues=[];
try{
  page.setDefaultTimeout(180000);
  page.on('pageerror',e=>{issues.push(e.message);console.error(e.message);});
  page.on('console',e=>{
    if(e.type()==='error')issues.push(e.text().slice(0,320));
    if(['warning','error'].includes(e.type()))console.log(e.text().slice(0,320));
  });
  await page.route('**/src/render-assets.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+
      '\nexport { models, props, units, carry, SPECS, UNIT_SPECS, PROP_SPECS, pending };'});
  });
  await page.route('**/audit-metrics.js',async route=>route.fulfill({
    contentType:'text/javascript',body:await readFile(new URL('./surface-metrics.mjs',import.meta.url),'utf8')}));
  await page.route(host.url+'/',async route=>{
    const response=await route.fetch();
    const html=(await response.text()).split('<body>')[0]+'<body></body></html>';
    await route.fulfill({response,body:html});
  });
  await page.goto(host.url+'/');
  const summary=await page.evaluate(async({selected,size,webgpu})=>{
    const T=await import('three');
    const A=await import('./src/render-assets.js');
    const {armour}=await import('./src/armour.js');
    const {fitPart}=await import('./src/precincts.js');
    const {BUILDINGS,UNITS}=await import('./src/defs.js');
    const {LANDMARKS}=await import('./src/civilizations.js');
    const {surfaceMetrics}=await import('./audit-metrics.js');
    const {masonryMaterial,waterworksMaterial}=await import('./src/building-detail.js');
    const {shelterBake}=await import('./src/occlusion.js');
    const {crafted}=await import('./src/crafted.js');
    const {default:craft}=await import('./assets/models/crafted.js');
    const {WEAPON_MESHES}=await import('./assets/models/weapons.js');
    const {weaponMesh}=await import('./src/unit-weapons.js');
    const {merge,buildingGeometry,palisadeCoreGeometry,palisadeArmGeometry}=await import('./src/render-models.js');
    const {hearth}=await import('./src/hearth.js');
    const kit=await import('./src/architecture.js');
    const r=new T.WebGPURenderer({forceWebGL:!webgpu,antialias:true});
    await r.init();
    if(webgpu&&!r.backend.isWebGPUBackend)throw Error('WebGPU unavailable, Chrome fell back to WebGL');
    r.setSize(size,size);document.body.replaceChildren(r.domElement);
    const everything=!selected.length;
    const include=(group,id)=>everything||selected.includes(group)||selected.includes(id)||selected.includes(group+'-'+id);
    let resolve;
    const unitsReady=new Promise(done=>resolve=done);
    const ok=await A.loadModels(undefined,null,r,resolve);
    if(!ok)throw Error('Missing core assets');
    const buildings=[...Object.keys(A.SPECS),...Object.keys(LANDMARKS)].filter(id=>include('buildings',id));
    const rec=new Map(buildings.map(type=>[type,{b:{type}}]));
    const siege=Object.keys((await import('./src/engines.js')).rigPlans);
    const engines=include('props','trebuchet')||siege.some(id=>include('units',id));
    await Promise.all([unitsReady,A.finishBuildings(rec,engines)]);
    await Promise.all([A.buildUnitLods(),A.buildPropLods()]);
    const start=performance.now();
    while(A.pending&&performance.now()-start<60000)await new Promise(r=>setTimeout(r,25));
    if(A.pending)throw Error('Buildings did not finish loading');
    const subjects=new Map(),reports={};
    const add=(group,id,entry)=>{
      if(!include(group,id))return;
      if(!entry)throw Error('No asset for '+id);
      const key=group+'-'+id;
      subjects.set(key,{...entry,group,id});
      const {geo,mat,lo,mid,parts,resolution}=entry;
      const width=resolution?.()||mat.map?.image?.width||0;
      const height=mat.map?.image?.height||width;
      const stats=surfaceMetrics(geo,width,height);
      const bounds=new T.Box3().setFromBufferAttribute(geo.attributes.position);
      reports[key]={...stats,group,id,material:mat.type,art:entry.art?.()||0,mips:mat.map?.mipmaps?.length||0,
        normal:entry.relief?.()||mat.normalMap?.image?.width||(mat.userData.workshop?width:0),
        aniso:mat.map?.anisotropy||(mat.userData.joinery?16:mat.userData.workshop?8:0),
        bounds:[bounds.min.toArray(),bounds.max.toArray()],
        mid:mid?(mid.index?.count||mid.attributes.position.count)/3:0,
        far:lo?(lo.index?.count||lo.attributes.position.count)/3:0};
      const variants={};
      for(const [name,g] of Object.entries({...entry.frames,mid,far:lo})){
        if(!g||g===geo)continue;
        const {triangles,flat,stretched,invalid}=surfaceMetrics(g,width,height);
        variants[name]={triangles,flat,stretched,invalid};
      }
      if(Object.keys(variants).length)reports[key].variants=variants;
      if(parts?.length)reports[key].parts=parts.map(p=>({name:p.node,...surfaceMetrics(p.geo,
        p.resolution?.()||p.mat?.[0]?.map?.image?.width||(p.mat?0:width))}));
    };
    const solid=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    for(const id of buildings){
      const m=A.getModel(id);
      if(!m)throw Error('Missing '+id);
      add('buildings',id,{geo:m.geo,mat:m.mat[0],parts:m.parts,mid:m.lods?.[1],lo:m.lods?.[2],
        resolution:id==='observatory'?m.parts[0].facadeResolution:m.resolution,art:m.art,relief:m.relief,distant:m.distant});
    }
    const masonry=masonryMaterial();
    function blocks(key,parts){
      const geo=merge(parts),a=geo.attributes;
      const mask=shelterBake(a.position.array,a.normal.array,Uint32Array.from({length:a.position.count},(_,i)=>i));
      geo.setAttribute('_shelter',new T.BufferAttribute(Float32Array.from(mask,x=>x/255),1));
      add('kit',key,{geo,mat:masonry});
    }
    for(const key of ['paving','frontage','gardenPot','shadeCanopy','finial']){
      if(include('kit',key))blocks(key,kit[key](false));
    }
    const works={...await import('./src/aqueduct-kit.js'),...await import('./src/cistern-kit.js')},{clad}=await import('./src/render-waterworks.js'),bricks=waterworksMaterial();
    for(const key of ['pier','richPier','span','arch1','arch2','crown','beam','stopEnd','gate','inlet','wellLift','tankLift','intake','tap','cistern','fount','wheel','drum','jar']){
      if(include('kit',key))add('kit',key,{geo:clad(works[key](false)),lo:clad(works[key](true)),mat:bricks});
    }
    for(const id of ['goatfarm','canal']){
      if(!A.models[id])add('buildings',id,{geo:buildingGeometry(id,0),mat:solid});
    }
    const core=A.structure('core'),arm=A.structure('arm');
    add('buildings','palisade',{...core,geo:core?.geo||palisadeCoreGeometry(),mat:core?.mat||solid,
      parts:[0,1,2,3].map(i=>{
        const geo=arm?.geo||palisadeArmGeometry();
        const lods=[geo,arm?.mid||geo,arm?.lo||geo].map(g=>g.clone().rotateY(i*Math.PI/2));
        return {node:'rail',geo:lods[0],lods,pivot:new T.Vector3()};
      })});
    for(const id of Object.keys(UNITS)){await A.wantUnit(id);if(!A.getUnitModel(id))throw Error('No unit for '+id);}
    const {snapshot}=await import('./src/engine-parts.js');
    for(const [id,m] of Object.entries(A.units)){
      if(!include('units',id))continue;
      if(m.gear){
        const frames={attack:snapshot(m.gear,0,.209,0,1),walk:snapshot(m.gear,0,-1,-.632)};
        add('units',id,{geo:m.frames.idle,mat:m.mat[0],mid:m.mid.idle,lo:m.lo.idle,distant:m.distant[0],
          resolution:m.resolution,art:m.art,relief:m.relief,frames,attack:['attack'],walk:['idle','walk']});
        continue;
      }
      add('units',id,{geo:m.frames.idle,mat:armour(m.mat[0]),lo:m.lo?.idle,distant:m.mat[0],frames:m.frames,attack:m.attack,walk:m.walk});
    }
    for(const [id,m] of Object.entries(A.props)){
      if(id!=='orenode')add('props',id,m);
    }
    for(const [id,m] of Object.entries(A.carry))add('cargo',id,m);
    for(const id of Object.keys(craft))if(!id.endsWith('Far')&&include('crafted',id)){
      add('crafted',id,{geo:crafted(id),lo:craft[id+'Far']?crafted(id+'Far'):null,mat:solid});
    }
    const forge=(await import('./src/forge.js')).forgeMeshes();
    const {workshopMaterial,tileResolution,reliefResolution}=await import('./src/render-workshop.js');
    const {surfaceResolution}=await import('./src/render-surfaces.js');
    for(const id of Object.keys(forge||WEAPON_MESHES))if(include('weapons',id)){
      if(forge){
        const mat=workshopMaterial({decorated:true,outdoors:false});
        add('weapons',id,{geo:forge[id],mat,resolution:surfaceResolution,art:tileResolution,relief:reliefResolution});
        continue;
      }
      const geo=weaponMesh(id);
      if(geo.attributes._wcol){
        const w=geo.attributes._wcol,col=new Float32Array(w.count*3);
        for(let i=0;i<w.count;i++)col.set([w.getX(i),w.getY(i),w.getZ(i)],i*3);
        geo.setAttribute('color',new T.BufferAttribute(col,3));
      }
      add('weapons',id,{geo,mat:solid});
    }
    const pit=hearth().mesh;
    add('props','hearth',{geo:pit.geometry,mat:pit.material});
    if(everything){
      const aliases={ark:'buildings-arkkeep',road:'kit-paving',aqueduct:'kit-span',reservoir:'kit-cistern',
        bridge:'props-bridge',trebuchet:'props-trebuchet'};
      for(const id of Object.keys(BUILDINGS))if(!subjects.has('buildings-'+id)&&!subjects.has(aliases[id]))throw Error('Missing building '+id);
    }
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.005,200);
    scene.background=new T.Color(0xdac6a6);
    const key=new T.DirectionalLight(0xffefd7,2.13);key.position.set(3.1,5,4);
    const edge=new T.DirectionalLight(0xffdda8,.85);edge.position.set(-5,2,-3);
    scene.add(new T.HemisphereLight(0xfff7f0,0xddb785,1.77),key,edge);
    const item=new T.Group();scene.add(item);
    const box=new T.Box3(),centre=new T.Vector3(),extent=new T.Vector3();
    const pos=new T.Vector3();
    let side=size;
    window.releaseAudit=name=>{
      // Discard the diagnostic draw's GPU allocations between models. The
      // complete catalogue can be larger than an integrated GPU's budget.
      const m=subjects.get(name);
      for(const geo of [m.geo,m.lo,m.mid])geo?.dispose();
      for(const mat of [m.mat,m.distant].flat()){
        mat?.map?.dispose();mat?.normalMap?.dispose();mat?.dispose();
      }
    };
    const target=webgpu?new T.RenderTarget(size,size,{samples:4}):null;
    const canvas=webgpu?document.createElement('canvas'):r.domElement;
    if(target)target.texture.colorSpace=T.SRGBColorSpace;
    window.renderAudit=async(name,view)=>{
      const m=subjects.get(name),play=view==='play',far=view==='far';
      const n=play||far?Math.min(size,220):size;
      if(n!==side){r.setSize(n,n);target?.setSize(n,n);side=n;}
      // Exact poses can be selected with --views=front-attack0,back-winch3.
      const [angleName,...key]=view.split('-');
      const pose=key.join('-');
      if(pose&&!m.frames?.[pose])return null;
      view=angleName;
      const frame=pose||m.frames&&(view==='attack'?m.attack?.[Math.floor(m.attack.length*.62)]:view==='walk'?m.walk?.[1]:null);
      const geo=m.frames?.[frame]||((play||far)&&m.lo?(far?m.lo:m.mid||m.lo):m.geo);
      const mat=((far||play&&!m.mid)&&m.distant)?m.distant:m.mat;
      item.clear();
      const figure=new T.Mesh(geo,mat);
      figure.rotation.y=geo.userData.turn||0;
      item.add(figure);
      for(const p of m.parts||[]){
        if(far&&p.combinedFar)continue;
        const part=new T.Mesh((play?p.lods?.[1]:far?p.lods?.[2]:null)||p.geo,(far&&p.farMat?.[0])||p.mat?.[0]||mat);
        item.add(fitPart(part,p));
      }
      box.setFromObject(item,true);
      box.getCenter(centre);box.getSize(extent);
      const unit=m.group==='units',profile=unit&&['camelknight','horsearcher','warelephant','ram','catapult','siegetower','trebuchet','trebuchet@packed'].includes(m.id);
      // Prepared soldiers face +X with their right hand towards +Z.
      // Keep the oblique front/back views as well as straight elevations.
      const elevation=unit?{square:Math.PI/2,left:Math.PI,right:0,rear:-Math.PI/2}[view]:undefined;
      const angle=elevation??((view==='square'?0:unit?(profile?.44:1.04):.48)+(view==='back'?Math.PI:0));
      const tilt=view==='roof'?1.145:play||far?.88:unit?.115:view==='back'?.55:.335;
      const eye=new T.Vector3(Math.cos(tilt)*Math.sin(angle),Math.sin(tilt),Math.cos(tilt)*Math.cos(angle));
      camera.position.copy(centre).addScaledVector(eye,1);
      camera.lookAt(centre);camera.updateMatrixWorld();
      const rot=camera.quaternion.clone().invert();
      const f=1/Math.tan(camera.fov*Math.PI/360);
      let dist=0;
      item.traverse(o=>{
        if(!o.geometry)return;
        const attr=o.geometry.attributes.position,ix=o.geometry.index;
        for(let i=0;i<(ix?.count||attr.count);i++){
          pos.fromBufferAttribute(attr,ix?ix.getX(i):i).applyMatrix4(o.matrixWorld).sub(centre).applyQuaternion(rot);
          dist=Math.max(dist,Math.max(Math.abs(pos.x),Math.abs(pos.y))*f*1.096+pos.z);
        }
      });
      camera.position.copy(centre).addScaledVector(eye,dist*(view==='detail'?.55:play?1.43:far?2.45:1));
      camera.lookAt(centre);camera.updateMatrixWorld();
      r.setRenderTarget(target);r.render(scene,camera);
      if(webgpu){
        const px=await r.readRenderTargetPixelsAsync(target,0,0,n,n);
        canvas.width=n;canvas.height=n;
        const ctx=canvas.getContext('2d'),image=ctx.createImageData(n,n);
        // WebGPU rows are padded to 256-byte alignment on readback.
        const stride=px.length/n;
        for(let y=0;y<n;y++)image.data.set(px.subarray(y*stride,y*stride+4*n),y*n*4);
        ctx.putImageData(image,0,0);
      }
      return canvas.toDataURL('image/webp',.965).split(',')[1];
    };
    return reports;
  },{selected,size,webgpu});
  await writeFile(join(out,'audit.json'),JSON.stringify(summary,null,2));
  const names=Object.keys(summary);
  console.log('Audited',names.length,'models');
  assert.ok(names.length,'No models selected');
  for(const name of names){
    const m=summary[name];
    assert.equal(m.invalid,0,name);
    for(const p of m.parts||[])assert.equal(p.invalid,0,name+'/'+p.name);
    for(const [tag,v] of Object.entries(m.variants||{}))assert.equal(v.invalid,0,name+'/'+tag);
  }
  if(!metricsOnly)for(const name of names){
    for(const view of views){
      if(previous.has(name+'-'+view+'.webp'))continue;
      if(['attack','walk'].includes(view)&&!name.startsWith('units-'))continue;
      const data=await page.evaluate(([key,angle])=>window.renderAudit(key,angle),[name,view]);
      if(data)await writeFile(join(out,name+'-'+view+'.webp'),Buffer.from(data,'base64'));
    }
    await page.evaluate(name=>window.releaseAudit(name),name);
    console.log(name);
  }
  assert.deepEqual(issues,[]);
}finally{
  await b.close();await host.close();
}
