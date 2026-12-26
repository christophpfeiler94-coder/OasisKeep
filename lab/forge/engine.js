import {buildScene,buildTree,packTriangles,lightMapTexels,underFloor,FIELD,EXTRA} from './scene.js';
import * as G from './shaders.js';
import {makeSky} from './sky.js';
const {LM,GLM}=G,C=()=>GPUBufferUsage,X=()=>GPUTextureUsage;
const sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{const l=Math.hypot(...a);return a.map(x=>x/l);};
export const wait=ms=>new Promise(r=>setTimeout(r,ms));

export async function createLab(canvas,note=()=>{},opt={}){
  const adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'});if(!adapter)throw Error('no-webgpu');
  const L=adapter.limits,device=await adapter.requestDevice({requiredLimits:{maxStorageBufferBindingSize:Math.min(L.maxStorageBufferBindingSize,1<<28),maxBufferSize:Math.min(L.maxBufferSize,1<<28)}});
  const errors=[];device.onuncapturederror=e=>{errors.push(e.error.message);console.error(e.error.message);};
  const Q=device.queue,context=opt.offscreen?null:canvas.getContext('webgpu'),format=opt.offscreen?'rgba8unorm':navigator.gpu.getPreferredCanvasFormat();context?.configure({device,format,alphaMode:'opaque'});
  const buffer=(data,usage)=>{const b=device.createBuffer({size:Math.max(16,typeof data==='number'?data:data.byteLength),usage:usage|C().COPY_DST});if(typeof data!=='number')Q.writeBuffer(b,0,data);return b;};

  note('Loading the forge',.02);
  const file=await(await fetch('data/forge.json')).json(),names=[...file[0].layers,1000,90,88,58,58]   // sand, stones, palm bark, fronds, dry grass
    ;
  let done=0;const image=async n=>{const r=await fetch('data/'+n+'.jpg'),b=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none'});note('Loading materials',.05+.45*++done/6);return b;};
  // the materials come as contact sheets: colour 4 x 4 at 1024, relief and roughness 8 across at 512
  const stack=async(files,size,across,srgb)=>{const mips=Math.log2(size)+1|0,t=device.createTexture({size:[size,size,names.length],format:srgb?'rgba8unorm-srgb':'rgba8unorm',mipLevelCount:mips,usage:X().TEXTURE_BINDING|X().COPY_DST|X().RENDER_ATTACHMENT}),got=await Promise.all(files.map(image)),tiles=[...new Set(names)],per=across===4?16:64;
    names.forEach((n,i)=>{const k=tiles.indexOf(n),q=k%per;Q.copyExternalImageToTexture({source:got[Math.floor(k/per)],origin:[q%across*size,Math.floor(q/across)*size]},{texture:t,origin:[0,0,i]},[size,size]);});shrink(t,mips,names.length);return t;};
  const mipCode=device.createShaderModule({code:`@group(0) @binding(0) var t:texture_2d<f32>; @group(0) @binding(1) var s:sampler; struct O{@builtin(position) p:vec4f,@location(0) u:vec2f}; @vertex fn vs(@builtin(vertex_index) i:u32)->O{let q=vec2f(f32((i<<1u)&2u),f32(i&2u));return O(vec4f(q.x*2.-1.,1.-q.y*2.,0.,1.),q);} @fragment fn fs(o:O)->@location(0) vec4f{return textureSampleLevel(t,s,o.u,0.);}`}),mipPipes={};
  const linear=device.createSampler({magFilter:'linear',minFilter:'linear',mipmapFilter:'linear'}),repeat=device.createSampler({magFilter:'linear',minFilter:'linear',mipmapFilter:'linear',addressModeU:'repeat',addressModeV:'repeat'});
  function shrink(t,mips,layers){const p=mipPipes[t.format]||=device.createRenderPipeline({layout:'auto',vertex:{module:mipCode},fragment:{module:mipCode,targets:[{format:t.format}]}}),e=device.createCommandEncoder();
    for(let l=0;l<layers;l++)for(let m=1;m<mips;m++){const one=(k)=>t.createView({dimension:'2d',baseMipLevel:k,mipLevelCount:1,baseArrayLayer:l,arrayLayerCount:1}),r=e.beginRenderPass({colorAttachments:[{view:one(m),loadOp:'clear',storeOp:'store'}]});r.setPipeline(p);r.setBindGroup(0,device.createBindGroup({layout:p.getBindGroupLayout(0),entries:[{binding:0,resource:one(m-1)},{binding:1,resource:linear}]}));r.draw(3);r.end();}Q.submit([e.finish()]);}
  const single=async(name,srgb)=>{const b=await image(name),m=Math.log2(b.width)+1|0,t=device.createTexture({size:[b.width,b.height],format:srgb?'rgba8unorm-srgb':'rgba8unorm',mipLevelCount:m,usage:X().TEXTURE_BINDING|X().COPY_DST|X().RENDER_ATTACHMENT});Q.copyExternalImageToTexture({source:b},{texture:t},[b.width,b.height]);shrink(t,m,1);return t;};
  const [colours,reliefs,sheet,wear]=await Promise.all([stack(['colour0','colour1','colour2'],1024,4,true),stack(['relief'],512,8,false),single('sheet',true),opt.bare?device.createTexture({size:[1,1],format:'rgba8unorm',usage:X().TEXTURE_BINDING}):single('wear',false)]);

  note('Laying out the yard',.55);await wait(0);const S=buildScene(file);
  note('Sorting '+Math.round(S.m.length/1000)+',000 triangles for the light',.62);await wait(20);const tree=buildTree(S.p,S.i);
  note('Preparing the light map',.85);await wait(20);const T=packTriangles(S,tree.order),M=lightMapTexels(S,T.where,LM);
  // the light map's work list: the forge's own texels, then the yard's
  const list=[],chart=new Uint32Array(LM*LM);for(let k=0;k<LM*LM;k++)if(M.id[k]>=0){chart[k]=M.chart[k];list.push(k,M.id[k],(Math.round(M.bu[k]*65535)|Math.round(M.bv[k]*65535)<<16)>>>0,M.chart[k]);}
  const forgeTexels=list.length/4;
  {const n=360,where=new Map();S.m.forEach((m,o)=>{if(o>=S.forge&&m===S.base+EXTRA.sand&&S.uv[2*S.i[3*o]]>=0)where.set(o,T.where[o]);});
    let order=[...where.keys()],at=0;const inner=(i,j)=>underFloor(((i+.5)/n*2-1)*FIELD,((j+.5)/n*2-1)*FIELD),cell=new Int32Array(n*n).fill(-1);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++)if(!inner(i,j)){cell[j*n+i]=order[at];at+=2;}
    for(let y=0;y<GLM;y++)for(let x=0;x<GLM;x++){const u=(x+.5)/GLM*n,v=(y+.5)/GLM*n,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,c=cell[j*n+i];if(c<0)continue;
      // the two halves of a square: (a, down, right) and (right, down, corner)
      const low=a+b<=1,t=where.get(low?c:c+1),p=low?b:1-a,q=low?a:a+b-1;list.push(LM*LM+y*GLM+x,t,(Math.round(Math.min(1,Math.max(0,p))*65535)|Math.round(Math.min(1,Math.max(0,q))*65535)<<16)>>>0,1);}}
  const listed=Uint32Array.from(list),texels=listed.length/4;
  {// a fixed shuffle, so that a part of the list is spread over the whole map
    let s=1;const r=()=>(s=Math.imul(s,48271)%2147483647,(s<0?s+2147483647:s)/2147483647);for(let i=texels-1;i>0;i--){const j=Math.floor(r()*(i+1));for(let k=0;k<4;k++){const t=listed[4*i+k];listed[4*i+k]=listed[4*j+k];listed[4*j+k]=t;}}}
  const mats=new Float32Array(8*names.length),set=(i,tint,flat,rough,metal,thin,kind)=>mats.set([...tint,flat,rough,metal,thin,kind],8*i);
  file[0].layers.forEach((l,i)=>{const metal=[2,32,56,91,99,100].includes(l)?1:0;set(i,l===85?[.95,.90,.86]:[1,1,1],0,1,metal,l===69?.42:0,l===96||l===101?2:l===41?3:0);if(l===96)mats[8*i+5]=1;if(l===99||l===100||l===32)mats[8*i+4]=.8;});
  set(S.base,[1.0,.90,.80],0,1,0,0,1);set(S.base+1,[.95,.86,.74],0,1,0,0,0);set(S.base+2,[.46,.44,.41],0,1,0,0,0);set(S.base+3,[.105,.135,.040],1,1,0,.38,4);set(S.base+4,[.40,.29,.14],1,1,0,.25,5);
  {const i=file[0].layers.indexOf(41);mats[8*i]=mats[8*i+1]=mats[8*i+2]=.35;mats[8*i+4]=.25;}
  const lights=S.lights.map(([o,w])=>[T.where[o],w]);let total=lights.reduce((a,b)=>a+b[1],0),run=0;const lamps=new Float32Array(4*lights.length);
  lights.forEach(([t,w],i)=>{run+=w/total;const e=T.tri.subarray(12*t+4,12*t+7),f=T.tri.subarray(12*t+8,12*t+11);lamps.set([t,i===lights.length-1?1:run,Math.hypot(...cross(e,f))/2,0],4*i);});

  const U=C().UNIFORM,ST=C().STORAGE,view=new Float32Array(92),viewB=buffer(view,U),skyT=device.createTexture({size:[256,96],format:'rgba16float',usage:X().TEXTURE_BINDING|X().COPY_DST}),
    baked=device.createTexture({size:[LM,LM,2],format:'rgba16float',usage:X().TEXTURE_BINDING|X().STORAGE_BINDING}),sumB=buffer(new Float32Array(4*(LM*LM+GLM*GLM)).fill(-1),ST|C().COPY_SRC),listB=buffer(listed,ST),chartB=buffer(chart,ST),jobB=buffer(16,U),s0=buffer(new Uint32Array([LM,0,0,1]),U),s1=buffer(new Uint32Array([GLM,1,LM*LM,1]),U);
  const V=GPUShaderStage.COMPUTE|GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,ro={type:'read-only-storage'};
  const scene0=device.createBindGroupLayout({entries:[{binding:0,visibility:V,buffer:{}},...[1,2,3,4,5].map(b=>({binding:b,visibility:V,buffer:ro})),...[6,7].map(b=>({binding:b,visibility:V,texture:{viewDimension:'2d-array'}})),...[8,9,10].map(b=>({binding:b,visibility:V,texture:{}})),...[11,12].map(b=>({binding:b,visibility:V,sampler:{}})),{binding:13,visibility:V,texture:{viewDimension:'2d-array'}}]});
  const triB=buffer(T.tri,ST),sceneG=device.createBindGroup({layout:scene0,entries:[viewB,buffer(tree.nodes,ST),triB,buffer(T.att,ST),buffer(mats,ST),buffer(lamps,ST)].map((b,i)=>({binding:i,resource:{buffer:b}})).concat([colours.createView(),reliefs.createView(),sheet.createView(),wear.createView(),skyT.createView(),repeat,device.createSampler({magFilter:'linear',minFilter:'linear',mipmapFilter:'linear'}),baked.createView()].map((r,i)=>({binding:i+6,resource:r})))});
  note('Compiling the light',.92);await wait(20);
  const lay=(...e)=>device.createBindGroupLayout({entries:e.map((x,i)=>({binding:i,visibility:GPUShaderStage.COMPUTE,...x}))}),group=(l,...r)=>device.createBindGroup({layout:l,entries:r.map((x,i)=>({binding:i,resource:x instanceof GPUBuffer?{buffer:x}:x}))});
  const st=(format,viewDimension='2d')=>({storageTexture:{access:'write-only',format,viewDimension}}),rw={buffer:{type:'storage'}},rd={buffer:ro},un={buffer:{}},tx={texture:{}};
  const compute=(code,layouts,entryPoint='main')=>device.createComputePipelineAsync({layout:device.createPipelineLayout({bindGroupLayouts:layouts}),compute:{module:device.createShaderModule({code}),entryPoint}});
  const l1=lay({texture:{sampleType:'uint'}},st('rgba16float'),st('r32float'),tx,{texture:{sampleType:'unfilterable-float'}}),lm=lay({texture:{sampleType:'uint'}},st('rgba16float'),st('r32float')),lt=lay(un,tx,{texture:{sampleType:'unfilterable-float'}},tx,{sampler:{}},st('rgba16float')),lb=lay(rd,rw,un),ls=lay(rd,rd,st('rgba16float','2d-array'),un),lp=lay(rw,un),lg=lay(tx,tx,{sampler:{}},st('rgba16float')),lc=lay(tx,tx,rd,un,st('rgba16float'));
  const rasterM=device.createShaderModule({code:G.raster}),picM=device.createShaderModule({code:G.picture});
  const [pRaster,pMist,pLive,pTaa,pBounce,pSmooth,pPath,pWear,pPic,pG0,pG1,pG2,pC0,pC1]=await Promise.all([
    device.createRenderPipelineAsync({layout:device.createPipelineLayout({bindGroupLayouts:[scene0]}),vertex:{module:rasterM},fragment:{module:rasterM,targets:[{format:'r32uint'}]},primitive:{topology:'triangle-list'},depthStencil:{format:'depth32float',depthCompare:'greater',depthWriteEnabled:true}}),
    compute(G.mist,[scene0,lm]),compute(G.live,[scene0,l1]),compute(G.taa,[lt]),compute(G.bounce,[scene0,lb]),compute(G.smooth,[ls]),compute(G.paths,[scene0,lp]),opt.bare?compute(G.wearing,[scene0,lb]):null,
    device.createRenderPipelineAsync({layout:'auto',vertex:{module:picM},fragment:{module:picM,targets:[{format}]}}),compute(G.glare,[lg],'first'),compute(G.glare,[lg],'down'),compute(G.glare,[lg],'up'),compute(G.clean,[lc],'first'),compute(G.clean,[lc])]);
  const smoothG=[group(ls,sumB,chartB,baked.createView({dimension:'2d-array'}),s0),group(ls,sumB,chartB,baked.createView({dimension:'2d-array'}),s1)],bounceG=group(lb,listB,sumB,jobB);

  const lab={device,S,errors,texels,forgeTexels,triangles:S.m.length,spp:0,rounds:0,
    cam:{target:[0,1,0],yaw:.45,pitch:.2,dist:10,fov:36,eye:null},sun:{height:8,azimuth:300},heat:1,exposure:0,aperture:.012,focus:null,
    on:{bounce:true,air:true,wear:true,materials:true,camera:true},time:0};
  let W=0,H=0,R=null,flip=0,fresh=true,oldVP=null,oldKey='',seed=1,rows=64,begun=false,E=1;const areaB=buffer(16,U),stepB=[0,1,2,3,4].map(()=>buffer(16,U)),lookB=buffer(48,U);
  lab.resize=(w,h)=>{if(w===W&&h===H)return;W=w;H=h;canvas.width=w;canvas.height=h;R?.all.forEach(t=>t.destroy());const all=[],t=(format,usage,s=1)=>{const x=device.createTexture({size:[Math.max(1,Math.ceil(w/s)),Math.max(1,Math.ceil(h/s))],format,usage});all.push(x);return x;},TB=X().TEXTURE_BINDING,SB=X().STORAGE_BINDING,RA=X().RENDER_ATTACHMENT;
    const ids=t('r32uint',TB|RA),z=t('depth32float',RA),now=t('rgba16float',TB|SB),dist=t('r32float',TB|SB),mist=t('rgba16float',TB|SB,2),mistAt=t('r32float',TB|SB,2),hist=[t('rgba16float',TB|SB),t('rgba16float',TB|SB)],film=buffer(16*w*h,ST),c0=t('rgba16float',TB|SB),c1=t('rgba16float',TB|SB);all.push(film);
    const n=7,d=Array.from({length:n},(_,i)=>t('rgba16float',TB|SB,2**(i+1))),u=Array.from({length:n-1},(_,i)=>t('rgba16float',TB|SB,2**(i+1)));
    R={all,page:t(format,RA|X().COPY_SRC),ids,z,film,gMist:group(lm,ids.createView(),mist.createView(),mistAt.createView()),gLive:group(l1,ids.createView(),now.createView(),dist.createView(),mist.createView(),mistAt.createView()),gTaa:[0,1].map(k=>group(lt,viewB,now.createView(),dist.createView(),hist[1-k].createView(),linear,hist[k].createView())),gPath:group(lp,film,areaB),
      glare:[0,1].map(k=>{const v=x=>x.createView(),steps=[[pG0,group(lg,v(hist[k]),v(hist[k]),linear,v(d[0])),d[0]]];for(let i=1;i<n;i++)steps.push([pG1,group(lg,v(d[i-1]),v(d[i-1]),linear,v(d[i])),d[i]]);for(let i=n-2;i>=0;i--)steps.push([pG2,group(lg,v(i===n-2?d[n-1]:u[i+1]),v(d[i]),linear,v(u[i])),u[i]]);return steps;}),
      clean:[0,1].map(k=>[0,1,2,3,4].map(i=>group(lc,hist[k].createView(),(i%2?c0:c1).createView(),film,stepB[i],(i%2?c1:c0).createView()))),
      gPic:[0,1].map(k=>device.createBindGroup({layout:pPic.getBindGroupLayout(0),entries:[hist[k].createView(),u[0].createView(),linear,c0.createView(),{buffer:lookB}].map((r,i)=>({binding:i,resource:r}))}))};
    fresh=true;lab.spp=0;oldKey='';};
  lab.eye=()=>{const c=lab.cam;if(c.eye)return c.eye;const p=Math.cos(c.pitch);return [c.target[0]+c.dist*p*Math.sin(c.yaw),c.target[1]+c.dist*Math.sin(c.pitch),c.target[2]+c.dist*p*Math.cos(c.yaw)];};
  lab.light=()=>{const s=lab.sun,k=makeSky(s.height*Math.PI/180,s.azimuth*Math.PI/180,1);Q.writeTexture({texture:skyT},k.data,{bytesPerRow:k.W*8},[k.W,k.H]);lab.air_=k;lab.rounds=Math.min(lab.rounds,3);
    const l=.30*(k.E[0]*.3+k.E[1]*.6+k.E[2]*.1)*(.18+Math.max(0,k.sun[1]))/3.14+ .2126*k.mean[0]+.7152*k.mean[1]+.0722*k.mean[2];E=.36/Math.max(l,.004)**.88;lab.fireScale=.60/E;oldKey='';};
  function aim(jitter){
    const c=lab.cam,eye=lab.eye(),f=unit(c.eye?c.dir:sub(c.target,eye)),r=unit(cross(f,[0,1,0])),u=cross(r,f),ty=Math.tan(c.fov*Math.PI/360),tx_=ty*W/H,k=lab.air_,o=lab.on;
    const near=.04,j=jitter?[halton(seed,2)-.5,halton(seed,3)-.5]:[0,0];
    // reversed depth without a far end; the half-pixel shift matches the rays
    const P=[1/tx_,0,0,0, 0,1/ty,0,0, 2*j[0]/W,-2*j[1]/H,0,-1, 0,0,near,0],Vw=[r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-dot(r,eye),-dot(u,eye),dot(f,eye),1],mul=(a,b)=>{const m=[];for(let i=0;i<4;i++)for(let q=0;q<4;q++)m.push(a[q]*b[4*i]+a[4+q]*b[4*i+1]+a[8+q]*b[4*i+2]+a[12+q]*b[4*i+3]);return m;};
    const vp=mul(P,Vw),P0=[...P];P0[8]=P0[9]=0;const plain=mul(P0,Vw);
    const key=JSON.stringify([eye,f,c.fov,W,H,lab.sun,o,lab.heat,lab.aperture,lab.focus]),still=key===oldKey;if(!still){begun=false;lab.spp=0;}oldKey=key;
    const focus=lab.focus||c.dist;
    view.set([...eye,o.camera?lab.aperture:0,...r.map(x=>x*tx_),focus,...u.map(x=>x*ty),lab.time,...f,seed,W,H,2*ty/H,seed*13.7%16777,...k.sun,Math.cos(.0048),...k.E,lab.heat*lab.fireScale*23,.014,.020,.00042,6.5,o.bounce?1:0,o.wear?1:0,o.materials?1:0,o.air?1:0,...j,still?1:0,oldVP&&!fresh?1:0,...vp,...(oldVP||plain),0,0,0,S.base,...k.sh.flatMap(x=>[...x,0])]);
    Q.writeBuffer(viewB,0,view);oldVP=plain;seed++;return still;}
  const halton=(i,b)=>{let f=1,r=0;i=i%1024+1;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b);}return r;};
  const groups=(p,x,y)=>p.dispatchWorkgroups(Math.ceil(x/8),Math.ceil(y/8));
  function gather(e,part){ // a share of the light map
    const stride=part,count=Math.ceil(texels/stride);Q.writeBuffer(jobB,0,new Uint32Array([seed%stride,texels]));Q.writeBuffer(jobB,8,new Float32Array([1-1/Math.min(lab.rounds/part+1,160)]));Q.writeBuffer(jobB,12,new Uint32Array([stride]));
    let p=e.beginComputePass();p.setPipeline(pBounce);p.setBindGroup(0,sceneG);p.setBindGroup(1,bounceG);p.dispatchWorkgroups(Math.min(65535,Math.ceil(count/64)));p.end();
    p=e.beginComputePass();p.setPipeline(pSmooth);for(const g of smoothG){p.setBindGroup(0,g);p.dispatchWorkgroups(LM/8,LM/8);}p.end();lab.rounds++;}
  function shade(e){
    const r=e.beginRenderPass({colorAttachments:[{view:R.ids.createView(),loadOp:'clear',storeOp:'store'}],depthStencilAttachment:{view:R.z.createView(),depthClearValue:0,depthLoadOp:'clear',depthStoreOp:'discard'}});r.setPipeline(pRaster);r.setBindGroup(0,sceneG);r.draw(3*S.m.length);r.end();
    let p=e.beginComputePass();p.setBindGroup(0,sceneG);if(lab.on.air){p.setPipeline(pMist);p.setBindGroup(1,R.gMist);groups(p,W/2,H/2);}p.setPipeline(pLive);p.setBindGroup(1,R.gLive);groups(p,W,H);p.end();
    flip^=1;p=e.beginComputePass();p.setPipeline(pTaa);p.setBindGroup(0,R.gTaa[flip]);groups(p,W,H);p.end();fresh=false;}
  function show(e,share){
    const o=lab.on.camera;if(share>0){const n=Math.max(1,lab.spp),soft=Math.min(1,28/n);for(let i=0;i<5;i++)Q.writeBuffer(stepB[i],0,new Float32Array([i?2**(i-1):0,soft,Math.max(.02,2.4/Math.sqrt(n)*(i>1?.7**(i-1):1)),0]));
      const p=e.beginComputePass();for(let i=0;i<5;i++){p.setPipeline(i?pC1:pC0);p.setBindGroup(0,R.clean[flip][i]);groups(p,W,H);}p.end();}
    Q.writeBuffer(lookB,0,new Float32Array([W,H,share,E*2**lab.exposure,o?.055:0,o?.020:0,o?.42:0,lab.time%7,o?1:0,0,0,0]));
    const p=e.beginComputePass();for(const [q,g,t] of R.glare[flip]){p.setPipeline(q);p.setBindGroup(0,g);groups(p,t.width,t.height);}p.end();
    const r=e.beginRenderPass({colorAttachments:[{view:(context?context.getCurrentTexture():R.page).createView(),loadOp:'clear',storeOp:'store'}]});r.setPipeline(pPic);r.setBindGroup(0,R.gPic[flip]);r.draw(3);r.end();}
  const enough=640;
  lab.part=4;
  lab.live=()=>{const e0=lab.rounds<enough*lab.part;aim(true);const e=device.createCommandEncoder();if(e0&&lab.on.bounce)gather(e,lab.part);shade(e);show(e,0);Q.submit([e.finish()]);};
  // One strip of light paths, so that the computer stays responsive. The live picture, which guides the filter, and the result on
  // screen are only renewed when a whole sample is done; doing that for every strip took longer than the paths.
  let row=0;const settled=60;
  lab.photo=(budget)=>{aim(true);const e=device.createCommandEncoder();if(!begun){e.clearBuffer(R.film);row=0;lab.spp=0;begun=true;shade(e);show(e,lab.share??0);}
    const n=Math.min(H-row,budget||rows);Q.writeBuffer(areaB,0,new Uint32Array([row,1,seed,0]));
    const p=e.beginComputePass();p.setPipeline(pPath);p.setBindGroup(0,sceneG);p.setBindGroup(1,R.gPath);p.dispatchWorkgroups(Math.ceil(W/8),Math.ceil(n/8));p.end();row+=n;
    if(row<H){Q.submit([e.finish()]);return false;}
    row=0;lab.spp++;if(lab.spp<=settled||budget){if(!budget&&lab.on.bounce&&lab.rounds<enough*lab.part)gather(e,lab.part);shade(e);}
    const k=Math.min(1,Math.max(0,(lab.spp-3)/15));if(lab.spp<=settled||lab.spp%4===0||lab.spp>=lab.full||budget)show(e,lab.share??k*k*(3-2*k));Q.submit([e.finish()]);return true;};
  lab.full=700;
  // strips of about 90 ms each (strips of 30 ms ran at a very uneven speed on an M3); a strip that also renewed the picture says nothing about the paths, so it is left out
  lab.pace=(ms,whole)=>{if(!whole||rows>=H&&ms>130)rows=Math.max(8,Math.min(H,Math.round(rows*Math.min(1.5,Math.max(.6,90/Math.max(ms,1)))/8)*8));return rows;};
  lab.gather=async n=>{for(let i=0;i<n;i++){aim(true);const e=device.createCommandEncoder();gather(e,1);Q.submit([e.finish()]);await Q.onSubmittedWorkDone();}};
  // the picture as bytes, for tests without a screen
  lab.grab=async()=>{const row=Math.ceil(W*4/256)*256,b=device.createBuffer({size:row*H,usage:C().COPY_DST|C().MAP_READ}),e=device.createCommandEncoder();e.copyTextureToBuffer({texture:R.page},{buffer:b,bytesPerRow:row},[W,H]);Q.submit([e.finish()]);await b.mapAsync(GPUMapMode.READ);const all=new Uint8Array(b.getMappedRange()),o=new Uint8Array(W*H*4);for(let y=0;y<H;y++)o.set(all.subarray(y*row,y*row+W*4),y*W*4);b.destroy();return o;};
  lab.idle=()=>Q.onSubmittedWorkDone();
  lab.speed=async(frames=40)=>{const run=async f=>{await lab.idle();const t=performance.now();for(let i=0;i<frames;i++)f();await lab.idle();return (performance.now()-t)/frames;};const keep=lab.rounds;
    const once=f=>()=>{aim(true);const e=device.createCommandEncoder();f(e);Q.submit([e.finish()]);};
    const o={drawAndTrace:await run(once(shade)),bounceQuarter:await run(once(e=>gather(e,4)))};
    const save={...lab.on};Object.assign(lab.on,{air:false});o.withoutAir=await run(once(shade));Object.assign(lab.on,save);
    const n=lab.spp;row=0;const t0=performance.now();lab.spp=1;Q.writeBuffer(areaB,0,new Uint32Array([0,1,seed,0]));const e=device.createCommandEncoder();const p=e.beginComputePass();p.setPipeline(pPath);p.setBindGroup(0,sceneG);p.setBindGroup(1,R.gPath);groups(p,W,H);p.end();Q.submit([e.finish()]);await lab.idle();o.photoPass=performance.now()-t0;oldKey='';lab.rounds=keep;return {W,H,...o};};
  lab.bakeWear=async n=>{Q.writeBuffer(sumB,0,new Float32Array(4*(LM*LM+GLM*GLM)));aim(false);for(let k=0;k<n;k++){aim(false);const B=8192;for(let f=0;f<texels;f+=B*64){Q.writeBuffer(jobB,0,new Uint32Array([f,texels]));const e=device.createCommandEncoder(),p=e.beginComputePass();p.setPipeline(pWear);p.setBindGroup(0,sceneG);p.setBindGroup(1,bounceG);p.dispatchWorkgroups(B);p.end();Q.submit([e.finish()]);await lab.idle();}}
    const b=device.createBuffer({size:16*LM*LM,usage:C().COPY_DST|C().MAP_READ}),e=device.createCommandEncoder();e.copyBufferToBuffer(sumB,0,b,0,16*LM*LM);Q.submit([e.finish()]);await b.mapAsync(GPUMapMode.READ);return {n,data:new Float32Array(b.getMappedRange()).slice(),chart};};
  lab.light();return lab;
}
