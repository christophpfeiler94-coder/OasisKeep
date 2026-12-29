// Develops one picture of the town as a camera would have caught it. The game stands still meanwhile, and nothing here is even
// fetched before the first picture is asked for.
//
// The surfaces are the game's own: every sample draws the view with the real models and materials, moved by a fraction of a pixel,
// with the sun as the only light. What the game guesses, the light in the shade, is collected instead. For one direction after
// another the whole town is drawn from above and from below along it, several surfaces deep. Each point of the picture then finds the
// first thing it sees that way: the sky, a sunlit wall, the sand. Hundreds of directions together are the light of a real afternoon.
// All points share a direction, so the picture has no grain at any time, it only gets softer and truer.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, Break, mrt, output, uniform, texture, screenUV, vec2, vec3, vec4, float, int, mix, dot, max, normalWorld, diffuseColor,
  metalness, ambientOcclusion, screenCoordinate, interleavedGradientNoise, positionView, getViewPosition } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import * as foliage from './foliage.js';
import { photoLens } from './render-lens.js';
import { apertureScale } from './optics.js';
import { airShare } from './atmosphere.js';
import { SAMPLES, LAYERS, skyward, sunward, nudge, throughLens, reach, frameOf } from './develop.js';

const FAR=400;
// Lit surfaces only: flames, smoke and glass lamps bring their own light and take none.
const takesLight=builder=>{
  const m=builder.material;
  return !!(m.isMeshStandardMaterial||m.isMeshPhysicalMaterial||m.isMeshStandardNodeMaterial||m.isMeshPhysicalNodeMaterial||
    m.lights||m.isMeshLambertMaterial||m.isMeshPhongMaterial)&&builder.geometry.hasAttribute('normal');
};
// Leaves hand their edges to the samples of a pixel. Here a pixel has one, so each sample keeps a leaf or drops it, as often as it covers.
const turn=uniform(0),chance=interleavedGradientNoise(screenCoordinate.xy).add(turn).fract();
const thin=(builder,alpha)=>{if(builder.material.alphaToCoverage)alpha.lessThanEqual(chance).discard();};
// Joints and folds too fine for the models are painted into the materials. Half of that shade holds: the rest is found by looking.
const cavity=m=>m.aoNode?ambientOcclusion.mul(.5).add(.5):float(1);
const metallic=m=>m.isMeshStandardMaterial||m.isMeshStandardNodeMaterial;

