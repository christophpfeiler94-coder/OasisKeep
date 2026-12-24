import * as T from 'three';
import { texture, uv, varying, instanceIndex, positionWorld, vec2, vec3, vec4, float, int, mix, smoothstep, normalize, cameraViewMatrix,
  dFdx, dFdy, length, max, select, fract, normalMap } from 'three/tsl';
import { MAP_W, MAP_H } from './defs.js';
import { materialSheet } from './material-sheets.js';
import { lamplight, localLight, cloudField } from './light-field.js';
import { rainAmount, groundWetness } from './building-detail.js';
import { roofSnow, snowTint } from './render-snow.js';
import { glossySky } from './render-reflections.js';
import { SIDES, roadShape, shapeTexel } from './road-map.js';

// The royal roads: what a lord's paved roads become once the university has studied RESEARCH.roads. Level I is laid in honey-coloured
// bricks, level II in polished marble with an inlaid border. The floor is one flat piece per tile, as the plain road is, and
// reads from a small map (road-map.js roadShape) where its borders run. Left and right stand low walls: real stones, because their
// tops catch the sun and their feet throw the shade that makes the road sit in the ground.
// The sheets are made by tools/road/gen_royal.py. They are fetched only when a lord has the study.
export function sheet(bytes,w,srgb,h=w){
  const t=new T.DataTexture(bytes,w,h);
  if(srgb)t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;
  t.needsUpdate=true;return t;
}
const TILES=4;                                                              // the sheets repeat after this many tiles
// Columns of the trim sheet in 512ths: a wall's side, its coping, the border in the floor, the star (and under it a post's side and cap)
export const TRIM={face:[8,56],cope:[64,112],band:[120,184],star:[192,512],post:[192,256],cap:[272,336],postAt:[336,400]};
const LOOK={
  1:{wall:.078,band:.074,height:.80,gloss:false,sand:1},
  2:{wall:.078,band:.115,height:1,gloss:true,sand:.7},
};
const levels=new Map();
function sheets(level){
  if(!levels.has(level)){
    const node=(rgb,srgb)=>{const n=texture(sheet(new Uint8Array(rgb),1,srgb));n.mergeable=false;return n;};
    levels.set(level,{paint:node([196,180,152,255],true),relief:node([128,128,140,255],false),trim:node([196,180,152,255],true),carve:node([128,128,140,255],false),
      size:0,jobs:new Map(),retry:new Map()});
  }
  return levels.get(level);
}
async function load(level,n){
  const s=sheets(level),end=n<2048?'-small':'',w=n/4,at=name=>new URL('../assets/materials/royal'+level+name+end+'.webp',import.meta.url);
  const [paint,relief,trim,carve]=await Promise.all([materialSheet(at(''),n,1,1,false),materialSheet(at('-surface'),n/2,1,1),
    materialSheet(at('-trim'),w,4,1,false),materialSheet(at('-trim-surface'),w,4,1)]);
  if(s.size>=n)return;
  s.size=n;
  for(const [node,t] of [[s.paint,sheet(paint,n,true)],[s.relief,sheet(relief,n/2,false)],[s.trim,sheet(trim,w,true,4*w)],[s.carve,sheet(carve,w,false,4*w)]]){
    const old=node.value;node.value=t;old.dispose();
  }
}
export const royalResolution=level=>levels.get(level)?.size||0;
export function loadRoyal(level,close=false){
  const s=sheets(level),n=close?2048:512;
  if(s.size>=n||(s.retry.get(n)||0)>performance.now())return;
  if(!s.jobs.has(n))s.jobs.set(n,load(level,n).catch(e=>{
    s.jobs.delete(n);s.retry.set(n,performance.now()+30000);console.warn('Using the current road resolution',e);
  }));
  return s.jobs.get(n);
}

