import * as T from 'three';
import { Fn, attribute, texture, vec2, vec3, vec4, uv, mix, sin, cos, smoothstep, normalMap,
  positionLocal, positionGeometry, normalize, screenCoordinate, interleavedGradientNoise } from 'three/tsl';
import { decodeGrove, GROVE, isBush } from './grove.js';
import { pushBlades, backlight, bladeNormal, sealEdges, hardCut } from './foliage.js';
import { localLight, lamplight, windForce } from './light-field.js';
import { rainAmount } from './building-detail.js';
import { roofSnow, snowTint } from './render-snow.js';
import { fetchAgain, loadAgain } from './fetch-again.js';

function geometry({pos,uv,tint,rig,index}){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(pos,3));
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.setAttribute('_tint',new T.BufferAttribute(tint,3,true));
  g.setAttribute('_rig',new T.BufferAttribute(rig,4,true));
  g.setAttribute('_grove',new T.InstancedBufferAttribute(new Float32Array([0,1,0,0]),4));
  g.setIndex(new T.BufferAttribute(index,1));
  g.computeVertexNormals();
  g.computeBoundingBox();g.computeBoundingSphere();
  g.boundingSphere.radius+=.13; // wind, including an approaching storm
  return g;
}

async function sheet(channel,preview){
  const url=new URL('../assets/materials/grove'+channel+(preview?'-small':'')+'.webp',import.meta.url);
  const t=await loadAgain(new T.TextureLoader(),url.href);
  if(!channel)t.colorSpace=T.SRGBColorSpace;
  t.anisotropy=16;
  t.minFilter=T.LinearMipmapLinearFilter;
  t.magFilter=T.LinearFilter;
  t.needsUpdate=true;
  return t;
}

async function atlas(channel){
  const node=texture(await sheet(channel,true));
  node.mergeable=false;
  let task,retry=0;
  function refine(){
    if(!task&&performance.now()>retry){
      task=sheet(channel,false).then(t=>{
        const old=node.value;
        node.value=t;old.dispose();
      }).catch(e=>{
        retry=performance.now()+30000;task=null;
        console.warn('Keeping the small tree texture',channel,e);
      });
    }
    return task;
  }
  return {node,refine,resolution:()=>node.value.image.width};
}

