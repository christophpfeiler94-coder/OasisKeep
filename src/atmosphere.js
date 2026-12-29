import * as THREE from 'three/webgpu';
import { Fn, If, Loop, uniform, cameraPosition, positionWorld, positionView, smoothstep, min, max, clamp,
  normalViewGeometry, dot, normalize, vec2, vec3, float, mix, exp, fog } from 'three/tsl';
import { cloudField } from './light-field.js';
import { hazeSettings } from './clouds.js';

// World-space wind and light are shared between the cloud deck, its
// projected shadows and the in-scattered light on the camera ray.
const direction=uniform(new THREE.Vector3(-.57,.82,0));
const wind=uniform(new THREE.Vector2()),threshold=uniform(.55),strength=uniform(0);
const amount=uniform(0),solar=uniform(new THREE.Color(1,1,1));
const mist=uniform(new THREE.Color()),bounds=uniform(new THREE.Vector2(55,150));
const density=uniform(0),scatter=uniform(0),shafts=uniform(0);
const deck=44;
const coverage=p=>cloudField(p.mul(1/149).sub(wind));
const transmission=p=>{
  const q=p.xz.add(direction.xz.mul(float(deck).sub(p.y).div(max(.15,direction.y))));
  return smoothstep(threshold.sub(.055),threshold.add(.16),coverage(q)).mul(strength).oneMinus();
};

class SolarNode extends THREE.DirectionalLightNode{
  static get type(){return 'OasisSolarNode';}
  setupDirect(...args){
    const l=super.setupDirect(...args);
    // Micro-shadowing suppresses light from below a primitive's tangent
    // plane while preserving the original per-pixel normal map.
    const facing=dot(l.lightDirection,normalViewGeometry);
    const horizon=smoothstep(-.21,.085,facing);
    l.lightColor=l.lightColor.mul(transmission(positionWorld)).mul(horizon);
    return l;
  }
}
export class SolarLight extends THREE.DirectionalLight {}
SolarLight.registerNode(SolarNode);

// Rayleigh and Henyey-Greenstein phase terms. The low sun travels farther
// through the air. Fine dust increases forward scattering in a storm.
const phase=mu=>{
  const rayleigh=vec3(.32,.54,1).mul(mu.mul(mu).add(1).mul(.375));
  const mie=float(.5775).div(max(.1225,float(1.4225).sub(mu.mul(1.3))).pow(1.5));
  return rayleigh.add(solar.mul(mie.mul(.119)));
};
// How much of what lies behind the air is hidden by it. aerial() below adds the colour of that air.
export const airShare=Fn(()=>{
  const altitude=positionWorld.y.max(0).add(cameraPosition.y.max(0)).mul(.5);
  const low=exp(altitude.mul(-.108)),range=positionWorld.sub(cameraPosition).length();
  const extinction=exp(max(0,range.sub(5)).mul(low.mul(.82).add(.18)).mul(density).negate()).oneMinus().min(.32);
  return mix(extinction,float(1),smoothstep(bounds.x,bounds.y,positionView.z.negate()));
});
// Without air, for a look at the town from far outside (src/darkroom.js). Returns what puts it back.
export function clearAir(){
  const was=[density.value,bounds.value.clone()];
  density.value=0;bounds.value.set(1e5,2e5);
  return ()=>{density.value=was[0];bounds.value.copy(was[1]);};
}
export function aerial(){
  const delta=positionWorld.sub(cameraPosition);
  const ray=normalize(delta);
  const air=Fn(()=>{
    const tint=mist.toVar();
    const mu=clamp(dot(ray,direction),-1,1);
    const depth=positionView.z.negate();
    const factor=airShare();
    tint.addAssign(phase(mu).mul(scatter.mul(3.2)));
    If(shafts.greaterThan(.5).and(mu.greaterThan(.43)).and(depth.greaterThan(6)),()=>{
      const sunlit=float(0).toVar();
      for(const q of [.125,.375,.625,.875])sunlit.addAssign(transmission(cameraPosition.add(delta.mul(q))));
      const light=sunlit.mul(.25).sub(.79).max(0).mul(smoothstep(.43,1,mu));
      tint.addAssign(solar.mul(1.58).mul(light));
    });
    return fog(tint,factor);
  });
  return air();
}

export function cloudDeck(base,D){
  return Fn(()=>{
    const sky=base.toVar();
    const mu=clamp(dot(D,direction),-1,1);
    const grazing=smoothstep(.004,.23,D.y);
    sky.addAssign(phase(mu).mul(scatter).mul(grazing));
    If(D.y.greaterThan(.015).and(amount.greaterThan(.001)),()=>{
      const tr=float(1).toVar(),radiance=vec3(0).toVar();
      const depth=max(D.y,.08);
      // A low-cost slice of participating media between heights 38 and 50.
      // Step relative to the camera within the volume in high aerial views.
      Loop(8,({i})=>{
        const f=float(i).add(.5).div(8);
        const start=cameraPosition.y.max(deck-6);
        const height=mix(start,float(deck+6),f);
        const h=height.sub(deck-6).div(12);
        const p=cameraPosition.xz.add(D.xz.mul(height.sub(cameraPosition.y).div(depth)));
        const shear=h.sub(.5);
        const broad=coverage(p.add(vec2(shear.mul(4.3),shear.mul(-2.2))));
        const fine=coverage(p.mul(3.9).add(shear.mul(23)));
        const body=broad.sub(threshold).add(fine.sub(.5).mul(.14)).sub(shear.mul(shear).mul(.68));
        const mass=smoothstep(-.04,.19,body).mul(.32).div(depth.add(.23));
        const alpha=exp(mass.negate()).oneMinus();
        const above=coverage(p.add(direction.xz.mul(5.2)));
        const shade=smoothstep(threshold,threshold.add(.25),above).mul(h.oneMinus());
        const rim=mu.max(0).pow(22).mul(.87);
        const scattering=mix(mist.mul(.61),solar.mul(.92).add(phase(mu).mul(rim)),shade.oneMinus());
        radiance.addAssign(scattering.mul(tr).mul(alpha));tr.mulAssign(alpha.oneMinus());
      });
      const strength=amount.mul(grazing).mul(smoothstep(42,50,cameraPosition.y).oneMinus());
      sky.assign(mix(sky,sky.mul(tr).add(radiance),strength));
    });
    return sky;
  })();
}
export function updateAir(scene,hour,sun,l,t,wet,storm,quality,weather) {
  const full=!['Low','Medium'].includes(quality);
  const p=hazeSettings(hour.day,hour.warm,wet,storm,full,weather);
  direction.value.copy(l);wind.value.set(.00128*t,.00043*t);
  threshold.value=p.coverage;strength.value=p.strength;amount.value=p.clouds;
  density.value=p.density;scatter.value=p.scatter;
  solar.value.copy(sun.color).multiplyScalar((.19+.81*hour.day)*(1-.32*storm-.36*wet));
  mist.value.copy(scene.fog.color);
  bounds.value.set(scene.fog.near,scene.fog.far);
  shafts.value=weather && ['Ultra','Cinematic'].includes(quality)?1:0;
}