const SAND=vec3(.50,.315,.145);
const flag=(v,i)=>v.shiftRight(int(i)).bitAnd(int(1)).toFloat();
// Shared by floor and walls: rain, snow, lamps and the light of the neighbourhood.
function weather(mat,stone,rough,h,cavity){
  const soaked=rainAmount.mul(.75).max(groundWetness),grain=h.mul(.5).add(cloudField(positionWorld.xz.mul(.31)).mul(.5));
  const snow=roofSnow(grain,float(1)).mul(.85),colour=snowTint(stone.mul(soaked.mul(.24).oneMinus()),snow,grain);
  mat.roughnessNode=mix(rough.sub(soaked.mul(.2)).clamp(.14,.98),float(.82),snow);
  const {sky,bounce}=localLight();
  mat.emissiveNode=lamplight().add(bounce).mul(colour);
  mat.aoNode=sky.mul(cavity);
  return {colour,snow};
}
// Polished stone mirrors a little more of the sky than a rough one can.
function polish(mat,dust,snow){
  mat.envNode=glossySky();mat.metalnessNode=dust.max(snow).oneMinus().mul(.11);
}
function floorMaterial(level,shape){
  const look=LOOK[level],s=sheets(level),mat=new T.MeshStandardNodeMaterial({transparent:true,depthWrite:false,alphaTest:.004,metalness:0});
  const p=positionWorld.xz,cell=p.floor(),f=p.sub(cell),gx=dFdx(p),gy=dFdy(p),pixel=max(length(gx),length(gy)).mul(.7);
  const tile=shape.sample(cell.add(.5).div(vec2(MAP_W,MAP_H))).mul(255).add(.5);
  const EDGE=look.wall+look.band,R=.302;
  // near: x how far it is to the nearest border's outer line, yz the way inward from there. wallAt: the same for walls alone,
  // toSand: for the sides where a road runs out into the desert.
  const shut=int(tile.r).toVar(),turn=int(tile.g).toVar(),mouth=int(tile.b).toVar(),e=f.oneMinus(),FAR=9;
  let near=vec4(FAR,1,0,0),wallAt=float(FAR),toSand=float(FAR);
  const nearer=(far,x,y)=>{near=select(far.lessThan(near.x),vec4(far,x,y,0),near).toVar();};
  [e.x,f.y,f.x,e.y].forEach((d,i)=>{
    const far=d.add(flag(shut,i).oneMinus().mul(FAR)).toVar(),free=flag(mouth,i);
    nearer(far,-SIDES[i][0],-SIDES[i][1]);
    wallAt=wallAt.min(far.add(free.mul(FAR)));toSand=toSand.min(d.add(free.oneMinus().mul(FAR)));
  });
  [[1,1],[0,1],[1,0],[0,0]].forEach(([cx,cy],k)=>{
    const a=cx?e.x:f.x,b=cy?e.y:f.y,far=a.max(b).add(flag(turn,k).oneMinus().mul(FAR)).toVar(),flank=a.greaterThan(b);
    nearer(far,select(flank,cx?-1:1,0),select(flank,0,cy?-1:1));wallAt=wallAt.min(far);
  });
  wallAt=wallAt.toVar();toSand=toSand.toVar();
  const d=near.x,into=near.yz,along=into.x.abs().greaterThan(.5);
  // The border runs along the edge and folds over at every corner. It is read with gradients of its own: there its place in the sheet jumps.
  const run=select(along,p.y,p.x),step=v=>vec2(v.dot(into),select(along,v.y,v.x));
  const col=select(d.lessThan(look.wall),d.div(look.wall).mul(TRIM.cope[1]-TRIM.cope[0]).add(TRIM.cope[0]),d.sub(look.wall).div(look.band).clamp(0,1).mul(TRIM.band[1]-TRIM.band[0]).add(TRIM.band[0])).div(512);
  const scale=vec2((TRIM.band[1]-TRIM.band[0])/512/look.band,1/TILES);
  const c=f.sub(.5),kind=fract(cell.x.mul(.25).add(cell.y.mul(.5))).mul(4).floor(),round=length(c);
  const starred=level===2?smoothstep(R,R-.012,round).mul(int(tile.a).shiftRight(int(1)).toFloat()):float(0);
  const atStar=vec2(c.x.div(.625).add(.5).mul(320).add(192).div(512),c.y.div(.625).add(.5).mul(320).add(kind.mul(512)).div(2048));
  const inStar=starred.greaterThan(0),uvTrim=select(inStar,atStar,vec2(col,run.div(TILES)));
  const dx=select(inStar,gx.mul(vec2(1,.25)),step(gx).mul(scale)),dy=select(inStar,gy.mul(vec2(1,.25)),step(gy).mul(scale));
  const trim=s.trim.sample(uvTrim).grad(dx,dy).rgb,carve=s.carve.sample(uvTrim).grad(dx,dy);
  const bordered=smoothstep(float(EDGE).add(pixel),float(EDGE).sub(pixel),d).max(starred);
  const q=p.div(TILES),floor=s.paint.sample(q).rgb,grain=s.relief.sample(q);
  const stone=mix(floor,trim,bordered),r=mix(grain,carve,bordered),h=r.a;
  // No two stretches of a long street are quite the same tone: broad, faint clouds over the paving hide that its sheet repeats.
  const broad=cloudField(p.mul(.043)),fine=cloudField(p.mul(.171).add(.37));
  const tone=mix(vec3(.90,.905,.93),vec3(1.075,1.06,1.03),broad.mul(.6).add(fine.mul(.4)));
  // Swept every day. Sand is left only where a road runs out into the desert, in the joints at the foot of the walls and on ways that lead nowhere.
  const loose=fine.sub(.5),idle=int(tile.a).bitAnd(int(1)).toFloat().oneMinus();
  const sand=smoothstep(-.02,.20,toSand.add(loose.mul(.22))).oneMinus();
  const over=h.sub(sand.mul(1.25)).add(.12),shown=smoothstep(-.05,.09,over.add(smoothstep(.004,.03,toSand).sub(1).mul(.35)));
  const foot=smoothstep(look.wall-.01,look.wall+.075,wallAt.add(loose.mul(.05))).oneMinus();
  const dust=sand.mul(.75).max(foot.mul(.30*look.sand)).max(idle.mul(.42).mul(smoothstep(.25,.7,fine))).max(h.oneMinus().mul(.28*look.sand)).clamp(0,.8);
  const shade=smoothstep(look.wall-.02,look.wall+.12,wallAt).mul(.42).add(.58);
  const {colour,snow}=weather(mat,mix(stone.mul(tone),SAND.mul(h.mul(.25).add(.82)),dust),mix(r.b,float(.92),dust.mul(.9)),h,shade.mul(smoothstep(.0,.55,h).mul(.32).add(.68)));
  mat.colorNode=vec4(colour,1);mat.opacityNode=shown;
  const lean=r.rg.sub(128/255).mul(2).mul(snow.mul(.75).oneMinus()).mul(dust.mul(.6).oneMinus()),flat=bordered.mul(select(inStar,0,1));
  const turned=into.mul(lean.x).add(select(along,vec2(0,lean.y),vec2(lean.y,0))),slope=mix(lean,turned,flat);
  mat.normalNode=normalize(cameraViewMatrix.mul(vec4(slope.x,1,slope.y,0)).xyz);
  if(look.gloss)polish(mat,dust,snow);
  return mat;
}
function wallMaterial(level){
  const look=LOOK[level],s=sheets(level),mat=new T.MeshStandardNodeMaterial({metalness:0,shadowSide:T.DoubleSide});
  const piece=varying(instanceIndex.mod(4).toFloat()).add(.5).floor(),at=uv().add(vec2(0,piece.div(4)));
  const trim=s.trim.sample(at).rgb,r=s.carve.sample(at),h=r.a,low=smoothstep(.0,.05,positionWorld.y).oneMinus();
  const loose=cloudField(positionWorld.xz.mul(.23)),dust=low.mul(loose.mul(.7).add(.25)).mul(look.sand).add(h.oneMinus().mul(.12)).clamp(0,.75);
  const {colour,snow}=weather(mat,mix(trim,SAND.mul(.95),dust),mix(r.b,float(.9),dust),h,low.mul(.35).oneMinus().mul(h.mul(.3).add(.7)));
  mat.colorNode=colour;
  mat.normalNode=normalMap(vec3(r.rg.add(.5-128/255),1));
  if(look.gloss)polish(mat,dust,snow);
  return mat;
}

