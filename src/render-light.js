import * as THREE from 'three';
import { Fn, positionGeometry, positionLocal, materialColor, vec3, vec4, sin, cos, smoothstep } from 'three/tsl';
import { backlight, pushBlades } from './foliage.js';
import { LIGHT, lighting, skyAt, weatherFx, moisture } from './fxprefs.js';
import { dayLightColour, lampColour, createHorizon } from './render-sky.js';
import { daylight, lanternPower, paintLights, windForce, cityProbes, irradiancePower } from './light-field.js';
import { lightProbe, temperature } from './sky-probe.js';
import { BUILDING_H } from './render-models.js';
import { updateAir } from './atmosphere.js';
import { dustAmount, rainAmount, groundWetness } from './building-detail.js';
import { lightDirection } from './render-water.js';
import { crafted } from './crafted.js';
import { tileHash } from './core.js';
import { BUILDINGS } from './defs.js';

const lit = new Set(['market','hovel','keep','barracks','chapel','chaikhana','bathhouse','garden','university',
  'observatory','cathedral','bazaar','kalyan','shahizinda','madrasa','mercpost','stables','reservoir','barracks']);
const greens = new Set(['palm','palm2','palmcluster','shrub','shrub2','reeds','cattails','grass','drygrass','grassstrip','scrubpatch','teafield']);
export function plantMaterial(name, source, geo, tick) {
  if (!greens.has(name)) return source;
  const small=!name.startsWith('palm');
  const grass=['grass','grassstrip','drygrass'].includes(name);
  const mat = new THREE.MeshStandardNodeMaterial({
    map:source.map, vertexColors:source.vertexColors, color:source.color, alphaTest:source.alphaTest,
    alphaToCoverage:source.alphaTest>0,side:source.alphaTest>0?THREE.DoubleSide:source.side,
    normalMap:source.normalMap, normalScale:source.normalScale,
  });
  // Sunlit blades should sit in the same value range as the grass underneath.
  if(source.map && grass)mat.color.multiply(new THREE.Color(.39,.46,.39));
  else mat.color.multiply(new THREE.Color(.94,1.04,.89));
  if (!geo.boundingBox) geo.computeBoundingBox();
  const top = Math.max(.02,geo.boundingBox.max.y);
  const amplitude = Math.min(.09,.044*top);
  const height=smoothstep(.03*top,.91*top,positionGeometry.y);
  const shade=height.mul(small?.46:.19).add(small?.59:.81).mul(rainAmount.mul(.14).oneMinus());
  mat.colorNode=materialColor.mul(vec4(vec3(shade),1));
  mat.roughnessNode=height.mul(-.1).add(.84).sub(rainAmount.mul(.25));
  mat.emissiveNode=backlight(height);
  mat.positionNode = Fn(() => {
    // At this stage positionLocal includes the instance matrix. Bend each
    // crown in world space with the same gusts, keeping the roots planted.
    const p = positionLocal.toVar(), w = smoothstep(.08*top,top,positionGeometry.y);
    const gust = p.x.mul(.91).add(p.z.mul(.37)).sub(tick.mul(1.37));
    const bend = sin(gust).mul(.64).add(cos(gust.mul(1.77).add(tick.mul(1.85))).mul(.27)).add(.19);
    const flutter = sin(p.z.mul(7).add(p.x.mul(4)).sub(tick.mul(4.3))).mul(.146);
    p.addAssign(vec3(bend,flutter.mul(.25),bend.mul(.46).add(flutter)).mul(w.mul(w).mul(amplitude).mul(windForce)));
    if(small)p.addAssign(pushBlades(p,w.mul(positionGeometry.y).mul(grass?1:.45)));
    return p;
  })();
  return mat;
}
function glowMaterial() {
  const size=64, data=new Uint8Array(size*size*4);
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const d=Math.min(1,Math.hypot((x+.5)/32-1,(y+.5)/32-1));
    data.set([255,121,36,Math.round(255*Math.exp(-d*5)*(1-d*d))],(y*size+x)*4);
  }
  const map=new THREE.DataTexture(data,size,size); map.magFilter=THREE.LinearFilter; map.needsUpdate=true;
  return new THREE.MeshBasicMaterial({ map, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
}
export function createLighting(scene, sun, sky, Inst, ChunkInst) {
  const horizon = createHorizon(scene);
  const globe = new THREE.LightProbe(), probes=cityProbes();
  scene.add(globe);
  const postMat = new THREE.MeshStandardMaterial({vertexColors:true,metalness:.27,roughness:.65,flatShading:true});
  const lamp = new ChunkInst(scene,crafted('lantern'),postMat,128,{cast:true,receive:true});
  lamp.setLod(crafted('lanternFar'));
  const glassMat = new THREE.MeshBasicMaterial({color:0xfcc46c});
  const glass = new ChunkInst(scene,crafted('lanternGlass'),glassMat,128);
  const halo = new Inst(scene,new THREE.PlaneGeometry(1,1),glowMaterial(),64);
  halo.mesh.userData.noMirror=true;
  const droplets = new Inst(scene,new THREE.BoxGeometry(.006,.161,.006).rotateZ(-.18),
    new THREE.MeshBasicMaterial({ color:0xb1cfe3, opacity:.56, transparent:true, depthWrite:false }),256);
  const lights = [0,1].map(() => {
    const light=new THREE.PointLight(new THREE.Color(...temperature(2420)),0,2.7,2);
    scene.add(light); return light;
  });
  let points=[], lastState, nav, hour, previous='', angleOverride = null;
  function refresh(s) {
    points=[]; lamp.begin(); glass.begin();
    for (const b of s.buildings.values()) {
      if (!lit.has(b.type) && !BUILDINGS[b.type]?.monument && b.type !== 'road') continue;
      const road=b.type==='road';
      if (road && ((b.x*3+b.y*5)%7 !== 1 || tileHash(b.y,b.x)<.54)) continue;
      // Road lights go only on a verge, clear of the main walking line.
      if (road && points.some(p=>p.road && (p.x-b.x-.5)**2+(p.z-b.y-.5)**2 < 15)) continue;
      const a = (b.rot || 0)*Math.PI/2, c=Math.cos(a), v=Math.sin(a);
      const n = road ? 1 : b.w>2 ? 2 : 1;
      for (let i=0;i<n;i++) {
        const u=(i?-1:1)*(road ? .368:Math.min(b.w*.33,.79)), z0=road ? .364:b.h/2+.076;
        const x=b.x+b.w*.5+u*c+z0*v, z=b.y+b.h*.5+z0*c-u*v;
        const height = road ? .87 : b.w>=3 ? 1.18 : .92;
        if (points.some(p=>(p.x-x)**2+(p.z-z)**2<.24)) continue;
        lamp.put(lamp.next(),x,.014,z,a,height,height,height);
        glass.put(glass.next(),x,.014,z,a,height,height,height);
        points.push({x,z,road,y:.615*height+.016,phase:tileHash(b.id,i)*12});
      }
    }
    lamp.end(); glass.end(); paintLights(points); lastState=s; nav=s.navVersion;
  }
  function frame(s,cam,camera,t,range,low,quality='Auto',activeSun=sun) {
    sun=activeSun;
    if (s !== lastState || nav !== s.navVersion) refresh(s);
    hour = skyAt(s.time, angleOverride || lighting());
    const storm=weatherFx() && s.storm>s.time ? 1 : 0;
    const wet=weatherFx() && s.rainUntil>s.time ? Math.min(1,(s.rainUntil-s.time)/5) : 0;
    rainAmount.value=wet; dustAmount.value=.16+.55*storm; windForce.value=1+1.55*storm+wet*.6;
    groundWetness.value=moisture(s.time,s.rainUntil,weatherFx());
    const {day, warm, lamps, azimuth, height} = hour;
    daylight.value=day;
    const haze=1-.37*wet-.31*storm;
    sun.intensity=(1.34+day*1.41-.56*warm)*haze;
    sun.color.copy(dayLightColour(hour));
    lightProbe(hour,globe.sh.coefficients);
    globe.intensity=.33+.43*day;
    sky.intensity=.94-.14*day;
    sky.color.setHex(0x9ab8ea).lerp(new THREE.Color(0xdde6f2),day);
    sky.groundColor.setHex(0x45496e).lerp(new THREE.Color(0xb88a58),day);
    const l=lightDirection.value.set(Math.sin(azimuth),height,Math.cos(azimuth)).normalize();
    sun.position.copy(l).multiplyScalar(49).add(sun.target.position);
    probes.frame(s,BUILDING_H,{color:sun.color,intensity:sun.intensity,direction:l},low,quality);
    sky.intensity-=.055*day*irradiancePower.value;
    horizon.frame(hour,l,t,wet,storm);
    scene.fog.near*=haze; scene.fog.far*=haze;
    updateAir(scene,hour,sun,l,t,wet,storm,low?'Low':quality,weatherFx());
    lamp.lodPick(camera.position,range);
    const power=lamps*(.96 + .025*Math.sin(t*5.1)+.018*Math.cos(t*9.3));
    lanternPower.value=power;
    glassMat.color.copy(lampColour(power));
    halo.mat.opacity=power*1.32;
    halo.begin();
    let a=null,b=null,d1=Infinity,d2=Infinity;
    if (power>.01) for (const pt of points) {
      const d=(pt.x-cam.x)**2+(pt.z-cam.y)**2;
      if (d>Math.max(14,cam.dist*1.2)**2) continue;
      if (d<d1) { b=a;d2=d1;a=pt;d1=d; } else if (d<d2) { b=pt;d2=d; }
      const m=camera.matrixWorld.elements, j=halo.next(),size=1.34+.09*Math.sin(t*6+pt.phase);
      halo.put(j,pt.x+.064*m[8],pt.y+.064*m[9],pt.z+.064*m[10],0,1,1,1);
      for (let k=0;k<12;k++) halo.M[16*j+k]=m[k]*size;
    }
    halo.end();
    for (let i=0;i<lights.length;i++) {
      const light=lights[i], pt=i?b:a;
      if (pt && cam.dist<24 && !low) {
        light.position.set(pt.x,pt.y,pt.z);
        light.intensity=power*(.77+.09*Math.cos(8*t+pt.phase))*Math.min(1,(24-cam.dist)/6);
      } else light.intensity=0;
    }
    droplets.begin();
    if (wet>0 && !low) {
      const r=Math.min(cam.dist*1.16,22);
      for (let i=0;i<220*wet;i++) {
        const seed=tileHash(i,97), h=8-(8*seed+t*(8+seed*3))%8;
        droplets.put(droplets.next(),cam.x+(tileHash(5,i)-.5)*r-h*.18,h,cam.y+(tileHash(i,75)-.5)*r,0,1,1,1);
      }
    }
    droplets.end();
    const key=[angleOverride || lighting(),storm,wet>0].join();
    if (key !== previous) { previous=key; sun.shadow.needsUpdate=true; }
  }
  return { frame, lamp, glass, halo, lights, globe, probes, get hour() { return hour; },
    setOverride(value) { angleOverride=LIGHT.includes(value)?value:null; } };
}