export function createDarkroom({renderer,scene,camera,layer=2048}){
  const own=[],keep=x=>{own.push(x);return x;};
  const half={type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,samples:0};
  // ---- the view
  const view=keep(new THREE.RenderTarget(4,4,{...half,count:3,depthBuffer:true}));
  ['output','paint','facing'].forEach((n,i)=>{view.textures[i].name=n;});
  view.depthTexture=new THREE.DepthTexture(4,4,THREE.FloatType);
  const seen=mrt({output,
    // How much of the light that falls on it a point sends to the eye. Haze before it takes its share.
    paint:Fn(b=>{
      thin(b,diffuseColor.a);
      return takesLight(b)?vec4(diffuseColor.rgb.mul(metallic(b.material)?metalness.oneMinus():1).mul(airShare().oneMinus()).mul(cavity(b.material)),diffuseColor.a):vec4(0,0,0,diffuseColor.a);
    })(),
    facing:Fn(b=>takesLight(b)?vec4(normalWorld,diffuseColor.a):vec4(0))()});
  for(const n of ['paint','facing'])seen.setBlendMode(n,new THREE.BlendMode(THREE.MaterialBlending));
  // ---- the town along one direction
  const lane=keep(new THREE.RenderTarget(layer,layer,{...half,count:2,depthBuffer:true}));
  lane.textures[0].name='output';lane.textures[1].name='away';
  Object.assign(lane.textures[1],{format:THREE.RedFormat,type:THREE.FloatType});
  const front=keep(new THREE.RenderTarget(layer,layer,{...half,format:THREE.RedFormat,type:THREE.FloatType,depthBuffer:false}));
  const lit=keep(new THREE.RenderTarget(layer,layer,{...half,depth:LAYERS*2,depthBuffer:false}));
  const away=keep(new THREE.RenderTarget(layer,layer,{...half,format:THREE.RedFormat,type:THREE.FloatType,depth:LAYERS*2,depthBuffer:false}));
  const before=texture(front.texture),deeper=uniform(0);
  const passed=mrt({
    output:Fn(b=>{
      thin(b,diffuseColor.a);
      // Behind the layer before, and nothing at all once that one was empty.
      const last=before.sample(screenUV).r.toVar();
      deeper.greaterThan(.5).and(last.lessThanEqual(0).or(positionView.z.negate().lessThanEqual(last.add(.004)))).discard();
      return vec4(output.rgb.clamp(0,6),1);                    // a mirrored sun would leave spots of light
    })(),
    away:vec4(positionView.z.negate(),0,0,1)});
  const eye=new THREE.OrthographicCamera(-1,1,1,-1,.1,FAR);
  // ---- light on the view
  const looks=[0,1].map(()=>({see:uniform(new THREE.Matrix4()),frame:uniform(new THREE.Vector2(1,1))}));
  const along=uniform(new THREE.Vector3(0,1,0)),sky=uniform(new THREE.Vector3()),ground=uniform(new THREE.Vector3());
  const unproject=uniform(new THREE.Matrix4()),toWorld=uniform(new THREE.Matrix4()),share=uniform(1);
  const sum=[0,1].map(()=>keep(new THREE.RenderTarget(4,4,{...half,type:THREE.FloatType,depthBuffer:false})));
  const past=texture(sum[0].texture),result=texture(sum[1].texture);
  const [direct,paint,facing]=view.textures.map(t=>texture(t)),depth=texture(view.depthTexture);
  const litAt=texture(lit.texture),awayAt=texture(away.texture);
  // The first surface beyond a point, along one of the two ways of the line. none: what lies behind everything.
  const lookOut=(at,k,none)=>{
    const p=looks[k].see.mul(vec4(at,1)).xyz.toVar(),q=p.xy.div(looks[k].frame).toVar(),t=p.z.negate().add(.012).toVar();
    const got=none.toVar();
    If(q.abs().x.max(q.abs().y).lessThan(1),()=>{
      const uv=vec2(q.x,q.y.negate()).mul(.5).add(.5).toVar(),last=float(0).toVar(),found=float(0).toVar();
      Loop(LAYERS,({i})=>{
        last.assign(awayAt.sample(uv).depth(int(i).add(k*LAYERS)).r);
        If(last.greaterThan(t),()=>{got.assign(litAt.sample(uv).depth(int(i).add(k*LAYERS)).rgb);found.assign(1);Break();});
      });
      // More surfaces than layers: something is there, in all likelihood in the shade.
      If(found.lessThan(.5).and(last.greaterThan(0)),()=>{got.assign(ground.mul(.4));});
    });
    return got;
  };
  const quad=material=>{const m=new THREE.NodeMaterial();m.fragmentNode=material;m.depthTest=m.depthWrite=false;own.push(m);return new THREE.QuadMesh(m);};
  const gather=quad(Fn(()=>{
    const uv=screenUV,colour=direct.sample(uv).rgb.toVar(),own=paint.sample(uv).rgb.toVar(),n=facing.sample(uv).xyz.toVar();
    If(own.r.add(own.g,own.b).greaterThan(.0005).and(dot(n,n).greaterThan(.04)),()=>{
      const at=toWorld.mul(vec4(getViewPosition(uv,depth.sample(uv).r,unproject),1)).xyz.toVar();
      const slant=dot(n.normalize(),along).toVar(),light=vec3(0).toVar();
      If(slant.greaterThan(0),()=>{light.assign(lookOut(at,0,sky));}).Else(()=>{light.assign(lookOut(at,1,ground));});
      colour.addAssign(own.mul(light).mul(slant.abs().mul(2)));
    });
    return vec4(mix(past.sample(uv).rgb,colour,share),1);
  })());
  // ---- the print: the same lens, film and glow as the live view of photo mode
  const print=keep(new THREE.RenderTarget(4,4,{type:THREE.HalfFloatType,depthBuffer:false,samples:0}));
  const gain=uniform(1),fix=quad(vec4(result.sample(screenUV).rgb.mul(gain),1));
  let pipeline=null,lens=null,glow=null;
  function finish(grade){
    const source=texture(print.texture);
    glow=bloom(source,.1,.4,1);glow.setResolutionScale(.5);
    lens=photoLens(camera,source,depth,c=>c,grade,glow);
    pipeline=new THREE.RenderPipeline(renderer);pipeline.outputNode=lens.result;
  }

  const m=new THREE.Matrix4(),up=new THREE.Vector3(),d=new THREE.Vector3(),clear=new THREE.Color();
  // Draws with the renderer as it is needed here and leaves it as it was.
  function aside(work){
    const old={target:renderer.getRenderTarget(),mrt:renderer.getMRT(),alpha:renderer.getClearAlpha(),transparent:renderer.transparent,
      node:scene.backgroundNode,background:scene.background,auto:scene.matrixWorldAutoUpdate};
    renderer.getClearColor(clear);renderer.setClearColor(0,0);
    try{work();}finally{
      renderer.setRenderTarget(old.target);renderer.setMRT(old.mrt);renderer.setClearColor(clear,old.alpha);renderer.transparent=old.transparent;
      scene.backgroundNode=old.node;scene.background=old.background;scene.matrixWorldAutoUpdate=old.auto;
    }
  }
  // k 0: from below, for what hangs over a point. 1: from above, for what lies under it.
  function walk(k,centre,r,part,layers=LAYERS){
    const [x,y,z]=d.toArray(),s=k?1:-1,size=frameOf(r,y);
    eye.left=-size.wide;eye.right=size.wide;eye.top=size.high;eye.bottom=-size.high;eye.updateProjectionMatrix();
    eye.position.set(centre.x+s*x*FAR*.5,s*y*FAR*.5,centre.y+s*z*FAR*.5);
    eye.up.copy(Math.abs(y)>.999?up.set(1,0,0):up.set(0,1,0));eye.lookAt(centre.x,0,centre.y);eye.updateMatrixWorld();
    looks[k].see.value.copy(eye.matrixWorldInverse);looks[k].frame.value.set(size.wide,size.high);
    aside(()=>{
      scene.backgroundNode=null;scene.background=null;renderer.transparent=false;scene.matrixWorldAutoUpdate=false;
      renderer.setMRT(passed);
      for(let i=0;i<layers;i++){
        deeper.value=i?1:0;
        renderer.setRenderTarget(lane);renderer.render(scene,eye);
        renderer.copyTextureToTexture(lane.textures[0],lit.texture,null,part.set(0,0,i+k*LAYERS));
        renderer.copyTextureToTexture(lane.textures[1],away.texture,null,part);
        if(i<LAYERS-1)renderer.copyTextureToTexture(lane.textures[1],front.texture);
      }
    });
  }
  const at=new THREE.Vector3();
  return {
    // shot: {width, height, eye, focus:{x,y,dist}, optics, grade, sun(dir) aims the sun, mood('town'|'view') sets the lamps, sky(d,out), ground(out)}
    begin(shot){
      for(const t of [view,print,...sum])t.setSize(shot.width,shot.height);
      for(const t of [view,lane,front,lit,away,print,...sum])renderer.initRenderTarget(t);
      if(!pipeline)finish(shot.grade);
      foliage.hardCut&&(foliage.hardCut.value=0);              // whole leaf edges: thin() shares them out over the samples
      gain.value=shot.gain||1;this.shot=shot;this.done=0;this.focus=0;
    },
    // Makes every shader this needs, without a result.
    warm(){d.set(.3,.9,.2).normalize();this.shot.mood('town');walk(1,this.shot.focus,20,at,1);this.snap(0,true);},
    // The distance to what is in the middle of the picture, from the first view drawn.
    async measure(){
      const {width,height,optics}=this.shot;
      if(optics.focus==='Deep')return;
      this.snap(0,true);
      const probe=keep(new THREE.RenderTarget(1,1,{...half,type:THREE.FloatType,depthBuffer:false}));
      const read=quad(vec4(getViewPosition(vec2(.5),depth.sample(vec2(.5)).r,unproject).z.negate(),0,0,1));
      aside(()=>{renderer.setMRT(null);renderer.setRenderTarget(probe);read.render(renderer);});
      const far=(await renderer.readRenderTargetPixelsAsync(probe,0,0,1,1))[0];
      this.focus=Math.max(.12,Math.min(170,far));
    },
    snap(i,plain=false){
      const {width,height,optics,mood}=this.shot,[jx,jy]=plain?[0,0]:nudge(i),pixel=height/(2*Math.tan(camera.fov*Math.PI/360));
      const blur=this.focus?throughLens(i,this.focus,apertureScale(camera.fov,height,optics),pixel):{x:0,y:0,slideX:0,slideY:0};
      const home=camera.position.clone(),aspect=camera.aspect;
      mood('view');renderer._nodes.nodeFrame.update();          // lights are read once a frame: this counts as another
      try{
        camera.translateX(blur.x);camera.translateY(blur.y);
        camera.aspect=width/height;camera.setViewOffset(width,height,jx+blur.slideX,jy+blur.slideY,width,height);camera.updateMatrixWorld();
        unproject.value.copy(camera.projectionMatrixInverse);toWorld.value.copy(camera.matrixWorld);
        aside(()=>{scene.matrixWorldAutoUpdate=false;renderer.setMRT(seen);renderer.setRenderTarget(view);renderer.render(scene,camera);});
      }finally{
        mood('town');
        camera.position.copy(home);camera.aspect=aspect;camera.clearViewOffset();camera.updateMatrixWorld();
      }
    },
    step(){
      const {shot}=this,i=this.done,r=reach(shot.focus.dist)*(.9+.2*((i*.618034)%1));
      d.fromArray(skyward(i));along.value.copy(d);turn.value=i*.618034%1;shot.sun(i,sunward);shot.sky(d,sky.value);shot.ground(ground.value);
      scene.updateMatrixWorld();
      shot.mood('town');renderer._nodes.nodeFrame.update();walk(0,shot.focus,r,at);walk(1,shot.focus,r,at);
      this.snap(i);
      share.value=1/(i+1);past.value=sum[i&1].texture;
      aside(()=>{renderer.setMRT(null);renderer.setRenderTarget(sum[1-(i&1)]);gather.render(renderer);});
      result.value=sum[1-(i&1)].texture;
      this.done++;
    },
    show(){
      const {optics,width,height,shine=.03}=this.shot;
      aside(()=>{renderer.setMRT(null);renderer.setRenderTarget(print);fix.render(renderer);});
      lens.frame({...optics,focus:'Deep'},width,height);glow.strength.value=shine+.76*optics.glow+.17*optics.flare;
      renderer._nodes.nodeFrame.update();
      pipeline.render();
    },
    get complete(){return this.done>=SAMPLES;},
    dispose(){pipeline?.dispose();lens?.dispose();glow?.dispose();for(const x of own)x.dispose();}
  };
}
