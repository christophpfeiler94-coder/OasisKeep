import * as THREE from 'three/webgpu';
import { Fn, If, Loop, uniform, screenUV, vec2, vec3, vec4, float, texture3D, mix, min, max, dot,
  smoothstep, sin, cos, clamp, reference, perspectiveDepthToViewZ, acesFilmicToneMapping, agxToneMapping } from 'three/tsl';
import { CUBE, CURVES, apertureScale, exposure, balance, stockLut } from './optics.js';
import { LightMeter } from './meter.js';

// Lens controls work on linear HDR colour before the display conversion.
// Keep film effects out of the strategy view and the HTML interface.
export function photoLens(camera,source,depth,contact,grade,glow) {
  const aperture=uniform(new THREE.Vector2()),pixel=uniform(new THREE.Vector2());
  const exposureRGB=uniform(new THREE.Vector3()),tone=uniform(0);
  const lens=uniform(new THREE.Vector4()),film=uniform(new THREE.Vector4());
  const meter=new LightMeter(source),adapt=uniform(0);
  const cube=new THREE.Data3DTexture(stockLut('Neutral'),CUBE,CUBE,CUBE);
  cube.magFilter=cube.minFilter=THREE.LinearFilter;
  cube.needsUpdate=true;
  const stock=texture3D(cube);
  let name='Neutral';
  const at=q=>source.sample(clamp(q,.001,.999)).rgb;
  const z=q=>perspectiveDepthToViewZ(depth.sample(q).r,reference('near','float',camera),camera.far).negate();
  // Thin-lens circle of confusion in output pixels. Gather on a golden
  // spiral. Reject the back layer at foreground silhouettes.
  const blur=Fn(([q,colour])=>{
    const focus=z(vec2(.5)).max(.12);
    const eye=z(q).max(.12);
    const amount=aperture.y.div(focus.sub(aperture.x).max(.08));
    const radius=distance=>min(22,amount.mul(focus.div(distance).oneMinus().abs()));
    const r=radius(eye),c=colour.toVar();
    If(r.greaterThan(.55),()=>{
      const sum=colour.toVar(),weight=float(1).toVar();
      const rot=dot(q.div(pixel).floor(),vec2(.75487767,.56984029)).fract().mul(6.283185);
      Loop(23,({i})=>{
        const angle=float(i).mul(2.39996323).add(rot);
        const radial=float(i).add(.5).div(23).sqrt();
        const tap=q.add(vec2(cos(angle),sin(angle)).mul(radial).mul(r).mul(pixel));
        const other=z(tap),sample=at(tap);
        const allowed=smoothstep(r.mul(radial).sub(1),r.mul(radial).add(1),radius(other));
        const behind=smoothstep(.04,.4,other.sub(eye));
        const foreground=eye.lessThan(focus);
        const shield=foreground.select(behind.oneMinus(),1);
        const bokeh=dot(sample,vec3(.21,.72,.07)).min(4).mul(.48).add(1);
        const w=allowed.mul(shield).mul(bokeh);
        sum.addAssign(sample.mul(w));weight.addAssign(w);
      });
      c.assign(mix(colour,sum.div(weight),smoothstep(.55,1.35,r)));
    });
    return c;
  });
  const result=Fn(()=>{
    const d=screenUV.sub(.5),dist=dot(d,d);
    const q=d.mul(dist.mul(lens.x).add(1)).add(.5).clamp(.001,.999);
    const raw=at(q);
    const rgb=raw.toVar();
    If(lens.y.greaterThan(0),()=>{
      const off=d.mul(dist).mul(lens.y);
      rgb.assign(vec3(at(q.add(off)).r,raw.g,at(q.sub(off)).b));
    });
    If(film.z.greaterThan(0),()=>{
      const x=vec2(pixel.x,0),y=vec2(0,pixel.y);
      const mean=at(q.add(x)).add(at(q.sub(x))).add(at(q.add(y))).add(at(q.sub(y))).mul(.25);
      rgb.addAssign(clamp(raw.sub(mean),-.068,.068).mul(film.z));
    });
    const lit=contact(vec4(blur(q,rgb),1),q).rgb.toVar();
    if(glow){
      const texture=glow.getTextureNode();
      lit.addAssign(texture.sample(q).rgb);
      If(lens.z.greaterThan(0),()=>{
        // Warm internal reflections and a horizontal anamorphic streak.
        const ghosts=texture.sample(vec2(.5).sub(d.mul(.61))).rgb.mul(vec3(.81,.37,.09))
          .add(texture.sample(vec2(.5).add(d.mul(.38))).rgb.mul(vec3(.16,.29,.73)));
        const line=vec3(0).toVar();
        Loop(12,({i})=>{
          const x=float(i).sub(5.5).mul(.0128);
          line.addAssign(texture.sample(q.add(vec2(x,0))).rgb.mul(x.abs().mul(-8).add(1)));
        });
        lit.addAssign(ghosts.add(line.mul(vec3(.057,.092,.17))).mul(lens.z));
      });
    }
    const metered=meter.output.sample(q);
    const gain=metered.x.add(metered.y).mul(adapt).exp2();
    const scene=lit.mul(exposureRGB).mul(gain).max(0);
    const image=scene.toVar();
    If(tone.lessThan(.5),()=>{image.assign(grade(vec4(scene,1)).rgb);})
      .ElseIf(tone.lessThan(1.5),()=>{image.assign(acesFilmicToneMapping(scene,float(1)));})
      .ElseIf(tone.lessThan(2.5),()=>{image.assign(agxToneMapping(scene,float(1.26)));});
    const bright=clamp(image,0,1).sqrt();
    const coord=bright.mul((CUBE-1)/CUBE).add(.5/CUBE);
    const transformed=mix(bright,stock.sample(coord).rgb,film.w);
    const seed=dot(screenUV.div(pixel).floor(),vec2(.06711056,.00583715));
    const grain=seed.fract().mul(52.982).fract().sub(.5).mul(film.x);
    const final=transformed.add(grain).clamp(0,1);
    const vig=smoothstep(.043,.525,dist).mul(film.y).oneMinus();
    return vec4(final.mul(final).mul(vig),1);
  })();
  function frame(p,width,height){
    const settings=apertureScale(camera.fov,height,p);
    aperture.value.set(settings.near,p.focus==='Deep'?0:settings.radius);
    pixel.value.set(1/width,1/height);
    exposureRGB.value.set(...balance(p.kelvin)).multiplyScalar(exposure(p));
    adapt.value=p.mode==='Auto'?1:0;
    tone.value=CURVES.indexOf(p.curve);
    lens.value.set(p.distortion*.125,p.fringe*.013,p.flare,0);
    film.value.set(p.grain*.084,p.vignette*.75,p.sharp*1.6,p.stock==='Neutral'?0:1);
    if(name!==p.stock){
      name=p.stock;cube.image.data=stockLut(name);cube.needsUpdate=true;
    }
  }
  return {result,frame,dispose(){meter.dispose();cube.dispose();}};
}
