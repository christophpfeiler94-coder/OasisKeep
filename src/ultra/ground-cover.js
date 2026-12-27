// What grows and lies on the ground in Ultra Fidelity, blade by blade and stone by stone: meadow grass, the yellow tufts at its
// rim, pebbles and shards on the gravel. The graphics card places every piece from one small map of the land, so nothing is
// computed for them while the camera moves. Purely a picture: no rule of the game reads any of it.
import * as T from 'three';
import { attribute, texture, uniform, vec2, vec3, vec4, float, mix, smoothstep, sin, cos, fract, dot, floor, normalize, varying,
  positionGeometry, modelWorldMatrix, normalView, cameraViewMatrix, normalGeometry, positionWorld, select } from 'three/tsl';
import { MAP_W, MAP_H, TERRAIN } from '../defs.js';
import { N as COVER, REACH } from '../land-cover.js';
import { pushBlades, backlight } from '../foliage.js';
import { localLight, lamplight, windForce } from '../light-field.js';
import { rainAmount } from '../building-detail.js';
import { settledSnow } from '../render-snow.js';

const FINE=4,W=MAP_W*FINE,H=MAP_H*FINE,CELL=4;
const step=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
// Where each kind may stand: R meadow, G dry tufts, B stones, A how rich the green is. Nothing on floors, roads, fields or water.
export function groundMask(state,cover,out=new Uint8Array(W*H*4)){
  const free=new Uint8Array(W*H).fill(1),half=COVER*COVER*4,t=state.map.terrain,dune=state.map.dune?.h;
  const clear=(x0,y0,x1,y1)=>{for(let y=Math.max(0,Math.floor(y0*FINE));y<Math.min(H,Math.ceil(y1*FINE));y++)
    free.fill(0,y*W+Math.max(0,Math.floor(x0*FINE)),y*W+Math.min(W,Math.ceil(x1*FINE)));};
  for(const b of state.buildings.values()){
    clear(b.x-.12,b.y-.12,b.x+b.w+.12,b.y+b.h+.12);
    for(const f of b.fields||[])clear(f.x,f.y,f.x+1,f.y+1);
  }
  const k=COVER/MAP_W/FINE;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const o=(y*W+x)*4,tile=(y/FINE|0)*MAP_W+(x/FINE|0);
    if(!free[y*W+x]||t[tile]===TERRAIN.WATER||dune?.[tile]){out[o]=out[o+1]=out[o+2]=out[o+3]=0;continue;}
    const u=Math.max(0,(x+.5)*k-.5),v=Math.max(0,(y+.5)*k-.5),i=Math.min(COVER-2,u|0),j=Math.min(COVER-2,v|0),a=Math.min(1,u-i),b=Math.min(1,v-j);
    const at=c=>{const q=(j*COVER+i)*4+c,d=cover;return (d[q]*(1-a)+d[q+4]*a)*(1-b)+(d[q+COVER*4]*(1-a)+d[q+COVER*4+4]*a)*b;};
    const far=c=>(at(c)-128)/255*REACH,green=far(0),wet=far(3),litter=at(half)/255,stones=at(half+1)/255,trod=step(.12,.62,at(half+2)/255),rich=at(half+3)/255;
    const shore=step(-.42,-.95,wet);
    out[o]=255*step(-.35,.5,green)*(1-trod*.95)*shore;
    out[o+1]=255*step(-2.6,-.2,green)*(1-step(-.2,.7,green)*.85)*(1-trod*.9)*shore;
    out[o+2]=255*Math.min(1,.025+stones*.8+litter*.12+step(-1.3,-.5,wet)*.35)*(1-trod*.6)*step(-.1,-.35,wet);
    out[o+3]=255*rich;
  }
  return out;
}

