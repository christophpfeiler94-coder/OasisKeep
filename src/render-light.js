import * as THREE from 'three';
import { Fn, dot, mix, positionWorld, normalWorldGeometry, positionGeometry, positionLocal, materialColor, attribute, vec3, vec4, sin, cos, smoothstep } from 'three/tsl';
import { backlight, pushBlades, bladeNormal, sealEdges, hardCut } from './foliage.js';
import { LIGHT, lighting, skyAt, weatherFx, moisture, risingHeat } from './fxprefs.js';
import { hotAir } from './render-exposure.js';
import { seasonIndex } from './town.js';
import { rotateReflections } from './render-reflections.js';
import { dayLightColour, lampColour, createHorizon } from './render-sky.js';
import { daylight, lanternPower, paintLights, windForce, breeze, approach, cityProbes, irradiancePower } from './light-field.js';
import { lightProbe, temperature } from './sky-probe.js';
import { BUILDING_H } from './render-models.js';
import { updateAir } from './atmosphere.js';
import { NearLight } from './near-light.js';
import { dustAmount, rainAmount, groundWetness } from './building-detail.js';
import { lightDirection } from './render-water.js';
import { homeLevel, isHome } from './homes.js';
import { crafted } from './crafted.js';
import { loadLanterns, flameTime } from './lanterns.js';
import { tileHash } from './core.js';
import { BUILDINGS } from './defs.js';
import { precipitation } from './render-precipitation.js';
import { snowAt } from './snow.js';
import { settledSnow, roofSnow, snowTint } from './render-snow.js';

// lamp posts of the citadel (keep upgraded to the Ark): at the foot of its stair, not on the keep's 3x3 inside the walls
let arkLamps = null;
export function setArkLamps(spots) { arkLamps = spots; }
const lit = new Set(['market','hovel','keep','barracks','chapel','chaikhana','bathhouse','garden','university',
  'observatory','cathedral','bazaar','kalyan','shahizinda','madrasa','mercpost','stables','reservoir','barracks']);
const greens = new Set(['palm','palm2','palmcluster','shrub','shrub2','reeds','cattails','grass','drygrass','grassstrip','scrubpatch','wheat','tea','clover']);
// Stone of the land: graded to the ground it stands on. [share of its own hue kept, tint, how much sand lies on it]
const strata={rock:[.42,[.86,.735,.53],.34],cliff:[.42,[.88,.765,.575],.34],cliff2:[.42,[.88,.765,.575],.34],
  ruinarch:[.75,[.93,.86,.76],.34],ruinpillar:[.75,[.93,.86,.76],.3],ruinstairs:[.75,[.93,.86,.76],.45],ruinwall:[.75,[.93,.86,.76],.4]};
