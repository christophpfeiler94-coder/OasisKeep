// The same scene colour and depth feed the occlusion and final grade.
// Reconstructing normals from depth avoids a second draw of the whole city.
// The five-tap upsampler rejects pixels across discontinuities in view depth.
import * as THREE from 'three';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { photoLens } from './render-lens.js';
import { optics } from './optics.js';
import { Fn, uniform, pass, vec2, vec3, vec4, float, dot, mix, abs, clamp, max,
  pow, min, smoothstep, saturation, screenUV, reference, perspectiveDepthToViewZ } from 'three/tsl';
import { aoSettings, effects } from './render-quality.js';
import { screenEffects } from './render-screen.js';
import { cameraEffects } from './fxprefs.js';
import { hardCut, sealLeaves } from './foliage.js';
import { exposurePass } from './render-exposure.js';
import { FlatDepth } from './flat-depth.js';

export const grade = Fn(([c]) => {
  const wb=c.rgb.mul(vec3(1.035,1,.94)).toVar();
  const lum=dot(wb,vec3(.2126,.7152,.0722));
  const tone=mix(vec3(.95,.98,1.05),vec3(1.035,1,.955),smoothstep(.03,.55,lum));
  // Compress only the shoulder. This retains differences between very
  // bright sun glints and lit mortar without shifting middle grey.
  const scene=max(wb.mul(tone),vec3(0));
  const over=max(scene.sub(.62),vec3(0));
  const rolloff=min(scene,vec3(.62)).add(over.mul(.35).div(over.add(.35)));
  const g=pow(rolloff,vec3(1/2.2)).sub(.5).mul(1.075).add(.5);
  const col=saturation(pow(clamp(g,0,1),vec3(2.2)),float(.93));
  const vignette=smoothstep(.42,.9,screenUV.sub(.5).mul(vec2(1.25,1)).length());
  return vec4(col.mul(mix(float(1),float(.8),vignette)),c.a);
});