const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
// A tuft: folded blades that lean out from one root. h runs 0..1 along each blade.
function tuftGeometry(blades,joints,seed){
  const r=rng(seed),pos=[],nor=[],info=[],idx=[];
  for(let b=0;b<blades;b++){
    const turn=(b+r()*.8)/blades*Math.PI*2,lean=.3+r()*.75,tall=.55+r()*.45,wide=.034+r()*.026,out=r()*.16,c=Math.cos(turn),s=Math.sin(turn),shade=r();
    const base=pos.length/3;
    for(let j=0;j<=joints;j++){
      const h=j/joints,w=wide*(1-h**1.6)*(1-.2*h),reach=out+lean*h*h,y=tall*(h-.16*lean*h*h),slope=2*lean*h;
      const side=j===joints?[0]:[-1,1];
      for(const e of side){
        pos.push(c*reach-s*w*e,y,s*reach+c*w*e);
        const n=[-c*1+(-s)*e*.45,slope+.25,-s*1+c*e*.45],l=Math.hypot(...n);nor.push(n[0]/l,n[1]/l,n[2]/l);
        info.push(h,shade);
      }
      if(j<joints){const a=base+j*2;if(j===joints-1)idx.push(a,a+1,a+2);else idx.push(a,a+1,a+2,a+1,a+3,a+2);}
    }
  }
  return build(pos,nor,info,idx);
}
// A weathered stone, sunk a little into the ground.
function stoneGeometry(seed,detail){
  const r=rng(seed),g=new T.IcosahedronGeometry(1,detail),p=g.attributes.position,seen=new Map(),pos=[],info=[],idx=[];
  const cuts=Array.from({length:9},()=>{const a=r()*6.28,y=r()*2-1,q=Math.sqrt(1-y*y);return [Math.cos(a)*q,y,Math.sin(a)*q,.5+r()*.34];});
  const sx=.8+r()*.4,sz=.7+r()*.4;
  for(let i=0;i<p.count;i++){
    const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e3)).join();
    if(!seen.has(k)){
      let d=1;const v=[p.getX(i),p.getY(i),p.getZ(i)];
      for(const [a,b,c,m] of cuts){const e=v[0]*a+v[1]*b+v[2]*c;if(e>.01)d=Math.min(d,m/e);}
      seen.set(k,pos.length/3);pos.push(v[0]*d*sx,v[1]*d*.62+.12,v[2]*d*sz);info.push(Math.max(0,v[1]*.5+.5),r());
    }
    idx.push(seen.get(k));
  }
  const geo=build(pos,null,info,idx);g.dispose();return geo;
}
function build(pos,nor,info,idx){
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);
  if(nor)g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));else g.computeVertexNormals();
  g.setAttribute('info',new T.Float32BufferAttribute(info,2));
  return g;
}
// Seeds of one cell, evenly spread and in random order, so that a shorter run of them is a thinner lawn and not half a lawn.
function scatter(count,seed){
  const r=rng(seed),side=Math.ceil(Math.sqrt(count)),spots=[];
  for(let y=0;y<side;y++)for(let x=0;x<side;x++)spots.push([(x+r())/side*CELL,(y+r())/side*CELL,r(),r()]);
  for(let i=spots.length-1;i>0;i--){const j=r()*(i+1)|0;[spots[i],spots[j]]=[spots[j],spots[i]];}
  return new T.InstancedBufferAttribute(new Float32Array(spots.slice(0,count).flat()),4);
}
const DENSITY={medium:.55,high:1,ultra:1.7};

