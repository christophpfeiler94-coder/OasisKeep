// Small gravity waves in world space with dispersive phase speeds. The CPU
// height field adds impacts and rain. Finer capillaries are filtered in screen
// space to avoid distant glitter. Both backends use the same wave spectrum.
import { waterMask } from './sight.js';
import * as THREE from 'three';
import { Fn, glslFn, wgslFn, uniform, positionWorld, positionGeometry, cameraPosition, cameraViewMatrix,
  screenUV, texture, texture3D, attribute, vec2, vec3, vec4, float, mix, clamp, smoothstep, length, normalize,
  dot, sin, exp, refract, reflect, dFdx, dFdy, max, min, mat2 } from 'three/tsl';
import { MAP_W, MAP_H } from './defs.js';
import { daylight, windForce, lamplight } from './light-field.js';
import { rainAmount } from './building-detail.js';
import { createRipples, bankDistances, currents, distanceAt } from './water-physics.js';
import { SIZE, FRAMES, SIDE, PERIOD, spectrum } from './water-spectrum.js';
import { waveField } from './wave-field.js';

const wavesGL = glslFn(`
vec3 oasisWaves(vec2 p, float t, float fine) {
  vec3 a = vec3(dot(p,vec2(4.5,2.1)), dot(p,vec2(-3.2,7.8)), dot(p,vec2(1.7,-2.4))) - vec3(2.42,3.15,1.87)*t;
  vec3 b = vec3(21.3*p.x+6.6*p.y, 13.8*p.y-10.7*p.x, 23.5*p.y+7.0*p.x) - t*vec3(5.1,-4.54,5.36) + 1.65*sin(a.yzx);
  vec3 lo = cos(a);
  vec3 hi = fine*cos(b);
  vec2 slope = lo.x*vec2(-.031,-.014) + lo.y*vec2(.011,-.027) + lo.z*vec2(-.008,.011)
             + hi.x*vec2(-.034,-.010) + hi.y*vec2(.011,-.014) + hi.z*vec2(-.004,-.013);
  return vec3(slope, 0.5 + dot(sin(a), vec3(.22,.118,.15)));
}
`);
const wavesGPU = wgslFn(`
fn oasisWaves(p: vec2<f32>, t: f32, fine: f32) -> vec3<f32> {
  let a = vec3<f32>(dot(p,vec2<f32>(4.5,2.1)), dot(p,vec2<f32>(-3.2,7.8)), dot(p,vec2<f32>(1.7,-2.4))) - vec3<f32>(2.42,3.15,1.87)*t;
  let b = vec3<f32>(21.3*p.x+6.6*p.y, 13.8*p.y-10.7*p.x, 23.5*p.y+7.0*p.x) - t*vec3<f32>(5.1,-4.54,5.36) + 1.65*sin(a.yzx);
  let lo = cos(a);
  let hi = fine*cos(b);
  let slope = lo.x*vec2<f32>(-.031,-.014) + lo.y*vec2<f32>(.011,-.027) + lo.z*vec2<f32>(-.008,.011)
            + hi.x*vec2<f32>(-.034,-.010) + hi.y*vec2<f32>(.011,-.014) + hi.z*vec2<f32>(-.004,-.013);
  return vec3<f32>(slope, 0.5 + dot(sin(a), vec3<f32>(.22,.118,.15)));
}
`);
export const waves = Fn(([p,t,fine],{ renderer }) => (renderer.backend.isWebGPUBackend ? wavesGPU : wavesGL)(p,t,fine));
export const lightDirection = uniform(new THREE.Vector3(-30,32,20).normalize());
// Colour of deep and shallow water, and of the zenith it mirrors. Ultra Fidelity sets its own (src/ultra/).
export const waterTone={deep:uniform(new THREE.Vector3(.008,.113,.154)),shoal:uniform(new THREE.Vector3(.039,.285,.255)),zenith:uniform(new THREE.Vector3(.098,.39,.66)),clear:uniform(new THREE.Vector3(2.40,1.27,.94))};
export const WATER_LEVEL=.016;const level=WATER_LEVEL;
const world=vec2(MAP_W,MAP_H);
function surfaceGeometry(distances) {
  const pos=[], index=[], flow=[], n=4;
  const map=currents(distances,MAP_W,MAP_H);
  const u=map.filter((_,i)=>!(i&1)),v=map.filter((_,i)=>i&1);
  // Include a shore margin so the swash can move a little beyond a tile.
  // Emit geometry only around actual water, never across the whole desert.
  for(let y=0;y<MAP_H;y++) for(let x=0;x<MAP_W;x++) {
    if(distances[y*MAP_W+x]<-1) continue;
    const start=pos.length/3;
    for(let j=0;j<=n;j++) for(let i=0;i<=n;i++) {
      pos.push(x+i/n,level,y+j/n);
      flow.push(distanceAt(u,MAP_W,MAP_H,x+i/n,y+j/n),distanceAt(v,MAP_W,MAP_H,x+i/n,y+j/n));
      if(i<n && j<n) {
        const a=start+j*(n+1)+i,b=a+n+1;
        index.push(a,b,a+1,b,b+1,a+1);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('current',new THREE.Float32BufferAttribute(flow,2));
  geo.setIndex(index);
  if(pos.length){geo.computeVertexNormals();geo.computeBoundingSphere();geo.boundingSphere.radius+=.05;}
  return geo;
}
function data(pixels,size,repeat=false) {
  const tex=new THREE.DataTexture(pixels,size,size);
  tex.magFilter=tex.minFilter=THREE.LinearFilter;
  if(repeat) {
    tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
    tex.minFilter=THREE.LinearMipmapLinearFilter;tex.generateMipmaps=true;
    tex.anisotropy=4;
  }
  tex.needsUpdate=true;
  return tex;
}
// Give reservoirs, channels and the lake the same water IOR and highlights.
export function liquid() {
  return new THREE.MeshPhysicalNodeMaterial({roughness:.165,metalness:0,ior:1.333});
}
export const waterNormal=slope=>normalize(vec3(slope.x,1,slope.y));
export const viewNormal=N=>normalize(cameraViewMatrix.mul(vec4(N,0)).xyz);
export const dielectric=(N,V)=>clamp(dot(N,V),0,1).oneMinus().pow(5).mul(.97963).add(.02037);

// One capillary field for the oasis and for every basin (render-basin.js).
let field;
export const waterField=()=>field||=texture(data(waveField(),256,true));

function gravityWaves() {
  const zero=new Uint8Array(SIZE*SIZE*FRAMES*4).fill(128);
  const tex=new THREE.Data3DTexture(zero,SIZE,SIZE,FRAMES);
  tex.magFilter=tex.minFilter=THREE.LinearFilter;
  tex.wrapS=tex.wrapT=tex.wrapR=THREE.RepeatWrapping;
  tex.needsUpdate=true;
  // Keep the first render responsive. Restricted webviews may disallow
  // workers, in which case the same calculation runs just once on load.
  const supply=pixels=>{tex.image.data=pixels;tex.needsUpdate=true;};
  try{
    const worker=new Worker(new URL('./spectrum-worker.js',import.meta.url),{type:'module'});
    worker.onmessage=e=>supply(e.data);
    worker.onerror=e=>{e.preventDefault();worker.terminate();supply(spectrum());};
  }catch{supply(spectrum());}
  return texture3D(tex);
}

// Where a point of the water lies in the picture on the mirror, less where it would lie in one from here. Nothing, except while the
// mirror rests for a frame.
export const mirrorDrift=(looks,at)=>{
  const seen=look=>{const p=look.mul(vec4(at,1));return p.xy.div(p.w).mul(vec2(.5,-.5));};
  return seen(looks.drawn).sub(seen(looks.here));
};

function createSurface(time,banks,bed,sand,reflection,looks,target,patch,impulses,contacts,normals) {
  const mat=liquid();
  mat.transparent=true;mat.depthWrite=false;mat.alphaTest=.002;
  const normalMap=normals;
  const volume=gravityWaves();
  const fft=p=>volume.sample(vec3(p.mul(1/SIDE),time.mul(1/PERIOD))).level(0).sub(128/255);
  const contact=texture(impulses);
  const localUV=p=>p.sub(patch.xy).mul(patch.z).add(.5);
  const coast=uv=>banks.sample(uv).a.sub(.5).mul(8);
  const wind=windForce.sub(1).mul(.43).add(1);
  mat.positionNode=Fn(()=>{
    const xz=positionGeometry.xz;
    const long=waves(xz,time,float(0));
    const h=long.z.sub(.5).mul(.025);
    const depth=coast(xz.div(world));
    const reach=smoothstep(-.02,.52,depth);
    const shelter=smoothstep(.15,1.8,depth);
    // Gerstner orbits. The horizontal cosine is in quadrature with the
    // vertical sine in oasisWaves. Taper both at the tiled shoreline.
    const drift=long.xy.mul(-.135).mul(wind).mul(reach);
    const push=contact.sample(localUV(xz)).level(0).b.sub(128/255).mul(.09);
    const dy=clamp(h.add(fft(xz).b.mul(.032).mul(shelter)).mul(wind).add(push),-.012,.028).mul(reach);
    return positionGeometry.add(vec3(drift.x,dy,drift.y));
  })();
  const p=positionWorld.xz, V=normalize(cameraPosition.sub(positionWorld));
  const footprint=max(length(dFdx(p)),length(dFdy(p)));
  const fine=smoothstep(.011,.096,footprint).oneMinus();
  const wave=waves(p,time,fine);
  const rot=mat2(.8,-.6,.6,.8);
  const swell=fft(p),stream=attribute('current','vec2');
  // Overlapping advection phases remove stretch in bends and hide resets.
  const phase=time.mul(.28).fract(),cross=phase.add(.5).fract();
  const warped=p.add(wave.xy.mul(.14));
  const currentUV=warped.mul(.48).sub(time.mul(vec2(.036,.012)));
  const a=mix(normalMap.sample(currentUV.sub(stream.mul(phase).mul(1.7))),
    normalMap.sample(currentUV.sub(stream.mul(cross).mul(1.7))),phase.mul(2).sub(1).abs());
  const b=normalMap.sample(rot.mul(warped).mul(.81).add(time.mul(vec2(.028,-.074))));
  const width=coast(p.div(world));
  const shoreBreak=normalMap.sample(p.mul(.075)).g.sub(.5).mul(.36)
    .add(normalMap.sample(p.mul(.015)).r.sub(.5).mul(.95));
  const wet=width.add(shoreBreak);
  const runup=wave.z.sub(.48).mul(.094).add(sin(time.mul(1.7).add(wet.mul(18))).mul(.018));
  const swash=wet.add(runup);
  const micro=a.rg.sub(.5).add(rot.mul(b.rg.sub(.5)).mul(.72));
  const impacts=contact.sample(localUV(p));
  const spectral=smoothstep(.15,1.8,width).mul(smoothstep(.06,.3,footprint).oneMinus());
  const slope=wave.xy.add(micro.mul(.163).mul(fine)).add(swell.rg.mul(.18).mul(spectral)).mul(wind)
    .mul(smoothstep(0,.37,swash).mul(.51).add(.49))
    .add(impacts.rg.sub(128/255).mul(.92));
  const N=waterNormal(slope),f=dielectric(N,V);
  const R=reflect(V.negate(),N);
  const ray=refract(V.negate(),N,float(1/1.333));
  // Shallow light refracts through a thin lens. Red light is absorbed first
  // as the two optical paths (sun to bed and bed to eye) become longer.
  const variation=normalMap.sample(p.mul(.009)).r.sub(.5);
  const depth=wet.max(0).mul(.53).min(2.25).mul(wave.z.mul(.045).add(.98)).mul(variation.mul(.82).add(1));
  const path=depth.div(max(.6,ray.y.negate()));
  const through=exp(waterTone.clear.negate().mul(path.add(depth.mul(.73))));
  const bedPos=p.add(ray.xz.mul(path)).sub(slope.mul(.029));
  const pebbles=bed.sample(bedPos.mul(.82)).rgb;
  const silt=sand.sample(bedPos.mul(.31)).rgb;
  const gravel=normalMap.sample(bedPos.mul(.026)).g;
  const bottom=mix(silt.mul(.72),pebbles,smoothstep(.14,.7,gravel).mul(.67).add(.28));
  const lightUV=bedPos.add(lightDirection.xz.mul(depth.mul(.55))).add(wave.xy.mul(.41));
  const causticA=normalMap.sample(lightUV.mul(.345).add(time.mul(vec2(.041,.019)))).b;
  const causticB=normalMap.sample(rot.mul(lightUV).mul(.29).sub(time.mul(vec2(.028,.021)))).b;
  const focal=causticA.add(causticB).sub(.57).sub(swell.a.mul(spectral).mul(.48))
    .mul(1.17).mul(daylight).mul(rainAmount.mul(.85).oneMinus());
  const lit=bottom.mul(vec3(.94,1.05,1.10)).mul(focal.mul(smoothstep(.01,.17,depth)).add(1));
  const water=mix(waterTone.deep,waterTone.shoal,exp(depth.mul(-1.3)));
  const contactShade=texture(contacts,p.div(world)).r;
  const body=mix(water,lit,through).mul(contactShade.mul(.63).oneMinus());
  const scattered=impacts.a.mul(.68).add(a.a.sub(.5)).add(b.a.sub(.5));
  const fringe=contactShade.mul(contactShade.oneMinus()).mul(.87);
  const foam=smoothstep(.003,.052,swash.abs()).oneMinus().mul(.42).add(fringe).mul(smoothstep(-.16,.41,scattered));
  mat.colorNode=mix(body,vec3(.76,.84,.74),foam).mul(f.oneMinus());
  mat.normalNode=viewNormal(N);
  const dx=dFdx(N),dy=dFdy(N);
  const variance=min(.12,dot(dx,dx).add(dot(dy,dy)).mul(.38));
  mat.roughnessNode=clamp(float(.132).add(variance).add(fine.oneMinus().mul(.135))
    .add(rainAmount.mul(.086)).add(foam.mul(.25)),.11,.53);
  // A mirrored camera supplies real scene radiance. Rotate the distortion
  // into camera space, and blend to a sky probe at the screen boundary.
  const offset=cameraViewMatrix.mul(vec4(slope.x,0,slope.y,0)).xy.mul(vec2(-.089,-.138));
  const uv=screenUV.flipX().add(offset).add(mirrorDrift(looks,positionWorld));
  const room=min(min(uv.x,uv.y),min(uv.x.oneMinus(),uv.y.oneMinus()));
  const mirror=texture(target.texture,clamp(uv,.001,.999)).rgb;
  const sky=mix(vec3(.81,.75,.60),waterTone.zenith,smoothstep(.06,.78,R.y))
    .mul(mix(vec3(.045,.1,.22),vec3(1),daylight));
  const reflected=mix(sky,mirror,reflection.mul(smoothstep(.002,.042,room)));
  mat.emissiveNode=reflected.mul(f).add(lamplight().mul(.25));
  mat.opacityNode=smoothstep(-.078,.075,swash);
  // Keep the same displaced silhouette and impact field even on Low. One
  // advected normal and one bed sample replace the full optical paths.
  const lean=new THREE.MeshLambertNodeMaterial({transparent:true,depthWrite:false,alphaTest:.002});
  const q=normalMap.sample(p.mul(.48).sub(time.mul(vec2(.037,.014))));
  const wobble=q.rg.sub(.5).mul(.17).mul(fine).add(impacts.rg.sub(128/255).mul(.82));
  const sn=waterNormal(wobble);
  const edge=width.add(q.b.sub(.49).mul(.067));
  const shallow=exp(edge.max(0).mul(-1.07));
  const mineral=bed.sample(p.add(wobble.mul(.52)).mul(.82)).rgb.mul(vec3(.74,1.08,1.12));
  const tint=mix(vec3(.012,.139,.174),mineral,shallow);
  const glint=dielectric(sn,V);
  lean.positionNode=mat.positionNode;
  lean.normalNode=viewNormal(sn);
  lean.colorNode=tint.mul(contactShade.mul(.63).oneMinus()).mul(glint.oneMinus());
  lean.emissiveNode=vec3(.44,.62,.78).mul(glint).mul(daylight.mul(.91).add(.09));
  lean.opacityNode=smoothstep(-.08,.085,edge);
  return {mat,lean};
}

export function createWater(scene,time,banks,bed,sand) {
  const view = new THREE.PerspectiveCamera();
  const target = new THREE.RenderTarget(4,4,{depthBuffer:true,samples:0,minFilter:THREE.LinearFilter,type:THREE.HalfFloatType});
  target.texture.name='Oasis reflection';
  const reflection=uniform(0), looks={drawn:uniform(new THREE.Matrix4()),here:uniform(new THREE.Matrix4())};
  const ripples=createRipples(), impulses=data(ripples.pixels,ripples.size);
  const patch=uniform(new THREE.Vector3(0,0,1/ripples.side));
  const sampleRate=8,width=MAP_W*sampleRate,rows=MAP_H*sampleRate;
  const stains=new Uint8Array(width*rows);
  const contacts=new THREE.DataTexture(stains,width,rows,THREE.RedFormat);
  contacts.minFilter=contacts.magFilter=THREE.LinearFilter;contacts.needsUpdate=true;
  const beginContacts=()=>stains.fill(0);
  const endContacts=()=>{contacts.needsUpdate=true;};
  function contact(x,y,radius,weight) {
    const u=x*sampleRate-.5,v=y*sampleRate-.5,r=radius*sampleRate+1;
    for(let j=Math.max(0,Math.floor(v-r));j<=Math.min(rows-1,v+r);j++)
      for(let i=Math.max(0,Math.floor(u-r));i<=Math.min(width-1,u+r);i++){
        const d=((i-u)**2+(j-v)**2)/(r*r);
        const k=j*width+i;
        stains[k]=Math.max(stains[k],weight*255*Math.max(0,1-d));
      }
  }
  const normals=waterField();
  const {mat,lean}=createSurface(time,banks,bed,sand,reflection,looks,target,patch,impulses,contacts,normals);
  const mesh=new THREE.Mesh(new THREE.BufferGeometry(),mat);
  function setDetail(on){mesh.material=on?mat:lean;}
  mesh.name='Oasis and canals';mesh.receiveShadow=true;mesh.visible=false;
  mesh.userData.noMirror=true;mesh.renderOrder=1;scene.add(mesh);
  const point=new THREE.Vector3(), tiles=[];
  const sight=waterMask(); let shore=[];                        // where water shows, for what can be mirrored in it
  let pits=[]; // trenches of pitch (pitch-pool.js) lie almost at the same level and look into the same mirror
  const pools=list=>{pits=list;};
  let wet, distances, previousTime, revisionNo=0;
  function track(mask) {
    const active=new Uint8Array(MAP_W*MAP_H);
    for(let i=0;i<active.length;i++)active[i]=+(mask[4*i+3]>170);
    if(!wet || active.some((v,i)=>wet[i]!==v)){
      wet=active;
      distances=bankDistances(wet,MAP_W,MAP_H);
      revisionNo++;
      mesh.geometry.dispose();mesh.geometry=surfaceGeometry(distances);
      tiles.length=0;
      for(let y=0;y<MAP_H;y+=4)for(let x=0;x<MAP_W;x+=4){
        let found=false;
        for(let j=0;j<4 && !found;j++)for(let i=0;i<4;i++)if(wet[(y+j)*MAP_W+x+i]){found=true;break;}
        if(found) tiles.push(new THREE.Sphere(new THREE.Vector3(x+2,0,y+2),3.1));
      }
      shore=[];
      for(let y=0;y<MAP_H;y+=2)for(let x=0;x<MAP_W;x+=2)
        if(wet[y*MAP_W+x]||wet[y*MAP_W+x+1]||wet[(y+1)*MAP_W+x]||wet[(y+1)*MAP_W+x+1])shore.push(new THREE.Sphere(new THREE.Vector3(x+1,level,y+1),2.9));   // with the strip the swash runs up
    }
    const raster=banks.raster;
    for(let i=0;i<active.length;i++)raster[4*i+3]=Math.round(255*(.5+distances[i]/8));
    banks.upload();
    mesh.visible=tiles.length>0;
  }
  function simulate(camera,now,near) {
    const dt=previousTime==null?0:Math.max(0,now-previousTime);
    previousTime=now;
    if(!near && !ripples.active)return;
    camera.getWorldDirection(point);
    point.multiplyScalar(camera.position.y/Math.max(.05,-point.y)).add(camera.position);
    ripples.centre(point.x,point.z,distances,MAP_W,MAP_H);
    patch.value.set(ripples.x,ripples.z,1/ripples.side);
    if(ripples.advance(dt,near?rainAmount.value:0)) impulses.needsUpdate=true;
  }
  // Oblique near plane in the reflected camera, as in Three's ReflectorNode.
  // Suppress underwater rock faces and the submerged ends of reed stems.
  const plane=new THREE.Plane(),clip=new THREE.Vector4(),q=new THREE.Vector4();
  function clipToSurface(renderer) {
    plane.setComponents(0,1,0,-level).applyMatrix4(view.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    const m=view.projectionMatrix.elements;
    q.set((Math.sign(clip.x)+m[8])/m[0],(Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14]);
    const d=clip.dot(q);
    if(Math.abs(d)<1e-6)return;
    clip.multiplyScalar(1/d);
    m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+(renderer.coordinateSystem===THREE.WebGPUCoordinateSystem?0:1);m[14]=clip.w;
    view.projectionMatrixInverse.copy(view.projectionMatrix).invert();
  }
  const clipped = new THREE.Frustum(), vp = new THREE.Matrix4();
  let stamp = -1, prev = '', seen, init = false, failed = false, captures = 0;
  // The camera under the water that sees what the lake mirrors.
  function aim(camera){
    view.copy(camera,false);view.position.y=2*level-camera.position.y;
    camera.getWorldDirection(point);point.y*=-1;
    view.up.set(0,-1,0);view.lookAt(point.add(view.position));view.updateMatrixWorld();
    looks.here.value.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse);
  }
  // rest: this frame has other work, so a mirror drawn a moment ago from nearly the same place may do up to three times more.
  const from=new THREE.Vector3(),facing=new THREE.Quaternion();let size='',rests=3;
  // The mirror prepares everything it sees once more. All of a town at one time holds up the game for a quarter of a second, so it takes in a
  // few new things a frame, over the sky, and shows itself once it has them all. Later a newcomer is mirrored a frame or two after it came.
  const known=new WeakSet(),NEW=5;let left=0,missing=0,full=0; // NEW: milliseconds a frame
  const some=(object,scene_,camera_,geometry,material,...rest)=>{
    if(known.has(object)){drawer.renderObject(object,scene_,camera_,geometry,material,...rest);return;}
    if(left<=0){missing++;return;}
    const t=performance.now();drawer.renderObject(object,scene_,camera_,geometry,material,...rest);known.add(object);left-=performance.now()-t;
  };
  let drawer=null;
  function paint(renderer, camera, terrain, now, pixels, revision, rest=false, whole=false) {
    reflection.value=0;
    if (!init) {renderer.initRenderTarget(target);init=true;}
    if(!tiles.length && !pits.length || !terrain.ground.visible) return;
    clipped.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);
    if(!(mesh.visible && tiles.some(sphere=>clipped.intersectsSphere(sphere))) && !pits.some(sphere=>clipped.intersectsSphere(sphere)))return;
    simulate(camera,now,pixels>0);
    if(!pixels || failed)return;
    const width=Math.min(pixels,renderer.domElement.width);
    const height=Math.max(1,Math.round(width/camera.aspect));
    // At rest update reflected poses at 10 Hz. Movement and building
    // placement invalidate immediately, so reflections remain registered.
    const k=[width,height,revisionNo,...camera.position,...camera.quaternion].join(',');
    if(full>=1 && !missing && prev===k && seen===revision && now>=stamp && now-stamp<.1){looks.here.value.copy(looks.drawn.value);reflection.value=1;return;}
    if(full>=1 && rest && rests<3 && seen===revision && size===width+'x'+height && now>=stamp && now-stamp<.07
      && from.distanceToSquared(camera.position)<.36 && Math.abs(facing.dot(camera.quaternion))>.9999){
      rests++;aim(camera);reflection.value=1;return;
    }
    prev=k;seen=revision;stamp=now;rests=0;size=width+'x'+height;from.copy(camera.position);facing.copy(camera.quaternion);
    target.setSize(width,height);
    aim(camera);looks.drawn.value.copy(looks.here.value);
    sight.begin(view.matrixWorldInverse.elements,view.projectionMatrix.elements);
    for(const list of [mesh.visible?shore:[],pits])for(const s of list)if(clipped.intersectsSphere(s)){const c=s.center,r=list===pits?1.5:2;sight.add(c.x-r,c.z-r,c.x+r,c.z+r,level);}
    clipToSurface(renderer);
    const hidden=[],old=renderer.getRenderTarget();
    for(const obj of scene.children) if(obj.visible && (obj===terrain.ground || obj===terrain.skirt ||
      obj===terrain.dio || obj===terrain.cliff || obj.material?.depthTest===false || obj.userData.noMirror)){
      obj.visible=false;hidden.push(obj);
    }
    try {
      drawer=renderer;left=whole?Infinity:NEW;missing=0;
      const was=renderer.getRenderObjectFunction();renderer.setRenderObjectFunction(some);
      try{renderer.setRenderTarget(target);renderer.render(scene,view);}finally{renderer.setRenderObjectFunction(was);}
      full=whole?1:full>0||!missing?Math.min(1,full+.1):0;reflection.value=full;captures++;
    } catch(e) {
      failed=true;console.warn('Using sky reflection',e);
    } finally {
      renderer.setRenderTarget(old);for(const obj of hidden)obj.visible=true;
    }
  }
  function reset(){
    previousTime=undefined;stamp=-1;prev='';rests=3;ripples.clear();
    ripples.advance(0);impulses.needsUpdate=true;
  }
  reset();
  return {mesh,pools,optics:{target,reflection,normals,looks},eye:view,sight,paint,track,target,reset,ripples,setDetail,beginContacts,contact,endContacts,splash:ripples.splash,get captures(){return captures;}};
}