export function createPost(renderer,scene,camera) {
  let pipeline, beauty, gtao, lens, glow, screen, motion, current='', failed=false;
  // Ultra Fidelity brings its own finish: {id, grade, contact(depth,camera), strength, glow}. Without it, nothing changes.
  let look=null, touch=null, closed=false, flat=null;
  const thrift={samples:true,depth:true};         // both leave the picture as it is; to be switched off only to see what they save
  const texel=uniform(new THREE.Vector2()), strength=uniform(.5);
  function release() {
    pipeline?.dispose(); screen?.dispose(); beauty?.dispose(); gtao?.dispose(); touch?.dispose(); flat?.dispose(); glow?.dispose(); lens?.dispose();
    screen=null;motion=null;
    pipeline=null; beauty=null; gtao=null; lens=null; glow=null; touch=null; flat=null; current='';
  }
  function setup(id,graded,settings,photographic,blooming,effect) {
    release();
    pipeline=new THREE.RenderPipeline(renderer);
    beauty=pass(scene,camera,{samples:effect.samples});
    screen=screenEffects(beauty,camera,effect);
    const {source,depth}=screen;
    if(effect.samples>1){
      // Only the picture made of the samples is read later. Keeping them as well costs a chip that draws in tiles hundreds of megabytes a frame.
      beauty.renderTarget.storeMultisampledColorBuffer=!thrift.samples;
      const read=settings||look||photographic||effect.temporal||effect.bounce||effect.mirror||effect.heat||effect.blur;
      beauty.renderTarget.storeMultisampledDepthBuffer=!!read||!thrift.samples;
    }
    const single=(settings||look?.contact)&&effect.samples>1&&(thrift.depth==='always'||thrift.depth&&renderer.backend.isWebGPUBackend);
    if(single)flat=new FlatDepth(depth,effect.scale);
    const deep=flat?flat.getTextureNode():depth;
    let contact=screen.illuminate;
    if (settings) {
      gtao=ao(deep,null,camera);
      gtao.samples.value=settings.samples;
      gtao.thickness.value=.64;
      gtao.radius.value=.52;
      gtao.distanceFallOff.value=1.15;
      gtao.scale.value=1.32;
      gtao.useTemporalFiltering=false;
      const occlusion=gtao.getTextureNode();
      const depthAt=uv=>perspectiveDepthToViewZ(deep.sample(uv).r,reference('near','float',camera),camera.far);
      contact=Fn(([colour,coord])=>{
        const z=depthAt(coord).toVar();
        const value=occlusion.sample(coord).r.mul(2).toVar(), total=float(2).toVar();
        for (const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const uv=coord.add(texel.mul(vec2(x,y)));
          const k=smoothstep(.015,.16,abs(z.sub(depthAt(uv)))).oneMinus().toVar();
          value.addAssign(occlusion.sample(uv).r.mul(k)); total.addAssign(k);
        }
        // Keep sunlit roof lines and the highlights on the lake bright.
        const highlights=smoothstep(.55,1.1,dot(colour.rgb,vec3(.21,.72,.07)));
        const amount=strength.mul(highlights.mul(.76).oneMinus());
        const lit=vec4(colour.rgb.mul(mix(float(1),value.div(total),amount)),colour.a);
        return screen.illuminate(lit,coord);
      });
    }
    if(look?.contact){
      touch=look.contact(deep,camera);
      const lit=contact,shade=touch.getTextureNode(),power=look.strength,px=uniform(new THREE.Vector2());
      touch.px=px;
      // Four taps across the dither settle its grain. Highlights are in the sun and keep their light.
      contact=(colour,coord)=>{
        const at=shade.sample(coord).r.add(shade.sample(coord.add(px.mul(vec2(1,.5)))).r,shade.sample(coord.add(px.mul(vec2(-.5,1)))).r,
          shade.sample(coord.add(px.mul(vec2(.5,-1)))).r).mul(.25);
        const base=lit(colour,coord);
        return vec4(base.rgb.mul(mix(float(1),at,power)),base.a);
      };
    }
    if(blooming) {
      const g=look?.glow;
      // A speck of polished metal can mirror the sun thousands of times brighter than white for one frame. The glow would spread
      // that over the whole screen as a flash, so it only gets to see light up to a limit.
      glow=g?bloom(vec4(min(max(source.rgb,vec3(0)),vec3(g.limit)),source.a),g.strength,g.radius,g.threshold):bloom(source,.188,.31,.85);
      glow.setResolutionScale(g?.scale||.32);
    }
    if(photographic){
      lens=photoLens(camera,source,depth,contact,look?.grade||grade,glow);
      pipeline.outputNode=lens.result;
    }else{
      if(effect.heat||effect.blur)motion=exposurePass(camera,source,depth,screen.vectors,effect);
      let output=motion?contact(motion.colour,motion.uv):contact(source,screenUV);
      if(glow)output=output.add(glow);
      pipeline.outputNode=graded?(look?.grade||grade)(output):output;
    }
    pipeline.outputNode=screen.finish(pipeline.outputNode);
    // The page must not shine through soft leaf edges. Closed here, once, Ultra's leaves need no blending of their own (flora.js).
    // Always: a chain of its own for the close view would have every material of the town prepared anew at the first zoom.
    pipeline.outputNode=vec4(pipeline.outputNode.rgb,1);
    current=id;
  }
  function draw(mode,graded,low,distance,profile='Auto',picture=null,aa='Auto',light='Auto') {
    const {width,height}=renderer.domElement;
    const settings=aoSettings(mode,width*height,low);
    const photographic=picture&&Object.keys(optics).some(k=>picture[k]!==optics[k]);
    const blooming=photographic?(picture.glow>0 || picture.flare>0):graded&&(profile==='Cinematic'||!!look?.glow);
    const e={...effects(profile,aa,light,!!picture,low),...cameraEffects(profile,!!picture,low)};
    const extra=(e.aa==='MSAA'?'':'-'+e.aa)+(e.light==='Off'?'':'-'+e.light)
      +(e.heat?'-heat':'')+(e.blur?'-exposure'+e.blur:'');
    const id=(graded?'grade':'plain')+'-'+(settings?.samples||0)+(photographic?'-lens':'')+(blooming?'-bloom':'')+(look?'-'+look.id:'')+extra;
    hardCut.value=0;
    if (!failed && (graded || settings || photographic || closed || extra)) {
      try {
        if (current!==id) setup(id,graded,settings,photographic,blooming,e);
        screen.size(width*height);hardCut.value=e.samples>1?0:1;sealLeaves(!(look||closed));
        if(motion)motion.size(width,height);
        if(touch)touch.px.value.set(1/width,1/height);
        if(lens)lens.frame(picture,width,height);
        if(glow)glow.strength.value=photographic?.76*picture.glow+.17*picture.flare:look?.glow?look.glow.strength:.137;
        if (settings) {
          const scale=gtao.resolutionScale=settings.resolution;
          texel.value.set(1/(width*scale),1/(height*scale));
          strength.value=.56-.19*THREE.MathUtils.smoothstep(distance,26,64);
        }
        pipeline.render();
        return;
      } catch (e) {
        failed=true;hardCut.value=0;sealLeaves(true);
        console.warn('[Oasis Keep] Screen effects unavailable, drawing the scene directly.',e);
        release();
      }
    } else {sealLeaves(true);if (current) release();}
    renderer.render(scene,camera);
  }
  return { draw, release, thrift, get gtao(){return gtao;}, get beauty(){return beauty;}, get active(){return current;},
    get failed(){return failed;}, retry(){failed=false;},
    close(on){closed=on;},     // the same for plants whose leaves are not sealed (src/growth.js)
    setLook(next){look=next;failed=false;release();} };
}