export function groundCover({scene,terrain},level='high'){
  const density=DENSITY[level],pixels=new Uint8Array(W*H*4),map=new T.DataTexture(pixels,W,H);
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  const land=texture(map),thin=uniform(1),group=new T.Group();group.name='Ultra ground cover';group.userData.noMirror=true;scene.add(group);
  const spot=attribute('spot','vec4'),info=attribute('info','vec2');
  const origin=modelWorldMatrix.mul(vec4(0,0,0,1)).xz;
  // The same four tiles of seeds serve every cell. Each cell shifts and turns them by its own number.
  const key=fract(sin(dot(floor(origin.div(CELL)),vec2(12.9898,78.233))).mul(43758.5453)).toVar();
  const root=fract(spot.xy.div(CELL).add(vec2(key,key.mul(7.31).fract()))).mul(CELL);
  const at=origin.add(root),here=land.sample(at.div(vec2(MAP_W,MAP_H))).level(0);
  const chance=fract(spot.z.add(key.mul(3.7))),kind=fract(spot.w.add(key.mul(5.3)));
  const patch=terrain.noise(at.mul(.041)).level(0),fluff=patch.r.mul(.6).add(patch.g.mul(.4));

  // Blades and pebbles are smaller than anything the light field knows. It is read at their corners and not in every pixel.
  const placeLight=()=>{const {sky,bounce}=localLight(),v=varying(vec4(bounce,sky),'vPlace');return {sky:v.w,bounce:v.xyz,lamp:varying(lamplight(),'vLamp')};};
  function grassMaterial(){
    const mat=new T.MeshStandardNodeMaterial({side:T.DoubleSide,metalness:0});
    const green=here.r.mul(smoothstep(.12,.52,fluff.add(here.a.mul(.32))).mul(.7).add(.3)),dry=here.g.mul(smoothstep(.42,.72,fluff)).mul(.5);
    const want=green.max(dry),grown=smoothstep(0,.22,want.sub(chance));
    const straw=smoothstep(.0,.5,dry.sub(green).add(kind.mul(.5).sub(.12)));
    const size=mix(float(.075),float(.155),kind.mul(kind)).mul(here.a.mul(.6).add(.7)).mul(grown).mul(thin);
    const turn=kind.mul(43.7),c=cos(turn),s=sin(turn),g=positionGeometry;
    const h=info.x;
    mat.positionNode=(()=>{
      const local=vec3(g.x.mul(c).sub(g.z.mul(s)),g.y,g.z.mul(c).add(g.x.mul(s))).mul(vec3(size.mul(.72),size,size.mul(.72)));
      const gust=at.x.mul(.91).add(at.y.mul(.37)).sub(terrain.time.mul(1.37));
      const bend=sin(gust).mul(.6).add(sin(gust.mul(2.3).add(kind.mul(5)).add(terrain.time.mul(1.9))).mul(.32)).add(.25);
      const wave=vec3(bend,0,bend.mul(-.55)).mul(h.mul(h)).mul(size).mul(.3).mul(windForce);
      const p=vec3(root.x,0,root.y).add(local).add(wave);
      return p.add(pushBlades(vec3(at.x,0,at.y).add(local),h.mul(size)));
    })();
    const tone=varying(vec4(straw,h,info.y,here.a),'vTuft'),shade=varying(patch.b,'vPatch');
    const young=mix(vec3(.285,.300,.082),vec3(.165,.235,.060),tone.w),old=vec3(.56,.43,.19);
    const blade=mix(young,old,tone.x).mul(tone.z.mul(.5).add(.75)).mul(shade.mul(.4).add(.8));
    const colour=mix(blade,vec3(.62,.60,.58),settledSnow.mul(tone.y).mul(.7));
    mat.colorNode=vec4(colour.mul(tone.y.mul(.75).add(.5)).mul(rainAmount.mul(.18).oneMinus()),1);
    mat.roughnessNode=float(.62).sub(rainAmount.mul(.22));
    const up=cameraViewMatrix.mul(vec4(0,1,0,0)).xyz;
    mat.normalNode=normalize(normalView.add(up.mul(2.2)));
    const {sky,bounce,lamp}=placeLight();
    mat.aoNode=sky.mul(tone.y.mul(.4).add(.6));
    mat.emissiveNode=backlight(tone.y,true).add(bounce.mul(colour)).add(lamp.mul(colour.add(.02)));
    return mat;
  }
  function stoneMaterial(){
    const mat=new T.MeshStandardNodeMaterial({metalness:0});
    const grown=smoothstep(0,.08,here.b.mul(smoothstep(.2,.75,fluff).mul(.8).add(.2)).sub(chance));
    const size=kind.pow(9).mul(.055).add(.0085).mul(grown).mul(thin),turn=chance.mul(61.3),c=cos(turn),s=sin(turn),g=positionGeometry,n=normalGeometry;
    mat.positionNode=vec3(root.x,0,root.y).add(vec3(g.x.mul(c).sub(g.z.mul(s)),g.y,g.z.mul(c).add(g.x.mul(s))).mul(size));
    const world=varying(vec3(n.x.mul(c).sub(n.z.mul(s)),n.y,n.z.mul(c).add(n.x.mul(s))),'vStone');
    const tone=varying(vec4(kind,info.x,info.y,fract(kind.mul(17.3))),'vGrit');
    const grain=terrain.noise(positionWorld.xz.mul(3.1).add(positionWorld.y.mul(4.7)));
    const pale=mix(vec3(.47,.35,.225),vec3(.30,.215,.145),tone.w),stone=mix(pale,vec3(.50,.43,.34),tone.w.mul(3).fract().mul(.45));
    const dusted=smoothstep(.55,.95,world.normalize().y).mul(.35).max(smoothstep(.45,.12,tone.y).mul(.65));
    const colour=mix(stone.mul(grain.r.mul(.4).add(.78)),vec3(.52,.345,.185),dusted);
    mat.colorNode=vec4(mix(colour,vec3(.7,.7,.72),settledSnow.mul(tone.y).mul(.8)).mul(rainAmount.mul(.3).oneMinus()),1);
    mat.normalNode=normalize(cameraViewMatrix.mul(vec4(world.add(grain.gba.sub(.5).mul(.5)),0)).xyz);
    mat.roughnessNode=float(.9).sub(rainAmount.mul(.45));
    const {sky,bounce,lamp}=placeLight();
    mat.aoNode=sky.mul(smoothstep(0,.4,tone.y).mul(.5).add(.5));
    mat.emissiveNode=bounce.mul(colour).add(lamp.mul(.4));
    return mat;
  }
  // Three densities of each: at the feet, across the street, from the air.
  const lawns=[[7,3,3000],[5,2,1700],[4,1,950]].map(([b,j,n],i)=>{const g=tuftGeometry(b,j,91+i);g.setAttribute('spot',scatter(Math.round(n*density),7));return g;});
  const gravel=[[1,900],[1,480],[0,170]].map(([d,n],i)=>{const g=stoneGeometry(5,d);g.setAttribute('spot',scatter(Math.round(n*Math.min(1.3,density)),23));return g;});
  for(const g of [...lawns,...gravel]){g.instanceCount=g.attributes.spot.count;g.boundingSphere=new T.Sphere(new T.Vector3(CELL/2,0,CELL/2),CELL*.75);}
  const mats=[grassMaterial(),stoneMaterial()],cols=Math.ceil(MAP_W/CELL),rows=Math.ceil(MAP_H/CELL),grows=[new Uint8Array(cols*rows),new Uint8Array(cols*rows)];
  const pool=[[],[]];let used=[0,0],seen='',waiting=0,shown=0;
  function refresh(state){
    groundMask(state,terrain.cover,pixels);map.needsUpdate=true;
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      let grass=0,stones=0;
      for(let y=j*CELL*FINE;y<Math.min(H,(j+1)*CELL*FINE);y+=2)for(let x=i*CELL*FINE;x<Math.min(W,(i+1)*CELL*FINE);x+=2){
        const o=(y*W+x)*4;grass=Math.max(grass,pixels[o],pixels[o+1]*.6);stones=Math.max(stones,pixels[o+2]);
      }
      grows[0][j*cols+i]=grass>12;grows[1][j*cols+i]=stones>12;
    }
  }
  function place(k,geometry,i,j){
    let m=pool[k][used[k]];
    if(!m){m=new T.Mesh(geometry,mats[k]);m.receiveShadow=true;m.matrixAutoUpdate=false;pool[k].push(m);group.add(m);}
    used[k]++;m.geometry=geometry;m.visible=true;
    if(m.position.x!==i*CELL||m.position.z!==j*CELL){m.position.set(i*CELL,.004,j*CELL);m.updateMatrix();m.matrixWorldNeedsUpdate=true;}
  }
  function frame(state,cam,camera,lod){
    const key=state.navVersion+'-'+state.mapVersion+'-'+state.buildings.size,now=performance.now();
    if(key!==seen&&now>waiting){seen=key;waiting=now+400;refresh(state);}
    used=[0,0];
    const reach=Math.min(46,cam.dist*1.7+7),far=T.MathUtils.smoothstep(cam.dist,44,58);
    thin.value=1-far;shown=0;
    if(far<1&&cam.dist<58){
      const i0=Math.max(0,Math.floor((cam.x-reach)/CELL)),i1=Math.min(cols-1,Math.floor((cam.x+reach)/CELL));
      const j0=Math.max(0,Math.floor((cam.y-reach)/CELL)),j1=Math.min(rows-1,Math.floor((cam.y+reach)/CELL)),e=camera.position;
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
        const at=j*cols+i;if(!grows[0][at]&&!grows[1][at])continue;
        const d=Math.hypot(e.x-(i+.5)*CELL,e.y,e.z-(j+.5)*CELL)/lod;
        if(grows[0][at])place(0,lawns[d<11?0:d<22?1:2],i,j);
        if(grows[1][at]&&d<34)place(1,gravel[d<9?0:d<18?1:2],i,j);
      }
    }
    for(const k of [0,1])for(let n=used[k];n<pool[k].length;n++)pool[k][n].visible=false;
    shown=used[0]+used[1];
  }
  function dispose(){
    scene.remove(group);for(const g of [...lawns,...gravel])g.dispose();for(const m of mats)m.dispose();map.dispose();
  }
  return {frame,dispose,group,get shown(){return shown;}};
}
