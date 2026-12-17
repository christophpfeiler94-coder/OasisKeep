// The same scene colour and depth feed the occlusion and final grade.
// Reconstructing normals from depth avoids a second draw of the whole city.
// The five-tap upsampler rejects pixels across discontinuities in view depth.
import * as THREE from 'three';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { Fn, uniform, pass, vec2, vec3, vec4, float, dot, mix, abs, clamp, max,
  pow, min, smoothstep, saturation, screenUV, perspectiveDepthToViewZ } from 'three/tsl';
import { aoSettings } from './render-quality.js';

const grade = Fn(([c]) => {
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
  let pipeline, beauty, gtao, current='', failed=false;
  const texel=uniform(new THREE.Vector2()), strength=uniform(.5);
  function release() {
    pipeline?.dispose(); beauty?.dispose(); gtao?.dispose();
    pipeline=null; beauty=null; gtao=null; current='';
  }
  function setup(id,graded,settings) {
    release();
    pipeline=new THREE.RenderPipeline(renderer);
    beauty=pass(scene,camera);
    let output=beauty.getTextureNode('output');
    if (settings) {
      const depth=beauty.getTextureNode('depth');
      gtao=ao(depth,null,camera);
      gtao.samples.value=settings.samples;
      gtao.thickness.value=.64;
      gtao.radius.value=.52;
      gtao.distanceFallOff.value=1.15;
      gtao.scale.value=1.32;
      gtao.useTemporalFiltering=false;
      const occlusion=gtao.getTextureNode();
      const depthAt=uv=>perspectiveDepthToViewZ(depth.sample(uv).r,camera.near,camera.far);
      const contact=Fn(([colour])=>{
        const z=depthAt(screenUV).toVar();
        const value=occlusion.sample(screenUV).r.mul(2).toVar(), total=float(2).toVar();
        for (const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const uv=screenUV.add(texel.mul(vec2(x,y)));
          const k=smoothstep(.015,.16,abs(z.sub(depthAt(uv)))).oneMinus().toVar();
          value.addAssign(occlusion.sample(uv).r.mul(k)); total.addAssign(k);
        }
        // Keep sunlit roof lines and the highlights on the lake bright.
        const highlights=smoothstep(.55,1.1,dot(colour.rgb,vec3(.21,.72,.07)));
        const amount=strength.mul(highlights.mul(.76).oneMinus());
        return vec4(colour.rgb.mul(mix(float(1),value.div(total),amount)),colour.a);
      });
      output=contact(output);
    }
    pipeline.outputNode=graded?grade(output):output;
    current=id;
  }
  function draw(mode,graded,low,distance) {
    const {width,height}=renderer.domElement;
    const settings=aoSettings(mode,width*height,low);
    const id=(graded?'grade':'plain')+'-'+(settings?.samples||0);
    if (!failed && (graded || settings)) {
      try {
        if (current!==id) setup(id,graded,settings);
        if (settings) {
          const scale=gtao.resolutionScale=settings.resolution;
          texel.value.set(1/(width*scale),1/(height*scale));
          strength.value=.56-.19*THREE.MathUtils.smoothstep(distance,26,64);
        }
        pipeline.render();
        return;
      } catch (e) {
        failed=true;
        console.warn('[Oasis Keep] Screen effects unavailable, drawing the scene directly.',e);
        release();
      }
    } else if (current) release();
    renderer.render(scene,camera);
  }
  return { draw, release, get gtao(){return gtao;}, get active(){return current;},
    get failed(){return failed;}, retry(){failed=false;} };
}