// ---------- the stones of a wall ----------
const W=.082,TOP=.082;                                                      // how wide and how high (level I is a little lower)
function solid(faces){                                                      // faces: four corners [x,y,z,column,row], the front counterclockwise
  const position=[],coords=[],index=[];
  for(const quad of faces){
    const o=position.length/3;
    for(const [x,y,z,u,v] of quad){position.push(x,y,z);coords.push(u/512,v/2048);}
    index.push(o,o+1,o+2);if(quad.length>3)index.push(o,o+2,o+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
  g.setIndex(index);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}
// One tile's length of wall along the east side: foot, face, and a coping that stands out a little and is eased along its top.
export function wallGeometry(far=false){
  const o=.5,i=.5-W,face=y=>TRIM.face[0]+(TRIM.face[1]-TRIM.face[0])*Math.max(0,y)/.062,[c0,c1]=TRIM.cope;
  const line=far?[[o,-.03,face(-.03)],[o,TOP,face(.062)],[o,TOP,c0],[i,TOP,c1],[i,TOP,face(.062)],[i,-.03,face(-.03)]]:
    [[o,-.03,8],[o,.013,face(.013)],[o-.008,.019,face(.019)],[o-.008,.060,face(.060)],[o,.063,c0],[o,.073,c0+5],[o-.010,TOP,c0+10],
      [i+.010,TOP,c1-10],[i,.073,c1-5],[i,.063,c1],[i+.008,.060,face(.060)],[i+.008,.019,face(.019)],[i,.013,face(.013)],[i,-.03,8]];
  const faces=[];
  for(let k=1;k<line.length;k++){
    const [ax,ay,au]=line[k-1],[bx,by,bu]=line[k];
    if(ax===bx&&ay===by||!far&&k===4||!far&&k===10)continue;                  // the undersides nobody sees
    faces.push([[ax,ay,.5,au,512],[ax,ay,-.5,au,0],[bx,by,-.5,bu,0],[bx,by,.5,bu,512]]);
  }
  return solid(faces);
}
// A post ends every wall and stands at every corner: a square shaft with its own carved field, a cap and a low point.
export function postGeometry(far=false){
  const faces=[],[p0,p1]=TRIM.post,[q0,q1]=TRIM.cap,[r0,r1]=TRIM.postAt,mid=(q0+q1)/2,row=(r0+r1)/2;
  const ring=(r,y0,y1,u0,u1,v0,v1)=>{for(const [c,s] of [[1,0],[0,1],[-1,0],[0,-1]]){
    const at=(a,b,y,u,v)=>[c*a-s*b,y,s*a+c*b,u,v];
    faces.push([at(r,r,y0,u0,v0),at(r,-r,y0,u1,v0),at(r,-r,y1,u1,v1),at(r,r,y1,u0,v1)]);
  }};
  ring(.046,-.03,far?.112:.092,p0,p1,r1,r0);
  if(!far)ring(.054,.092,.106,q0,q1,r0+8,r0);
  const r=far?.046:.054,y=far?.112:.106;
  for(const [c,s] of [[1,0],[0,1],[-1,0],[0,-1]]){
    const at=(a,b)=>[c*a-s*b,y,s*a+c*b],uvAt=([x,,z])=>[mid+x/r*32,row+z/r*32],a=at(r,r),b=at(r,-r);
    faces.push([[...a,...uvAt(a)],[...b,...uvAt(b)],[0,y+.024,0,mid,row]]);
  }
  return solid(faces);
}

export function createRoyal(scene,ChunkInst,pools,laneGeometry){
  let data=null;const flat=new T.DataTexture(new Uint8Array(4),1,1),shape=texture(flat);shape.mergeable=false;
  const kits=new Map();
  function kit(level){
    if(!kits.has(level)){
      if(!data){
        data=new Uint8Array(4*MAP_W*MAP_H);
        const t=new T.DataTexture(data,MAP_W,MAP_H);t.magFilter=t.minFilter=T.NearestFilter;t.needsUpdate=true;shape.value=t;flat.dispose();
      }
      const stone=wallMaterial(level),wall=new ChunkInst(scene,wallGeometry(),stone,32,{cast:true,receive:true}),post=new ChunkInst(scene,postGeometry(),stone,32,{cast:true,receive:true});
      wall.setLod(wallGeometry(true));post.setLod(postGeometry(true));
      const lane=new ChunkInst(scene,laneGeometry(),floorMaterial(level,shape),32,{receive:true,order:-1});
      kits.set(level,{lane,wall,post});
      for(const [name,set] of Object.entries(kits.get(level)))pools.set('royal'+level+name,set);
    }
    return kits.get(level);
  }
  // The level a lord's roads are drawn at: his study's as soon as its first small sheets are here, until then what he had.
  function standing(level){
    let n=Math.min(level,2);
    if(!royalResolution(n))loadRoyal(n);
    while(n&&!royalResolution(n))n--;
    return n;
  }
  return {
    standing,
    begin(){if(data)data.fill(0);},
    tile(t,level){
      const {lane,wall,post}=kit(level),look=LOOK[level],form=roadShape(t.x,t.y,t.way),x=t.x+.5,z=t.y+.5;
      data.set(shapeTexel(form,t.linked),4*(t.y*MAP_W+t.x));
      lane.put(lane.next(),x,0,z,0,1,1,1);
      if(t.bare)return;                                                       // under a gate the arch is wall enough
      form.wall.forEach((on,i)=>{if(on)wall.put(wall.next(),x,0,z,i*Math.PI/2,1,look.height,1);});
      for(const [a,b] of form.posts)post.put(post.next(),x+(a?1:-1)*(.5-W/2),0,z+(b?1:-1)*(.5-W/2),0,1,look.height,1);
    },
    end(){if(data)shape.value.needsUpdate=true;},
    // full sheets, once a machine that can use them looks at such a road from near by
    sharpen(){for(const [level,{lane}] of kits)if(lane.n)loadRoyal(level,true);},
  };
}
