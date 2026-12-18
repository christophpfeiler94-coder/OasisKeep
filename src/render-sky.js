import * as THREE from 'three';
import { aerial, cloudDeck } from './atmosphere.js';
import { positionGeometry, normalize, vec2, vec3, uniform, mix, smoothstep, dot, max,
  texture, clamp, atan, asin, exp2, min } from 'three/tsl';
const daylight = new THREE.Color(0xffdfbe), evening = new THREE.Color(0xff9148), moon = new THREE.Color(0x87baff);
const noon = new THREE.Color(0xedd8b5), dusk = new THREE.Color(0xe69362), dark = new THREE.Color(0x35496b);
const lamp = new THREE.Color(), sun = new THREE.Color(), ember = new THREE.Color(.32,.125,.024);
export function dayLightColour({day,warm}) { return sun.copy(moon).lerp(daylight,day).lerp(evening,warm*day); }
export function lampColour(a) { return lamp.setRGB(1.75,.71,.18).lerp(ember,1-a); }

// Log-encoded upper hemispheres. The warm horizon remains coupled to the
// game's fog. Rotate the daylight capture to keep the brightest patch over
// the moving directional light. Sidereal rotation is independent of the sun.
function panorama(name) {
  const available=uniform(0);
  const url=new URL('../assets/materials/'+name+'.webp',import.meta.url);
  const tx=new THREE.TextureLoader().load(url.href,()=>{available.value=1;},undefined,
    ()=>console.warn('Using procedural horizon in place of '+name));
  tx.wrapS=THREE.RepeatWrapping;
  const t=texture(tx);
  return { available, radiance:uv=>exp2(t.sample(uv).rgb.mul(6.7)).sub(1).mul(.05) };
}
export function createHorizon(scene) {
  const high=uniform(new THREE.Color()),low=uniform(new THREE.Color()),tint=uniform(new THREE.Color());
  const light=uniform(new THREE.Vector3()),time=uniform(0);
  const sunUV=uniform(new THREE.Vector2()),daylightMix=uniform(1),visibility=uniform(1);
  // The Three background sphere is drawn with translation removed (w=0).
  // Its unit-sphere vertices already describe directions, even in a mirror.
  const D=normalize(positionGeometry),facing=max(0,dot(D,light));
  const az=atan(D.x,D.z).mul(.5/Math.PI);
  const v=asin(clamp(D.y,0,.999999)).mul(2/Math.PI);
  const altitude=min(v.div(sunUV.y),1).mul(.421).add(max(v.sub(sunUV.y),0).div(sunUV.y.oneMinus()).mul(.579));
  const clouds=panorama('sky'),stars=panorama('stars');
  const sky=clouds.radiance(vec2(az.sub(sunUV.x).add(.5994),altitude));
  const heavens=stars.radiance(vec2(az.add(time.mul(.0002)),v)).mul(vec3(.74,1,1.6));
  const visibilityAtV=visibility.mul(smoothstep(.004,.20,D.y));
  const background=mix(low,high,smoothstep(.012,.77,D.y));
  const celestial=mix(heavens,sky,daylightMix);
  const loaded=mix(stars.available,clouds.available,daylightMix);
  const radiance=mix(background,celestial,visibilityAtV.mul(loaded))
    .add(tint.mul(facing.pow(19).mul(.15).add(facing.pow(400).mul(.42))
      .add(smoothstep(.99947,.9996,facing).mul(1.9))));
  scene.backgroundNode=cloudDeck(radiance,D);
  scene.fogNode=aerial();
  const twilight=new THREE.Color(0x674969),blue=new THREE.Color(0x66abd4),night=new THREE.Color(0x122044);
  const grey=new THREE.Color(0x6a7981),dust=new THREE.Color(0xd0995b);
  function frame(hour,l,t,wet,storm) {
    const {day,warm}=hour;
    light.value.copy(l);time.value=t;
    sunUV.value.set(Math.atan2(l.x,l.z)/(2*Math.PI),THREE.MathUtils.clamp(Math.asin(l.y)*2/Math.PI,.08,.92));
    daylightMix.value=day;
    visibility.value=(1-.7*wet)*(1-.91*storm)*(1-.64*warm)*(.91-.34*day);
    tint.value.copy(dayLightColour(hour)).multiplyScalar((1-.68*wet)*(1-.73*storm));
    high.value.copy(night).lerp(blue,day).lerp(twilight,warm*.8).lerp(grey,.78*wet).lerp(dust,.85*storm);
    low.value.copy(dark).lerp(noon,day).lerp(dusk,warm*.92*day).lerp(grey,.68*wet).lerp(dust,.82*storm);
    if(scene.fog)scene.fog.color.copy(low.value);
    if(scene.background?.isColor)scene.background.copy(low.value);
  }
  return {frame};
}
