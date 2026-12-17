import * as THREE from 'three';
import { positionWorld, cameraPosition, normalize, vec3, uniform, mix, smoothstep, dot, max, sin } from 'three/tsl';
const daylight = new THREE.Color(0xffdfbe), evening = new THREE.Color(0xff9148), moon = new THREE.Color(0x87baff);
const noon = new THREE.Color(0xedd8b5), dusk = new THREE.Color(0xe69362), dark = new THREE.Color(0x35496b);
const lamp = new THREE.Color(), sun = new THREE.Color(), ember = new THREE.Color(.32,.125,.024);
export function dayLightColour({day,warm}) { return sun.copy(moon).lerp(daylight,day).lerp(evening,warm*day); }
export function lampColour(a) { return lamp.setRGB(1.75,.71,.18).lerp(ember,1-a); }
export function createHorizon(scene) {
  const high = uniform(new THREE.Color()), low = uniform(new THREE.Color()), tint = uniform(new THREE.Color());
  const light=uniform(new THREE.Vector3()), time=uniform(0);
  const D=normalize(positionWorld.sub(cameraPosition)), facing=max(0,dot(D,light));
  const streak = sin(D.x.mul(12).add(D.z.mul(18)).add(time.mul(.022))).mul(.018).mul(smoothstep(.04,.3,D.y));
  scene.backgroundNode = mix(low,high,smoothstep(.012,.77,D.y.add(streak)))
    .add(tint.mul(facing.pow(19).mul(.17).add(facing.pow(400).mul(.48)).add(smoothstep(.99947,.9996,facing).mul(1.8))));
  const twilight = new THREE.Color(0x674969), blue = new THREE.Color(0x66abd4), night = new THREE.Color(0x122044);
  const clouds=new THREE.Color(0x6a7981), dust=new THREE.Color(0xd0995b);
  function frame(hour,l,t,wet,storm) {
    const {day,warm} = hour;
    light.value.copy(l); time.value=t;
    tint.value.copy(dayLightColour(hour)).multiplyScalar((1-.68*wet)*(1-.73*storm));
    high.value.copy(night).lerp(blue,day).lerp(twilight,warm*.8).lerp(clouds,.78*wet).lerp(dust,.85*storm);
    low.value.copy(dark).lerp(noon,day).lerp(dusk,warm*.92*day).lerp(clouds,.68*wet).lerp(dust,.82*storm);
    scene.fog.color.copy(low.value); scene.background.copy(low.value);
  }
  return { frame };
}