function material(tick,paint,surface,small,far,crop=false){
  const opts={side:T.DoubleSide,alphaTest:far?.185:.245,alphaToCoverage:true};
  const mat=sealEdges(far?new T.MeshLambertNodeMaterial(opts):new T.MeshStandardNodeMaterial(opts));
  mat.alphaTestNode=hardCut.mul(.2).add(opts.alphaTest);
  const rig=attribute('_rig','vec4'),colour=attribute('_tint','vec3').mul(2);
  const kind=rig.x.mul(255);
  // 0 trunk, 1 cut base, 2 folded pinna, 3 frond, 4 dates,
  // 5 compound spray, 6 individual leaf, 7 dry twig, 8 date stem.
  const range=(a,b)=>smoothstep(a-.55,a,kind).mul(smoothstep(b,b+.55,kind).oneMinus());
  const instance=attribute('_grove','vec4');
  const fruit=range(4,4),bunch=fruit.add(range(8,8));
  const ripe=smoothstep(.35,1,instance.y);
  const leaf=range(2,3).add(range(5,6));
  const card=range(3,3).add(range(5,7));
  const height=smoothstep(.002,small?.293:1.75,positionGeometry.y);
  const shade=height.mul(small?.42:.21).add(small?.58:.79);
  const wax=rainAmount.mul(.166).oneMinus();
  let base=paint.rgb.mul(colour).mul(shade).mul(wax);
  if(crop){
    // The blue of a date says how dark it ripens: gold, amber or date brown.
    const sweet=mix(mix(vec3(.97,.52,.06),vec3(.83,.19,.03),smoothstep(.12,.52,colour.b)),
      vec3(.27,.06,.025),smoothstep(.55,.98,colour.b));
    const dates=mix(vec3(.46,.6,.11),sweet,ripe);
    base=mix(base,dates.mul(paint.g.mul(1.83).add(.39)).mul(colour.r),fruit);
  }
  const snow=roofSnow(paint.g.mul(2.35),height).mul(.77);
  // Use the same alpha in the beauty and shadow passes, keeping the
  // negative space between fingers of the fronds in the sun shadow.
  let alpha=mix(1,paint.a,card);
  // Coarse mips of the atlas can reach the adjacent bark chart. Keep
  // those samples out of the empty corners of a bent frond or leaf spray.
  const fringe=coord=>{
    const edge=coord.min(coord.oneMinus());
    return smoothstep(.001,.048,edge.x.min(edge.y));
  };
  const frond=vec2(uv().x.mul(4).fract(),uv().y.mul(2).sub(.5));
  alpha=alpha.mul(mix(1,fringe(frond),range(3,3)))
    .mul(mix(1,fringe(uv().mul(8).fract()),range(5,5).add(range(7,7))));
  if(crop)alpha=alpha.mul(mix(1,smoothstep(.07,.1,instance.y),bunch));
  mat.colorNode=vec4(snowTint(base,snow,height),alpha);
  // Complementary screen-door masks on the outgoing and incoming trees
  // preserve depth writing, including during a quick zoom reversal.
  const fade=instance.x;
  const noise=interleavedGradientNoise(screenCoordinate.xy);
  mat.maskNode=fade.equal(0).or(fade.greaterThan(0).select(noise.lessThan(fade),noise.greaterThanEqual(fade.negate())));
  const transmitted=backlight(height,true).mul(leaf).mul(snow.oneMinus());
  if(far){
    mat.normalNode=bladeNormal(leaf.mul(.47));
    mat.emissiveNode=transmitted;
  }else{
    const normal=normalMap(vec3(surface.rg,1),vec2(mix(1.23,.51,leaf)));
    mat.normalNode=normalize(mix(normal,bladeNormal(.73),leaf.mul(.47)));
    const {sky,bounce}=localLight();
    mat.roughnessNode=mix(surface.b.sub(rainAmount.mul(.18)).clamp(.31,.97),.88,snow);
    mat.aoNode=sky.mul(surface.a);
    mat.emissiveNode=transmitted.add(lamplight().add(bounce).mul(base).mul(surface.a));
  }
  mat.positionNode=Fn(()=>{
    const p=positionLocal.toVar();
    if(crop){
      // The cultivated trunk is upright at the tile origin. Shrink the
      // attached fruit AND stalk about the crown after harvest, using the
      // current instance scale. Each field can ripen independently.
      const crown=vec3(instance.z,p.y.mul(.91*(1.49-.041)).div(positionGeometry.y.max(.01)),instance.w);
      p.assign(mix(p,crown,bunch.mul(instance.y.oneMinus().mul(.48))));
    }else if(!small){
      p.addAssign(vec3(instance.z,0,instance.w).mul(smoothstep(.35,1.31,positionGeometry.y)));
    }
    const flow=p.x.mul(.91).add(p.z.mul(.37)).sub(tick.mul(1.37));
    const bend=sin(flow).mul(.64).add(cos(flow.mul(1.77).add(tick.mul(1.85))).mul(.27)).add(.19);
    const phase=rig.w.mul(6.283185);
    const ripple=sin(flow.mul(2.4).add(phase).sub(tick.mul(.95))).mul(rig.y);
    const flutter=sin(p.z.mul(7).add(p.x.mul(4)).sub(tick.mul(5.18)).add(phase)).mul(rig.z);
    const dx=bend.mul(height.mul(height)).mul(.034).add(ripple.mul(.034));
    const shift=vec3(dx,ripple.mul(.019).add(flutter.mul(.009)),dx.mul(.46).add(flutter.mul(.013)));
    p.addAssign(shift.mul(windForce).mul(small?.52:1).mul(smoothstep(0,.1,positionGeometry.y)));
    if(small&&!far)p.addAssign(pushBlades(p,height.mul(positionGeometry.y).mul(.45)));
    return p;
  })();
  return mat;
}

export async function loadGrove(tick){
  const mesh=fetchAgain(new URL('../assets/models/grove.bin',import.meta.url)).then(async response=>{
    if(!response.ok)throw Error('Missing grove mesh');
    return decodeGrove(await response.arrayBuffer());
  });
  const [parts,paint,relief]=await Promise.all([mesh,atlas(''),atlas('-surface')]);
  const mats=[false,true].map(small=>[false,true].map(far=>material(tick,paint.node,relief.node,small,far)));
  const farm=material(tick,paint.node,relief.node,false,false,true);
  const refine=()=>Promise.all([paint.refine(),relief.refine()]);
  const plants={};
  for(const name of GROVE){
    const small=isBush(name);
    const [geo,mid,lo]=[0,1,2].map(i=>geometry(parts[name+i]));
    const [regular,distant]=mats[+small],mat=name==='datepalm'?farm:regular;
    plants[name]={geo,mid,lo,mat,distant,small,grove:true,cultivated:name==='datepalm',
      refine,resolution:paint.resolution,relief:relief.resolution,name,sheets:{paint:paint.node,relief:relief.node}};
  }
  return plants;
}
