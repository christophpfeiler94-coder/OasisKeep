// Draws the particles (particles.js) in one instanced call. A sprite is a bit of matter, not a picture: the shader lights its
// painted surface with the scene's own sun and sky, so dust is bright by day, cool under the moon and black against a fire.
// Light of its own (sparks, flames) is added, smoke covers, both in the same call: the colours are premultiplied.
import * as THREE from 'three';
import { Fn, uniform, texture, attribute, varying, positionGeometry, cameraViewMatrix, cameraWorldMatrix, cameraProjectionMatrix,
  vec2, vec3, vec4, float, sin, cos, mod, floor, select, smoothstep, mix, max, normalize, dot, Discard, If } from 'three/tsl';
import { paintSprites, COLS, ROWS } from './vfx-atlas.js';
import { createParticles, CAPACITY, TRAILS } from './particles.js';
import { createRecipes } from './vfx-recipes.js';
import { windForce, windWay } from './light-field.js';

// Ultra Fidelity (src/ultra/): 1 thickens smoke and dust with folds, frays their rims and lets a low sun shine through them.
export const billow=uniform(0);
const BREEZE=.25;                                        // tiles a second in ordinary weather; a storm brings 2.5 times that
export function createVFX(scene,camera){
  const P=createParticles(),fx=createRecipes(P),M=CAPACITY+TRAILS,{out}=P;
  const geo=new THREE.InstancedBufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));
  geo.setIndex([0,1,2,0,2,3]);
  const buffers=[['iPlace',out.place],['iColour',out.colour],['iShape',out.shape],['iLean',out.lean]].map(([name,data])=>{
    const a=new THREE.InstancedBufferAttribute(data,4).setUsage(THREE.DynamicDrawUsage);geo.setAttribute(name,a);return a;});
  geo.instanceCount=0;
  const {data,width,height}=paintSprites(),map=new THREE.DataTexture(data,width,height,THREE.RGBAFormat);
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;

  const fogColour=uniform(new THREE.Color()),fogNear=uniform(1),fogFar=uniform(1e3);
  const toSun=uniform(new THREE.Vector3(0,1,0)),sunlight=uniform(new THREE.Color(.8,.75,.65)),skylight=uniform(new THREE.Color(.4,.4,.42));
  const place=attribute('iPlace','vec4'),colour=attribute('iColour','vec4'),shape=attribute('iShape','vec4'),lean=attribute('iLean','vec4');
  const mat=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false});
  mat.blending=THREE.CustomBlending;mat.blendEquation=THREE.AddEquation;
  mat.blendSrc=mat.blendSrcAlpha=THREE.OneFactor;mat.blendDst=mat.blendDstAlpha=THREE.OneMinusSrcAlphaFactor;
  const flat=shape.w.greaterThan(.5).and(shape.w.lessThan(1.5)),along=shape.w.greaterThan(1.5);
  const c=cos(shape.y),s=sin(shape.y),g=positionGeometry;
  const turned=vec2(g.x.mul(c).sub(g.y.mul(s)),g.x.mul(s).add(g.y.mul(c))).mul(shape.x);
  const flight=cameraViewMatrix.mul(vec4(lean.xyz,0)).xyz,up=normalize(flight.xy.add(vec2(0,1e-5))),side=vec2(up.y,up.x.negate());
  const streak=vec3(up.mul(g.y.mul(shape.x)).add(side.mul(g.x.mul(shape.x))).add(flight.xy.mul(g.y)),flight.z.mul(g.y));
  const offset=select(along,streak,vec3(turned,0));
  // the ground may slope (dunes): a mark lies on it
  const lying=vec3(turned.x,turned.x.mul(lean.x).add(turned.y.mul(lean.z)),turned.y);
  const viewPos=select(flat,cameraViewMatrix.mul(vec4(place.xyz.add(lying),1)),cameraViewMatrix.mul(vec4(place.xyz,1)).add(vec4(offset,0)));
  mat.vertexNode=cameraProjectionMatrix.mul(viewPos);
  // the sun as the sprite's own surface sees it
  const sunView=cameraViewMatrix.mul(vec4(toSun,0)).xyz,sunFlat=vec3(toSun.x,toSun.z,toSun.y);
  const plane=select(flat,sunFlat,sunView);
  const light=varying(select(along,vec3(dot(sunView.xy,side),dot(sunView.xy,up),sunView.z),
    vec3(plane.x.mul(c).add(plane.y.mul(s)),plane.y.mul(c).sub(plane.x.mul(s)),plane.z)));
  const clear=varying(place.y.add(cameraWorldMatrix.mul(vec4(offset,0)).y).sub(place.w)),melt=varying(shape.x.mul(.3).max(.04));
  const depth=varying(viewPos.z.negate()),tint=varying(colour),glow=varying(lean.w);
  const at=varying(vec2(mod(shape.z,COLS).add(g.x.add(.5)).div(COLS),floor(shape.z.div(COLS)).add(float(.5).sub(g.y)).div(ROWS)));
  mat.colorNode=Fn(()=>{
    const t=texture(map,at),soft=smoothstep(0,melt,clear),lens=smoothstep(.4,1.8,depth);
    const fray=smoothstep(.1,.92,t.a.mul(t.b.mul(.9).add(.55))).mul(1.12).min(1),a=mix(t.a,fray,billow).mul(tint.a).mul(soft).mul(lens);
    If(a.lessThan(.004),()=>{Discard();});
    const q=t.rg.mul(2).sub(1),n=vec3(q,max(0,dot(q,q).oneMinus()).sqrt());
    const facing=dot(n,light).mul(.72).add(.28).max(0),deep=mix(t.b.mul(.8).add(.5),t.b.mul(1.25).add(.22),billow);
    const rim=t.a.oneMinus().mul(smoothstep(-.1,.8,sunView.z.negate())).mul(billow).mul(1.1);
    const lit=tint.rgb.mul(skylight.mul(q.y.mul(.12).add(.94)).add(sunlight.mul(facing))).mul(deep).add(tint.rgb.mul(sunlight).mul(rim));
    const hot=t.b.mul(t.b),plain=tint.rgb.mul(t.b.mul(.85).add(.3)).add(vec3(.9,.56,.2).mul(hot.mul(hot)).mul(tint.r.mul(.27)));
    // Ultra: a flame is red at its rim and yellow at heart, not one colour all over.
    const deepFire=tint.rgb.mul(mix(vec3(.55,.2,.12),vec3(1.25,1.35,1.2),smoothstep(.15,.85,t.b))).add(vec3(1.3,.85,.26).mul(hot.mul(hot)).mul(tint.r.mul(.4)));
    const own=mix(plain,deepFire,billow);
    const haze=smoothstep(fogNear,fogFar,depth);
    const rgb=mix(mix(lit,fogColour,haze),own.mul(haze.oneMinus()),glow);
    return vec4(rgb.mul(a),a.mul(glow.mul(.6).oneMinus()));
  })();
  const mesh=new THREE.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=5;mesh.name='Effects';mesh.userData.vfx=true;mesh.userData.noMirror=true;
  mesh.visible=false;scene.add(mesh);

  const forward=new THREE.Vector3(),tone=new THREE.Color();
  // dt 0 while the game is paused: everything hangs still. sun, sky: the scene's lights
  function step(dt,fog,sun,sky){
    if(fog){fogColour.value.copy(fog.color);fogNear.value=fog.near;fogFar.value=fog.far;}
    if(sun){
      toSun.value.copy(sun.position).sub(sun.target.position).normalize();
      sunlight.value.copy(sun.color).multiplyScalar(sun.intensity/Math.PI*1.12);
      if(sky)skylight.value.copy(sky.color).lerp(tone.copy(sky.groundColor),.32).multiplyScalar(sky.intensity*.5);
    }
    const w=BREEZE*windForce.value;P.setWind(windWay.value.x*w,windWay.value.y*w);
    if(dt>0)P.move(dt);
    const e=camera.position;camera.getWorldDirection(forward);
    const n=P.write(e.x,e.y,e.z,forward.x,forward.y,forward.z,Math.max(20,e.y*3));
    geo.instanceCount=n;mesh.visible=n>0;
    if(n)for(const b of buffers){b.clearUpdateRanges();b.addUpdateRange(0,n*4);b.needsUpdate=true;}
  }
  return {fx,step,spawn:P.spawn,particles:P,mesh,
    view(cam,calm=false){fx.eye.x=cam.x;fx.eye.y=cam.y;fx.eye.dist=cam.dist;fx.eye.mag=Math.max(1,Math.min(1.7,cam.dist/11));fx.eye.calm=calm;},
    setGround:P.setGround,setTier:P.setTier,
    clear(){P.clear();geo.instanceCount=0;mesh.visible=false;},
    get count(){return P.count;}};
}