const sandy=vec3(.60,.375,.185);
const exposed=new Set(['rock','cliff','cliff2','ruinarch','ruinpillar','ruinstairs','ruinwall','bridge','palmlog']);
export function plantMaterial(name, source, geo, tick) {
  if(exposed.has(name)){
    const mat=new THREE.MeshLambertNodeMaterial({map:source.map,color:source.color,side:source.side,
      alphaTest:source.alphaTest,normalMap:source.normalMap});
    let paint=source.vertexColors?materialColor.rgb.mul(attribute('color','vec3')):materialColor.rgb;
    if(strata[name]){
      // Less orange than the scan, drifted sand on every ledge, and a foot buried in the sand it weathers into.
      const [hue,tint,drifted]=strata[name],[r,g,b]=tint,p=positionWorld;
      const mineral=dot(paint,vec3(.35,.5,.15));
      const uneven=sin(p.x.mul(5.3).add(sin(p.z.mul(3.7)).mul(1.4))).mul(sin(p.z.mul(4.9).add(sin(p.x.mul(2.9)).mul(1.3)))).mul(.5).add(.5);
      paint=mix(vec3(mineral),paint,hue).mul(vec3(r,g,b).mul(1.18));
      const ledge=smoothstep(.62,.95,normalWorldGeometry.y).mul(uneven.mul(.7).add(.3)).mul(drifted);
      const foot=smoothstep(.01,.15,p.y.add(uneven.mul(-.07)).add(.02)).oneMinus();
      paint=mix(paint,sandy.mul(mineral.mul(.5).add(.78)),ledge.max(foot.mul(.78)));
    }
    const exposedFace=smoothstep(.03,.25,positionGeometry.y);
    const grain=sin(positionGeometry.x.mul(7).add(positionGeometry.z.mul(11))).mul(.17).add(.5);
    mat.colorNode=vec4(snowTint(paint,roofSnow(grain,exposedFace),grain),materialColor.a);
    return mat;
  }
  if (!greens.has(name)) return source;
  const small=!name.startsWith('palm');
  const grass=['grass','grassstrip','drygrass','clover'].includes(name);
  const mat = new THREE.MeshStandardNodeMaterial({
    map:source.map, color:source.color, alphaTest:source.alphaTest,
    alphaToCoverage:source.alphaTest>0,side:source.alphaTest>0?THREE.DoubleSide:source.side,
    normalMap:source.normalMap, normalScale:source.normalScale,
  });
  if(mat.alphaToCoverage){sealEdges(mat);mat.alphaTestNode=hardCut.mul(.2).add(source.alphaTest);}
  // Sunlit blades should sit in the same value range as the grass underneath.
  if(source.map && grass)mat.color.multiply(new THREE.Color(.39,.46,.39));
  else mat.color.multiply(new THREE.Color(.94,1.04,.89));
  if (!geo.boundingBox) geo.computeBoundingBox();
  const top = Math.max(.02,geo.boundingBox.max.y);
  const amplitude = Math.min(.09,.044*top);
  const height=smoothstep(.03*top,.91*top,positionGeometry.y);
  const shade=height.mul(small?.46:.19).add(small?.59:.81).mul(rainAmount.mul(.14).oneMinus());
  const frost=roofSnow(height,height).mul(grass?.57:.61);
  const paint=source.vertexColors&&geo.getAttribute('color')?
    materialColor.rgb.mul(attribute('color','vec3')):materialColor.rgb;
  mat.colorNode=vec4(snowTint(paint.mul(shade),frost,height),materialColor.a);
  mat.roughnessNode=height.mul(-.1).add(.84).sub(rainAmount.mul(.25));
  if(grass&&!source.normalMap)mat.normalNode=bladeNormal(name==='clover'?.81:.47);
  mat.emissiveNode=backlight(height,grass);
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
  let panes=null;
  loadLanterns().then(kit=>{
    if(!kit)return;
    const {metal,glass:clear,mat,distant,pane,bright}=kit.street;
    for(const [batch,geom,skin] of [[lamp,metal[0],mat],[glass,clear[0],pane]]){
      batch.geom=geom;batch.mat=skin;
      for(const m of batch.cells.values()){m.geometry=geom;m.material=skin;}
    }
    lamp.mid=metal[1];lamp.distant=distant;lamp.extent=.5;lamp.setLod(metal[2]);
    panes=new Map(metal.map((g,i)=>[g,[clear[i],i?bright:pane]]));      // far off, the pierced screens are painted on the panes
  });
  const halo = new Inst(scene,new THREE.PlaneGeometry(1,1),glowMaterial(),64);
  halo.mesh.userData.noMirror=true;
  const fall=precipitation(scene,BUILDING_H);
  const lights = [0,1].map(() => {
    const light=new NearLight(new THREE.Color(...temperature(2420)),0,2.7,2);
    scene.add(light); return light;
  });
  let points=[], lastState, nav, hour, previous='', angleOverride = null;
  function refresh(s) {
    points=[]; lamp.begin(); glass.begin();
    for (const b of s.buildings.values()) {
      if (isHome(b) && homeLevel(b)<2) continue; // a hovel has no lamp of its own
      if (!lit.has(b.type) && !BUILDINGS[b.type]?.monument && b.type !== 'road') continue;
      const road=b.type==='road';
      if (road && ((b.x*3+b.y*5)%7 !== 1 || tileHash(b.y,b.x)<.54)) continue;
      // Road lights go only on a verge, clear of the main walking line.
      if (road && points.some(p=>p.road && (p.x-b.x-.5)**2+(p.z-b.y-.5)**2 < 15)) continue;
      const a = (b.rot || 0)*Math.PI/2, c=Math.cos(a), v=Math.sin(a);
      if (b.type === 'keep' && b.ark && arkLamps) {
        for (const [u, z0] of arkLamps) {
          const x=b.x+b.w*.5+u*c+z0*v, z=b.y+b.h*.5+z0*c-u*v;
          lamp.put(lamp.next(),x,.014,z,a,1.18,1.18,1.18); glass.put(glass.next(),x,.014,z,a,1.18,1.18,1.18);
          points.push({x,z,road:false,y:.615*1.18+.016,phase:tileHash(b.id,points.length)*12});
        }
        continue;
      }
      const n = road ? 1 : b.w>2 ? 2 : 1;
      for (let i=0;i<n;i++) {
        const u=(i?-1:1)*(road ? .368:b.type==='market' ? .95:Math.min(b.w*.33,.79)), z0=road ? .364:b.h/2+.076;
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
  // Weather builds up and dies down over a few seconds instead of switching (t stops while the game is paused).
  let seen=-1, gale=0, soaked=0, sky0=null;
  function frame(s,cam,camera,t,range,low,quality='Auto',activeSun=sun,burning=[]) {
    sun=activeSun;
    if (s !== lastState || nav !== s.navVersion) refresh(s);
    hour = skyAt(s.time, angleOverride || lighting());
    const lapse=sky0===s?Math.min(.25,Math.max(0,t-seen)):1e3;
    sky0=s; seen=t;
    const storm=gale=approach(gale,weatherFx() && s.storm>s.time ? 1 : 0,lapse/3.2);
    const wet=soaked=approach(soaked,weatherFx() && s.rainUntil>s.time ? Math.min(1,(s.rainUntil-s.time)/5) : 0,lapse/2.4);
    const snow=snowAt(s,weatherFx()),overcast=Math.max(wet,snow.sky*.8);
    settledSnow.value=snow.depth;
    rainAmount.value=wet; dustAmount.value=(.16+.55*storm)*(1-snow.depth); windForce.value=(1+1.55*storm+overcast*.6)*breeze(t);
    groundWetness.value=moisture(s.time,s.rainUntil,weatherFx());
    hotAir.value.set(risingHeat(hour,seasonIndex(s),groundWetness.value,overcast,storm,snow.depth),t);
    const {day, warm, lamps, azimuth, height} = hour;
    daylight.value=day;
    const haze=1-.37*overcast-.31*storm;
    rotateReflections(hour,t,haze);
    sun.intensity=(1.34+day*1.41-.56*warm)*haze;
    sun.color.copy(dayLightColour(hour));
    lightProbe(hour,globe.sh.coefficients);
    globe.intensity=.33+.43*day;
    sky.intensity=.94-.14*day;
    sky.color.setHex(0x9ab8ea).lerp(new THREE.Color(0xdde6f2),day);
    sky.groundColor.setHex(0x45496e).lerp(new THREE.Color(0xb88a58),day);
    if(snow.depth>0)sky.groundColor.lerp(new THREE.Color(0xa6c6d9),snow.depth*(.4+.46*day));
    const l=lightDirection.value.set(Math.sin(azimuth),height,Math.cos(azimuth)).normalize();
    sun.position.copy(l).multiplyScalar(49).add(sun.target.position);
    probes.frame(s,BUILDING_H,{color:sun.color,intensity:sun.intensity,direction:l},low,quality);
    sky.intensity-=.055*day*irradiancePower.value;
    horizon.frame(hour,l,t,overcast,storm);
    scene.fog.near*=haze; scene.fog.far*=haze;
    updateAir(scene,hour,sun,l,t,overcast,storm,low?'Low':quality,weatherFx());
    lamp.lodPick(camera.position,range);
    if(panes)for(const [k,m] of lamp.cells){const g=glass.cells.get(k);if(g&&m.count)[g.geometry,g.material]=panes.get(m.geometry);}
    flameTime.value=t;
    const power=lamps*(.96 + .025*Math.sin(t*5.1)+.018*Math.cos(t*9.3));
    lanternPower.value=power;
    glassMat.color.copy(lampColour(power));
    halo.begin();
    let a=null,b=null,d1=Infinity,d2=Infinity,eye=9;
    if (power>.01) for (const pt of points) {
      const d=(pt.x-cam.x)**2+(pt.z-cam.y)**2;
      if (d>Math.max(14,cam.dist*1.2)**2) continue;
      if (d<d1) { b=a;d2=d1;a=pt;d1=d; } else if (d<d2) { b=pt;d2=d; }
      // The glow hangs in the air just behind the lantern, whose dome and bars stay dark and sharp against it.
      eye=Math.min(eye,Math.hypot(camera.position.x-pt.x,camera.position.y-pt.y,camera.position.z-pt.z));
      const m=camera.matrixWorld.elements, j=halo.next(),size=1.34+.09*Math.sin(t*6+pt.phase);
      halo.put(j,pt.x-.12*m[8],pt.y-.12*m[9],pt.z-.12*m[10],0,1,1,1);
      for (let k=0;k<12;k++) halo.M[16*j+k]=m[k]*size;
    }
    halo.end();
    // From a few steps away one sees the flame itself. The haze round it is for the view from above.
    halo.mat.opacity=power*(.05+1.27*Math.min(1,Math.max(0,(eye-1.2)/7)));
    // Let fire borrow the nearest local lights, including in daylight.
    // Keeping the light count fixed avoids recompiling all lit materials.
    for (const pt of burning) {
      if(pt.id==='camp')continue;
      const d=((pt.x-cam.x)**2+(pt.z-cam.y)**2)/(4*(pt.reach||pt.width)**2);
      if(d<d1){b=a;d2=d1;a=pt;d1=d;}
      else if(d<d2){b=pt;d2=d;}
    }
    for (let i=0;i<lights.length;i++) {
      const light=lights[i], pt=i?b:a;
      if (pt && cam.dist<24 && !low) {
        const flame=!!pt.width,wide=pt.reach||pt.width;
        const intensity=flame?pt.amount*(pt.reach?.6-.35*day:pt.width)*(2.5+.43*Math.cos(12.1*t+pt.seed)+.26*Math.sin(29*t)):
          power*(.77+.09*Math.cos(8*t+pt.phase));
        if(flame)light.color.setHex(pt.reach?0xff8a3c:0xff7624);
        else light.color.setRGB(...temperature(2420));
        light.distance=flame?wide*2.7:2.7;
        light.position.set(pt.x,pt.y+(pt.reach?.17:flame?pt.width*.43:0),pt.z);
        light.intensity=intensity*Math.min(1,(24-cam.dist)/6);
      } else light.intensity=0;
    }
    fall.frame(s,cam,t,wet,snow.sky,day,low?'Low':quality);
    const key=[angleOverride || lighting(),storm>0,overcast>0].join();
    if (key !== previous) { previous=key; sun.shadow.needsUpdate=true; }
  }
  return { frame, relight() { nav=-1; }, lamp, glass, halo, lights, globe, probes, get hour() { return hour; },
    setOverride(value) { angleOverride=LIGHT.includes(value)?value:null; } };
}
