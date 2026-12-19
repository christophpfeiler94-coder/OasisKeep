import * as THREE from 'three/webgpu';
import { Fn, mrt, output, normalView, roughness, velocity, vec4, float, smoothstep } from 'three/tsl';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { taau } from 'three/addons/tsl/display/TAAUNode.js';
import { fsr1 } from 'three/addons/tsl/display/FSR1Node.js';
import { smaa } from 'three/addons/tsl/display/SMAANode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';

// Additional targets are opt-in. The roughness travels with the view-space
// normal so both screen traces can share a single attachment.
export function screenEffects(beauty,camera,quality){
  const keep=[];
  function use(node){keep.push(node);return node;}
  const {aa,scale,temporal,bounce,mirror}=quality;
  const attachments={output};
  if(bounce||mirror){
    attachments.surface=Fn(builder=>{
      const mat=builder.material;
      // The builder retains the original material for classic Three meshes.
      // Its translated node version is the one with a lights flag.
      const standard=mat.isMeshStandardMaterial||mat.isMeshPhysicalMaterial||
        mat.isMeshStandardNodeMaterial||mat.isMeshPhysicalNodeMaterial;
      // Transparent water uses the mirror camera. Its depth belongs to
      // the riverbed, so tracing a second reflection here would double it.
      if(mat.transparent || !mat.depthWrite ||
        !(standard||mat.lights||mat.isMeshLambertMaterial||mat.isMeshPhongMaterial) ||
        !builder.geometry.hasAttribute('normal'))return vec4(0,0,1,1);
      const gloss=standard?roughness:float(1);
      return vec4(normalView,gloss);
    })();
  }
  const moving=temporal||quality.blur>0;
  if(moving)attachments.velocity=velocity;
  if(moving||bounce||mirror)beauty.setMRT(mrt(attachments));
  if(moving)beauty.getTexture('velocity').format=THREE.RGFormat;
  beauty.setResolutionScale(scale);
  const colour=beauty.getTextureNode('output'),depth=beauty.getTextureNode('depth');
  const normals=attachments.surface?beauty.getTextureNode('surface'):null;
  const vectors=moving?beauty.getTextureNode('velocity'):null;
  let gi,gloss,resolve;
  if(bounce){
    gi=use(ssgi(colour,depth,normals,camera));
    gi.useTemporalFiltering=false;
    gi.useScreenSpaceSampling.value=false;
    gi.sliceCount.value=3;gi.stepCount.value=8;
    gi.thickness.value=.28;gi.radius.value=1.5;
    gi.giIntensity.value=2.3;gi.aoIntensity.value=1;
  }
  if(mirror){
    // Trace only glossy surfaces. The lake already has a planar capture.
    const shiny=smoothstep(.18,.63,normals.a).oneMinus().mul(.48);
    gloss=use(ssr(colour,depth,normals,{
      camera,metalnessNode:shiny,roughnessNode:normals.a,binaryRefine:true
    }));
    gloss.maxDistance.value=5.75;gloss.thickness.value=.114;
    gloss.quality.value=.43;gloss.screenEdgeFade.value=.11;
  }
  if(aa==='TAA'){
    resolve=use(traa(colour,depth,vectors,camera));
    resolve.maxVelocityLength=34;
  }else if(aa==='TAAU'){
    resolve=use(taau(colour,depth,vectors,camera));
    resolve.currentFrameWeight=.12;
  }else if(aa==='FSR 1')resolve=use(fsr1(colour,.38,true));
  else if(aa==='SMAA')resolve=use(smaa(colour));

  const source=resolve?resolve.getTextureNode():colour;
  function illuminate(colour,uv){
    if(!gi&&!gloss)return colour;
    const c=colour.rgb;
    let shading=c;
    if(gi)shading=shading.add(gi.getGINode().sample(uv).rgb.min(.6).mul(c.min(.73).add(.045)));
    if(gloss)shading=shading.add(gloss.getTextureNode().sample(uv).rgb);
    return vec4(shading,colour.a);
  }
  function finish(out){
    if(aa!=='FXAA')return out;
    const fast=fxaa(out);
    if(fast.textureNode?.isRTTNode)use(fast.textureNode);
    return fast;
  }
  function size(pixels){
    if(gi)gi.resolutionScale=Math.min(.57,Math.sqrt(1179648/pixels));
    if(gloss)gloss.resolutionScale=Math.min(.64,Math.sqrt(1474560/pixels));
  }
  function dispose(){for(const pass of keep)pass.dispose();}
  return {source,depth,vectors,illuminate,finish,size,dispose};
}
