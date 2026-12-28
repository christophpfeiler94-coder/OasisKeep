// What the player sees while he is the woodcutter: his arms, the axe in both fists, the cut in the trunk, the mark to aim at and
// the palm coming down. The hands are never placed by themselves: the axe moves, each fist is fixed to its place on the haft, and
// the arm behind it is bent to reach it (reachArm). So they cannot come apart, however he swings.
// Made by tools/woodcutter: assets/models/woodcutter-hands.bin and woodcutter-rig.js, and the axes axe-*.bin and woodcutter-axes.js;
// until an axe has been fetched he swings the plain one of woodcutter-hands.bin. Steering, orders and panel: ui-woodcutter.js.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Discard, Fn, abs, cameraPosition, clamp, float, cameraProjectionMatrix, max, mix, modelViewMatrix, modelWorldMatrixInverse, mx_noise_float, normalMap, normalize, positionGeometry, positionLocal, select, sin, smoothstep, sqrt, texture,
  transformNormalToView, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { lamplight, localLight } from './light-field.js';
import { glossySky } from './render-reflections.js';
import { rainAmount } from './building-detail.js';
import { fetchAgain } from './fetch-again.js';
import { RIG } from './woodcutter-rig.js';
import { AXE_MODELS } from './woodcutter-axes.js';
import { woodLights } from './woodcutter-fx.js';

const V=(x,y,z)=>new T.Vector3(x,y,z),SIZE=.6; // a peasant is .6 tiles tall; all of RIG is in his own height
export const EYE=.535;                         // how high he looks from
export const NEAR=.035;                        // the near plane of the view: his hands are close
const BLOW=.5;                                 // the part of a swing at which the edge meets the wood
export const blowAt=BLOW;
const GRIP={r:.158,l:.062};                    // where on the haft his fists sit, from its foot
const SHOULDER={r:V(.115,-.165,-.045),l:V(-.095,-.175,-.055)};
const EDGE_Y=RIG.axe.top;                      // how high on the haft the middle of the edge is

const basis=(x,y)=>{const Y=y.clone().normalize(),X=x.clone().addScaledVector(Y,-x.dot(Y)).normalize();return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(X,Y,new T.Vector3().crossVectors(X,Y)));};
const ease=t=>t*t*(3-2*t),between=(a,b,x)=>Math.max(0,Math.min(1,(x-a)/(b-a)));

// ---------- the axe over one swing, in the eye's own space, in his heights ----------
// strike: the edge goes down and across into the front of the trunk, the haft comes up to it from his right
const STRIKE=basis(V(-.50,-.70,-.50),V(-.46,.62,-.62)),ACROSS=V(0,0,1).applyQuaternion(STRIKE).negate(); // the axis he swings about
const about=(axis,a)=>new T.Quaternion().setFromAxisAngle(axis,a);
const REST=basis(V(-.62,-.16,-.75),V(-.46,.74,-.46)),RESTAT=V(.135,-.170,-.330);
const HIGH=about(ACROSS,-1.75).multiply(STRIKE),HIGHAT=V(.185,-.045,-.255);
const DRAWN=about(ACROSS,-.42).multiply(STRIKE);
// How he holds what he has in hand. top: how high the edge sits, grip: where his right fist is, thick/head: next to the first axe.
// two: a long haft and a head with an edge on either side. dual: a short axe in each fist; the left one is the mirror of the right.
const REST2=basis(V(-.42,-.20,-.86),V(-.10,.90,-.42)),RESTAT2=V(.205,-.215,-.375);
const HOLDS={
  one:{top:EDGE_Y,grip:GRIP.r,left:GRIP.l,thick:1,head:1,rest:REST,at:RESTAT},
  two:{top:EDGE_Y*1.2,grip:.205,left:.07,thick:1.12,head:1.34,rest:REST,at:V(.135,-.165,-.35)},
  dual:{top:EDGE_Y*.74,grip:.075,left:.075,thick:.94,head:.84,rest:REST2,at:RESTAT2},
};
const FLIP=new T.Quaternion(0,1,0,0),mirror=o=>{const q=o.q;q.set(q.x,-q.y,-q.z,q.w).multiply(FLIP);o.p.x*=-1;};
function axePose(t,target,reach,out,h){
  const REST=h.rest,RESTAT=h.at;
  // where his right fist is when the edge touches the wood
  const q=out.q,p=out.p,hit=_a.set(reach,h.top-h.grip,0).applyQuaternion(STRIKE).negate().add(target);
  if(t<=0||t>=1){q.copy(REST);p.copy(RESTAT);}
  else if(t<BLOW*.72){const k=ease(t/(BLOW*.72));q.copy(REST).slerp(HIGH,k);p.copy(RESTAT).lerp(HIGHAT,k);p.y+=.045*Math.sin(k*Math.PI);p.x+=.03*Math.sin(k*Math.PI);}
  else if(t<BLOW){const k=((t-BLOW*.72)/(BLOW*.28))**1.9;q.copy(HIGH).slerp(STRIKE,k);p.copy(HIGHAT).lerp(hit,k);p.y+=.05*Math.sin(k*Math.PI);p.z-=.03*Math.sin(k*Math.PI);}
  else if(t<BLOW+.14){q.copy(STRIKE);p.copy(hit);}                                  // it sits in the wood
  else{
    const k=between(BLOW+.14,1,t),a=ease(Math.min(1,k/.4)),b=ease(between(.25,1,k));
    q.copy(STRIKE).slerp(DRAWN,a).slerp(REST,b);p.copy(hit);p.x+=.035*a;p.y+=.035*a;p.z+=.05*a;p.lerp(RESTAT,b);
  }
  return out;
}
const _a=V(0,0,0),_b=V(0,0,0),_c=V(0,0,0),_d=V(0,0,0),_e=V(0,0,0),_q=new T.Quaternion(),_r=new T.Quaternion(),_m=new T.Matrix4(),_n=new T.Matrix4();
const turnTo=(ax,ay,bx,by,out)=>{ // the turn that lays the first pair of directions on the second
  _m.makeBasis(ax,ay,_c.crossVectors(ax,ay));_n.makeBasis(bx,by,_d.crossVectors(bx,by));return out.setFromRotationMatrix(_n.multiply(_m.transpose()));
};
// ---------- one arm: shoulder, elbow and wrist, from the fist backwards ----------
class Arm {
  constructor(s,bones){
    this.s=s;const at=n=>V(...RIG.bones[n+'_'+s]);this.S=at('upperarm');this.E=at('lowerarm');this.W=at('hand');this.A=at('lowerarm_twist_02');this.B=at('lowerarm_twist_01');
    this.bone=Object.fromEntries(['upperarm','lowerarm','lowerarm_twist_02','lowerarm_twist_01','hand'].map(n=>[n,bones[n+'_'+s]]));
    this.upper=this.S.distanceTo(this.E);this.lower=this.E.distanceTo(this.W);
    this.d1=this.E.clone().sub(this.S).normalize();this.d2=this.W.clone().sub(this.E).normalize();
    const front=V(0,0,1);this.n1=V().crossVectors(this.d1,front).normalize();this.n2=V().crossVectors(this.d2,front).normalize(); // the elbow bends to the front
    const f=RIG.hand[s].frame,g=V(...RIG.hand[s].grip);this.hold=g.sub(this.W);
    this.frame=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().set(...f[0],0,...f[1],0,...f[2],0,0,0,0,1));this.unframe=this.frame.clone().invert();
    this.roll=0;this.at=V();this.elbow=V();this.wrist=V();this.turn=new T.Quaternion();this.strain=0;
  }
  // axe: its place and turn. The thumb's side of the fist points up the haft; roll turns the fist about it.
  reach(q,foot,grip){
    const {s,turn,wrist,elbow}=this,up=_a.set(0,1,0).applyQuaternion(q);
    const across=_b.set(Math.cos(this.roll),0,Math.sin(this.roll)).applyQuaternion(q); // to where the fingers point from the wrist
    if(s==='l')up.negate();
    turn.setFromRotationMatrix(_m.makeBasis(up,across,_c.crossVectors(up,across))).multiply(this.unframe);
    up.set(0,grip,0).applyQuaternion(q).add(foot);                                  // the middle of the haft in his palm
    wrist.copy(this.hold).applyQuaternion(turn).negate().add(up);
    const S=this.at.copy(SHOULDER[s]),line=_d.copy(wrist).sub(S);let d=line.length();const most=(this.upper+this.lower)*.985;
    if(d>most){S.addScaledVector(line,(d-most)/d);d=most;line.copy(wrist).sub(S);}       // he leans into it
    line.divideScalar(d);
    const x=(this.upper**2-this.lower**2+d*d)/(2*d),h=Math.sqrt(Math.max(0,this.upper**2-x*x));
    const pole=_e.set(s==='r'?.75:-.62,-1,.25);pole.addScaledVector(line,-pole.dot(line)).normalize();
    elbow.copy(S).addScaledVector(line,x).addScaledVector(pole,h);
    const a=V().subVectors(elbow,S).normalize(),b=V().subVectors(wrist,elbow).normalize(),n=V().crossVectors(a,b);
    if(n.lengthSq()<1e-8)n.crossVectors(a,pole).negate();n.normalize();
    const upper=turnTo(this.d1,this.n1,a,n,this.qu||=new T.Quaternion()),lower=turnTo(this.d2,this.n2,b,n,this.ql||=new T.Quaternion());
    // what the hand turns about the forearm, the forearm shares along its length
    const rel=_q.copy(lower).invert().multiply(turn);if(rel.w<0)rel.set(-rel.x,-rel.y,-rel.z,-rel.w);
    const along=rel.x*this.d2.x+rel.y*this.d2.y+rel.z*this.d2.z;let twist=2*Math.atan2(along,rel.w);if(twist>Math.PI)twist-=2*Math.PI;
    this.twist=twist;const swing=2*Math.acos(Math.min(1,Math.hypot(along,rel.w)));this.strain=swing*swing+.22*twist*twist;
    this.set('upperarm',upper,S,this.S);this.set('lowerarm',lower,elbow,this.E);
    this.set('lowerarm_twist_02',_r.setFromAxisAngle(this.d2,twist/3).premultiply(lower),_b.copy(elbow).lerp(wrist,1/3),this.A);
    this.set('lowerarm_twist_01',_r.setFromAxisAngle(this.d2,twist*2/3).premultiply(lower),_b.copy(elbow).lerp(wrist,2/3),this.B);
    this.set('hand',turn,wrist,this.W);
  }
  set(name,q,at){const b=this.bone[name];if(!b)return;b.quaternion.copy(q);b.position.copy(at);}
}

// ---------- what they are made of ----------
const picture=(root,name,colour)=>{let t=null;root.traverse(o=>{if(o.name==='picture-'+name)t=o.material.map;});t.colorSpace=colour?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.needsUpdate=true;return t;};
function lit(mat,paint,own=float(1)){
  const {sky,bounce}=localLight();mat.colorNode=paint;mat.aoNode=sky.mul(own);mat.emissiveNode=bounce.mul(own).add(lamplight()).mul(paint.rgb);return mat;
}
function skinMaterial(root){
  const mat=new T.MeshStandardNodeMaterial({side:T.DoubleSide}),paint=texture(picture(root,'colour',true),uv()).rgb;
  // his skin is redder than the undyed cloth of the sleeve: that is where the light goes in and where it shines
  const skin=smoothstep(.34,.52,paint.r.sub(paint.b).div(max(paint.r,.02)));
  lit(mat,paint.mul(mix(vec3(1.05),vec3(1),skin)).mul(rainAmount.mul(.12).oneMinus()));
  mat.normalNode=normalMap(texture(picture(root,'normal'),uv()),vec2(.9));mat.roughnessNode=mix(float(.9),float(.56),skin).sub(rainAmount.mul(.2));mat.metalnessNode=float(0);
  return mat;
}
function woodMaterial(root){
  const mat=new T.MeshStandardNodeMaterial(),at=uv(),tone=uniform(new T.Color(1,1,1)),paint=texture(picture(root,'wood',true),at).rgb;
  const y=positionLocal.y,worn=smoothstep(.0,.05,y).mul(smoothstep(.19,.24,y).oneMinus()); // darker and smoother where his hands lie
  lit(mat,paint.mul(tone).mul(mix(vec3(1),vec3(.80,.74,.70),worn)));
  mat.normalNode=normalMap(texture(picture(root,'wood-n'),at),vec2(.8));mat.roughnessNode=mix(float(.74),float(.46),worn);mat.metalnessNode=float(0);
  return {mat,tone};
}
// tier: how far the axe has come. rust gives way to bare steel, then to the watered pattern, then gold is laid into it
const TIERS=[{rust:.85,rough:.60,dam:0,gold:0,wood:'#c2a98c'},{rust:.32,rough:.46,dam:0,gold:0,wood:'#ffffff'},{rust:.06,rough:.32,dam:0,gold:0,wood:'#f0c9a0'},{rust:0,rough:.27,dam:.12,gold:0,wood:'#d9a07c'},{rust:0,rough:.25,dam:1,gold:0,wood:'#a8705a'},{rust:0,rough:.21,dam:.75,gold:1,wood:'#7d4a3c'}];
function steelMaterial(root){
  const mat=new T.MeshStandardNodeMaterial({side:T.DoubleSide}),at=uv(),s=texture(picture(root,'steel'),at.mul(1.25)),u={rust:uniform(0),rough:uniform(.4),dam:uniform(0),gold:uniform(0),tip:uniform(.08)};
  const ground=smoothstep(.80,.86,at.x.mul(.13).sub(.03).div(u.tip)); // the bevel, bright from the whetstone
  const pits=s.g.oneMinus(),rust=clamp(u.rust.mul(1.25).add(s.r.sub(.5).mul(2.2)).add(pits.mul(.5)).sub(.35),0,1).mul(u.rust.greaterThan(.01).select(float(1),float(0))).mul(ground.mul(.85).oneMinus());
  const steel=mix(vec3(.40,.40,.41),vec3(.70,.71,.73),ground).mul(mix(float(1),mix(float(.42),float(1.18),s.b),u.dam)).mul(pits.mul(.55).oneMinus());
  // an inlaid line that follows the edge, and a row of lozenges
  const line=smoothstep(.007,.012,abs(at.x.mul(.13).sub(.03).div(u.tip).sub(.70))).oneMinus(),cell=abs(at.y.mul(15).fract().sub(.5)).mul(1.4).add(abs(at.x.mul(.13).sub(.03).div(u.tip).sub(.56)).mul(7));
  const gold=max(line,smoothstep(.40,.46,cell).oneMinus()).mul(u.gold);
  const paint=mix(mix(steel,mix(vec3(.17,.075,.035),vec3(.30,.13,.05),s.r),rust),vec3(.95,.62,.20),gold);
  lit(mat,paint,pits.mul(.4).oneMinus());
  mat.normalNode=normalMap(texture(picture(root,'steel-n'),at.mul(1.25)),vec2(mix(float(.75),float(.12),ground)));
  mat.roughnessNode=mix(mix(mix(u.rough.add(s.r.sub(.5).mul(.25)),float(.17),ground.mul(.75)),float(.86),rust),float(.24),gold);mat.metalnessNode=mix(float(.94),float(.1),rust);mat.envNode=glossySky();
  return {mat,u};
}
// an axe of tools/woodcutter/tripo-axes.mjs, with its own pictures
function forged(m,star,grey=0){ // grey: how much of its colour it loses
  const from=m.material,mat=new T.MeshStandardNodeMaterial(),at=uv(),orm=texture(from.roughnessMap,at),metal=orm.b;
  for(const t of [from.map,from.normalMap,from.roughnessMap])t.anisotropy=8;
  // Tripo's steel is nearly black: a brighter one keeps its shape in the shade of a palm
  const raw=texture(from.map,at).rgb,own=grey?mix(raw,vec3(raw.dot(vec3(.3,.6,.1))).mul(1.12),grey):raw,paint=own.mul(metal.mul(1.15).add(1)).min(vec3(.9));lit(mat,paint);
  if(star){const lines=smoothstep(.16,.5,max(own.r,max(own.g,own.b))).mul(smoothstep(.45,.8,metal));mat.emissiveNode=mat.emissiveNode.add(vec3(.10,.34,.85).mul(lines).mul(.55));} // its scratches and its edge hold a cold light
  mat.normalNode=normalMap(texture(from.normalMap,at),vec2(from.normalScale.x,from.normalScale.y));
  mat.roughnessNode=max(orm.g.sub(rainAmount.mul(.15)),float(.12));mat.metalnessNode=metal.mul(.88);mat.envNode=glossySky();return mat;
}
const plain=(colour,rough,metal)=>{const m=new T.MeshStandardNodeMaterial();lit(m,vec3(...colour));m.roughnessNode=float(rough);m.metalnessNode=float(metal);if(metal)m.envNode=glossySky();return m;};
// palm wood has no rings: it is pale and soft, full of dark fibres that run up the trunk, so a level cut is dotted with them and a
// slanting one shows them as short strokes
const palmWood=(p,tone=float(1))=>mix(vec3(.80,.60,.36),vec3(.40,.22,.10),smoothstep(.12,.55,mx_noise_float(vec3(p.x.mul(820),p.y.mul(120),p.z.mul(820)))).mul(.6)).mul(mx_noise_float(p.mul(60)).mul(.22).add(.96)).mul(tone);
const freshWood=()=>{
  const m=new T.MeshStandardNodeMaterial({side:T.DoubleSide}),p=positionLocal,rim=smoothstep(.72,1,uv().sub(.5).length().mul(2));
  lit(m,palmWood(p,mix(float(1),float(.62),rim)));m.roughnessNode=float(.9);return m; // denser and darker under the bark
};

// ---------- the cut ----------
// A patch that lies on the bark. Each point looks along the eye's ray into a wedge of two flat cuts and shows what it meets there,
// so the notch is as deep as it looks from every side. Outside the wedge the bark behind it shows.
function notchMaterial(){
  const mat=new T.MeshStandardNodeMaterial(),u={deep:uniform(0),half:uniform(.05),radius:uniform(.1)};
  const eye=modelWorldMatrixInverse.mul(vec4(cameraPosition,1)).xyz,p=varying(positionGeometry),ray=normalize(p.sub(eye)); // here: x across, y up, z out of the trunk, the middle of the bark at z=0
  const lie=modelViewMatrix.mul(vec4(positionGeometry,1));mat.vertexNode=cameraProjectionMatrix.mul(vec4(lie.xyz.mul(float(1).sub(float(.016).div(lie.xyz.length()))),1));
  const hit=Fn(()=>{
    const inward=p.z.negate(),k=u.deep.div(u.half),ragged=mx_noise_float(vec3(p.x.mul(170),1.3,0)).mul(.005).add(mx_noise_float(vec3(p.x.mul(45),7.7,0)).mul(.006));
    Discard(inward.greaterThan(u.deep.sub(abs(p.y.add(ragged)).mul(k))));
    const up=u.deep.sub(k.mul(p.y)).sub(inward).div(ray.z.negate().add(k.mul(ray.y))),down=u.deep.add(k.mul(p.y)).sub(inward).div(ray.z.negate().sub(k.mul(ray.y)));
    const a=select(up.greaterThan(0),up,float(9)),b=select(down.greaterThan(0),down,float(9)),upper=a.lessThan(b),t=a.min(b);
    return vec4(p.add(ray.mul(t)),select(upper,float(1),float(0)));
  })().toVar();
  const depth=clamp(hit.z.negate().div(u.deep.max(.001)),0,1),run=hit.y.div(u.half);
  const fibre=mx_noise_float(hit.xyz.mul(420)),step=mx_noise_float(vec3(hit.x.mul(26),run.mul(5),3.1)),wood=palmWood(hit.xyz,step.mul(.16).add(1));
  const bark=smoothstep(.012,.003,hit.z.negate().sub(u.radius.sub(sqrt(u.radius.mul(u.radius).sub(hit.x.mul(hit.x)).max(0)))));
  lit(mat,mix(wood,vec3(.23,.14,.08),bark.mul(.8)),mix(float(1),float(.38),depth.mul(depth)));
  mat.normalNode=transformNormalToView(normalize(vec3(step.mul(.012).add(fibre.mul(.006)),select(hit.w.greaterThan(.5),u.deep.negate(),u.deep),u.half)));
  mat.roughnessNode=float(.88);
  return {mat,u};
}
function markMaterial(){
  const mat=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,depthTest:true}),u={time:uniform(0),on:uniform(1),hot:uniform(0),rare:uniform(0)};
  const lie=modelViewMatrix.mul(vec4(positionGeometry,1));mat.vertexNode=cameraProjectionMatrix.mul(vec4(lie.xyz.mul(float(1).sub(float(.021).div(lie.xyz.length()))),1));
  const r=uv().sub(.5).length().mul(2),ring=smoothstep(.09,.02,abs(r.sub(.84))),dot=smoothstep(.17,.09,r),pulse=sin(u.time.mul(5)).mul(.16).add(.84),halo=smoothstep(1,.2,r).mul(.16);
  mat.colorNode=mix(mix(vec3(1.5,.95,.30),vec3(1.2,1.6,.55),u.hot),mix(vec3(.05,1.0,1.5),vec3(.5,1.6,1.8),u.hot),u.rare).mul(u.rare.mul(.5).add(1.25));mat.opacityNode=ring.add(dot).add(halo).mul(pulse).mul(u.on).clamp(0,1);
  return {mat,u};
}

// ---------- palms: the one he is at, and those that come down ----------
const leaning=y=>{const t=between(.35,1.31,y);return t*t*(3-2*t);}; // render-grove.js: how a palm beside a wall leans away from it
const isWood=(geometry,i)=>{const r=geometry.attributes._rig;return !r||r.getX(i)*255<1.5;}; // trunk and the stumps of old fronds, not leaf, fruit or twig (render-grove.js)
// Loose corners of a level cut, sorted into the trunks they belong to (a clump of palms has several).
function trunks(rim){
  const left=rim.slice(),out=[];
  while(left.length){
    const one=[left.pop()];for(let i=0;i<one.length;i++)for(let k=left.length-1;k>=0;k--)if(Math.hypot(left[k][0]-one[i][0],left[k][1]-one[i][1])<.045){one.push(left[k]);left[k]=left[left.length-1];left.pop();}
    if(one.length<10)continue;
    let x0=9,x1=-9,z0=9,z1=-9;for(const [x,z] of one){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}
    const x=(x0+x1)/2,z=(z0+z1)/2,seen=new Set(one.map(p=>Math.floor((Math.atan2(p[1]-z,p[0]-x)/Math.PI+1)*6)%12)),far=one.map(p=>Math.hypot(p[0]-x,p[1]-z)).sort((a,b)=>a-b),r=far[Math.floor(far.length*.7)];
    if(seen.size>=8&&r>.03&&r<.3)out.push({x,z,r,rim:one});
  }
  return out.sort((a,b)=>Math.hypot(a.x,a.z)-a.r*2-Math.hypot(b.x,b.z)+b.r*2); // the thick one nearest the root first: he cuts that
}
/** How thick the trunk is at height h above its foot, and where its middle is there, read off the model that is drawn. */
export function trunkGirth(geometry,site,h){
  const p=geometry.attributes.position,I=geometry.index,cut=h/site.sy,rim=[],at=i=>I?I.getX(i):i,done=new Set();
  for(let i=0,n=I?I.count:p.count;i<n;i+=3)for(let k=0;k<3;k++){
    const a=at(i+k),b=at(i+(k+1)%3),ya=p.getY(a),yb=p.getY(b);if((ya>=cut)===(yb>=cut)||!isWood(geometry,a))continue;const key=a<b?a*1e6+b:b*1e6+a;if(done.has(key))continue;done.add(key);
    const t=(cut-ya)/(yb-ya),x=p.getX(a)+(p.getX(b)-p.getX(a))*t,z=p.getZ(a)+(p.getZ(b)-p.getZ(a))*t;rim.push([x,z]);
  }
  const one=trunks(rim)[0],c=Math.cos(site.yaw),s=Math.sin(site.yaw),k=leaning(cut);if(!one)return {x:site.leanX*k,z:site.leanZ*k,r:.09};
  return {x:(c*one.x+s*one.z)*site.sx+site.leanX*k,z:(-s*one.x+c*one.z)*site.sz+site.leanZ*k,r:Math.max(.035,Math.min(.2,one.r*site.sx))};
}
// The same tree sawn in two at height cut (in its own measure): the part below, the part above, and the outline of the trunk there,
// so that the bare wood fills the bark exactly.
function sawn(geometry,cut,site){
  const c=Math.cos(site.yaw),s=Math.sin(site.yaw),lx=(c*site.leanX-s*site.leanZ)/site.sx,lz=(s*site.leanX+c*site.leanZ)/site.sz; // the lean, in the palm's own axes
  const names=Object.keys(geometry.attributes).filter(k=>k!=='_grove'),from=names.map(k=>geometry.attributes[k]),n=from[0].count,extra=names.map(()=>[]),pos=geometry.attributes.position,I=geometry.index,at=i=>I?I.getX(i):i;
  const y=new Float32Array(n),low=[],high=[],edge=new Map(),rim=[];let count=n;for(let i=0;i<n;i++)y[i]=pos.getY(i);
  const split=(a,b)=>{ // the corner on the cut between a and b
    const key=a<b?a+'/'+b:b+'/'+a;let e=edge.get(key);if(e!==undefined)return e;const t=(cut-y[a])/(y[b]-y[a]);
    from.forEach((A,k)=>{for(let q=0;q<A.itemSize;q++)extra[k].push(A.getComponent(a,q)+(A.getComponent(b,q)-A.getComponent(a,q))*t);});
    const x=pos.getX(a)+(pos.getX(b)-pos.getX(a))*t,z=pos.getZ(a)+(pos.getZ(b)-pos.getZ(a))*t;if(isWood(geometry,a))rim.push([x,z]);
    edge.set(key,e=count++);return e;
  };
  for(let i=0,m=I?I.count:n;i<m;i+=3){
    const v=[at(i),at(i+1),at(i+2)],up=v.map(q=>y[q]>=cut),k=up[0]+up[1]+up[2];if(!k){low.push(...v);continue;}if(k===3){high.push(...v);continue;}
    const one=up.findIndex(q=>q===(k===1)),a=v[one],b=v[(one+1)%3],d=v[(one+2)%3],p=split(a,b),q=split(a,d),[tip,rest]=k===1?[high,low]:[low,high];
    tip.push(a,p,q);rest.push(p,b,d,p,d,q);
  }
  const attributes={};
  names.forEach((k,q)=>{const A=from[q],size=A.itemSize,C=A.array.constructor,out=new C(count*size),whole=A.normalized&&C!==Float32Array?(C===Uint8Array?255:C===Int8Array?127:C===Uint16Array?65535:32767):1;
    for(let i=0;i<n;i++)for(let e=0;e<size;e++)out[i*size+e]=Math.round(A.getComponent(i,e)*whole*(whole>1?1:0))||(whole>1?0:A.getComponent(i,e));
    extra[q].forEach((v,i)=>{out[n*size+i]=whole>1?Math.round(v*whole):v;});
    if(k==='position')for(let i=0;i<count;i++){const h=leaning(out[i*3+1]);out[i*3]+=lx*h;out[i*3+2]+=lz*h;}
    attributes[k]=new T.BufferAttribute(out,size,A.normalized);});
  const half=index=>{const g=new T.BufferGeometry();for(const k in attributes)g.setAttribute(k,attributes[k]);g.setAttribute('_grove',new T.InstancedBufferAttribute(new Float32Array([0,1,0,0]),4));g.setIndex(index);return g;};
  // the bare wood: for every trunk the outermost bark in each direction, a little inside it
  const N=56,h=leaning(cut),P=[],U=[],F=[],O=[];
  for(const one of trunks(rim)){
    const far=new Float32Array(N),o=P.length/3;for(const [x,z] of one.rim){const b=Math.floor((Math.atan2(z-one.z,x-one.x)/(Math.PI*2)+1)*N)%N;far[b]=Math.max(far[b],Math.hypot(x-one.x,z-one.z));}
    const full=Array.from(far,(r,i)=>{if(r)return r;let a=1,b=1;while(a<N&&!far[(i-a+N)%N])a++;while(b<N&&!far[(i+b)%N])b++;return (far[(i-a+N)%N]*b+far[(i+b)%N]*a)/(a+b);});
    const even=full.map((r,i)=>Math.max(r,[-2,-1,0,1,2].map(d=>full[(i+d+N)%N]).sort((a,b)=>a-b)[2]*.9)); // no gap where the bark is torn
    P.push(one.x+lx*h,cut,one.z+lz*h);U.push(.5,.5);O.push(0,1,0);
    for(let i=0;i<N;i++){const a=(i+.5)/N*Math.PI*2,r=even[i]*.985;P.push(P[o*3]+Math.cos(a)*r,cut,P[o*3+2]+Math.sin(a)*r);U.push(.5+Math.cos(a)*.5,.5+Math.sin(a)*.5);O.push(0,1,0);F.push(o,o+(i+1)%N+1,o+i+1);}
  }
  const cap=new T.BufferGeometry();cap.setAttribute('position',new T.Float32BufferAttribute(P,3));cap.setAttribute('normal',new T.Float32BufferAttribute(O,3));cap.setAttribute('uv',new T.Float32BufferAttribute(U,2));cap.setIndex(F);
  return {low:half(low),high:half(high),cap};
}

export async function createCutterView({scene,camera,fx,ground}){
  await MeshoptDecoder.ready;
  const response=await fetchAgain(new URL('../assets/models/woodcutter-hands.bin',import.meta.url));if(!response.ok)throw Error('Missing woodcutter-hands.bin');
  const {scene:root}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await response.arrayBuffer(),'');
  const rig=new T.Group(),axe=new T.Group(),bones={},part={};rig.name='woodcutter-view';rig.visible=false;
  root.traverse(o=>{if(o.isBone)bones[o.name]=o;else if(o.isMesh&&!o.name.startsWith('picture-'))part[o.name]=o;});
  const wood=woodMaterial(root),steel=steelMaterial(root),skin=skinMaterial(root),brass=plain([.72,.46,.17],.34,.95),leather=plain([.16,.075,.04],.72,0);
  part.arms.material=skin;part.haft.material=wood.mat;part.wrap.material=leather;part.ring.material=brass;
  for(const b of Object.values(bones))rig.add(b);
  for(const [n,m] of Object.entries(part)){m.frustumCulled=false;m.receiveShadow=true;m.castShadow=false;if(n.startsWith('head'))m.material=steel.mat;(n==='arms'?rig:axe).add(m);}
  // the second edge of a two-handed axe, and the axe for his left hand
  for(let i=0;i<6;i++){const m=part['head'+i].clone();m.quaternion.premultiply(FLIP);m.position.set(-m.position.x,m.position.y,-m.position.z);m.name='back'+i;axe.add(m);}
  for(const m of axe.children)m.userData.own={p:m.position.toArray(),s:m.scale.toArray()}; // the file's own place and size of each part (its points are packed)
  const axe2=axe.clone();rig.add(axe,axe2);scene.add(rig);const sides=[axe,axe2].map(g=>Object.fromEntries(g.children.map(m=>[m.name,m])));let hold=HOLDS.one,held='',hand='r',charge=null;
  const arms={r:new Arm('r',bones),l:new Arm('l',bones)},pose={q:new T.Quaternion(),p:V()},foot=V(),other=V(),target=V(.02,-.02,-.56);
  const cut=notchMaterial(),notch=new T.Mesh(new T.BufferGeometry(),cut.mat),spot=markMaterial(),mark=new T.Mesh(new T.CircleGeometry(1,28),spot.mat);
  for(const m of [notch,mark]){m.visible=false;m.frustumCulled=false;m.renderOrder=3;scene.add(m);}notch.receiveShadow=true;
  // the wood on his shoulder: at the left edge of what he sees, rocking with his steps
  const load=new T.Group();let laden=0,weight=0;rig.add(load);load.visible=false;
  // Modelled things besides his axes: log-bundle, heartwood, star-iron. Each is fetched once
  const props=new Map();
  function fetchProp(name){
    let p=props.get(name);if(p)return p.done;p={mesh:null};props.set(name,p);
    return p.done=(async()=>{
      const r=await fetchAgain(new URL(`../assets/models/prop-${name}.bin`,import.meta.url));if(!r.ok)throw Error('Missing '+name);
      const {scene:one}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await r.arrayBuffer(),'');let m=null;one.updateMatrixWorld(true);one.traverse(o=>{if(o.isMesh)m=o;});
      const o=new T.Mesh(m.geometry,forged(m,false,name==='log-bundle'?.45:0));m.matrixWorld.decompose(o.position,o.quaternion,o.scale);o.frustumCulled=false;o.receiveShadow=true;p.mesh=new T.Group();p.mesh.add(o);
    })().catch(e=>{props.delete(name);console.warn('[Oasis Keep] prop',e);});
  }
  // a rare find comes up before his eyes, turns once and is put away
  let find=null;const SHOW=3.2,smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
  function present(name){fetchProp(name).then(()=>{const g=props.get(name)?.mesh;if(!g||!rig.visible)return;if(find)rig.remove(find.g);find={g,t:0};g.visible=false;rig.add(g);});}
  function presenting(dt){
    if(!find)return;const f=find;f.t+=dt;if(f.t>=SHOW){rig.remove(f.g);find=null;return;}
    const up=smooth(f.t/.45),off=smooth((f.t-SHOW+.4)/.4);f.g.visible=true;f.g.position.set(-.01,.045+.13*weight-.2*(1-up)-.2*off,-.36);f.g.rotation.set(.35,f.t*2.1-.6,.3);f.g.scale.setScalar(Math.max(.001,1.25*up*(1-off)));
  }
  function shoulder(item,n){ // item: render.js bundle(). n: how full, 0 to 1
    laden=n>0?1:0;if(!laden)return;load.userData.full=.8+.3*n;
    const logs=props.get('log-bundle');if(!logs)fetchProp('log-bundle');
    if(logs?.mesh){if(load.userData.item!==logs){load.clear();load.userData.item=logs;logs.mesh.rotation.set(Math.PI/2,0,.3);load.add(logs.mesh);}return;}
    if(!item)return;
    if(load.userData.item!==item){load.clear();load.userData.item=item;item.geo.computeBoundingBox();const b=item.geo.boundingBox,c=b.getCenter(V()),s=b.getSize(V()),k=.5/Math.max(s.x,s.y,s.z);const m=new T.InstancedMesh(item.geo,item.mat,1);m.setMatrixAt(0,new T.Matrix4().makeScale(k,k,k).multiply(new T.Matrix4().makeTranslation(-c.x,-c.y,-c.z)));m.setColorAt(0,new T.Color(1,1,1));m.frustumCulled=false;m.receiveShadow=true;m.rotation.y=s.x>s.z?Math.PI/2:0;load.add(m);}
  }
  const pale=freshWood(),falling=[];let jar=0,tier=-1,reach=.06,swing=0,span=1,struck=true,site=null,kick=0,stuck=V();
  const lights=woodLights(scene,camera,pale,ground);
  // The forged axes, each fetched when it is first wanted. key: two, dual, star or one0 to one5
  const forge=new Map(),sort=(k,arm,star)=>arm!=='one'?arm:star?'star':'one'+k;let axeKey='';
  function fetchAxe(key){
    let f=forge.get(key);if(f)return f.done;f={pair:null};forge.set(key,f);
    return f.done=(async()=>{
      const r=await fetchAgain(new URL(`../assets/models/axe-${key}.bin`,import.meta.url));if(!r.ok)throw Error('Missing axe '+key);
      const {scene:one}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await r.arrayBuffer(),'');let m=null;one.updateMatrixWorld(true);one.traverse(o=>{if(o.isMesh)m=o;});
      const mat=forged(m,key==='star');f.pair=(key==='dual'?[axe,axe2]:[axe]).map(g=>{const o=new T.Mesh(m.geometry,mat);m.matrixWorld.decompose(o.position,o.quaternion,o.scale);o.name='forged-'+key;o.frustumCulled=false;o.receiveShadow=true;o.visible=false;g.add(o);return o;});
      if(axeKey===key)setTier(...asked,true);
    })().catch(e=>{forge.delete(key);console.warn('[Oasis Keep] axe',e);}); // he keeps the plain one
  }
  let asked=[0,'one',false];
  /** k: how far the ordinary axe has come, arm: one, two or dual, star: he owns the star axe */
  function setTier(k,arm='one',star=false,again=false){
    const key=sort(k,arm,star);if(k===tier&&key===axeKey&&!again)return;const anew=arm!==held,t=TIERS[k];tier=k;held=arm;axeKey=key;asked=[k,arm,star];if(!again)fetchAxe(key);
    const mine=forge.get(key)?.pair,size=AXE_MODELS[key],h=hold=mine?{...HOLDS[arm],top:size.top}:HOLDS[arm];reach=mine?size.reach-.004:(RIG.axe.reach[k]-.004)*h.head;
    for(const [n,f] of forge)for(const o of f.pair||[])o.visible=n===key;
    for(const p of sides){
      for(let i=0;i<6;i++){p['head'+i].visible=i===k&&!mine;p['back'+i].visible=i===k&&arm==='two'&&!mine;}p.haft.visible=!mine;p.wrap.visible=k>0&&!mine;p.ring.visible=k>2&&!mine;
      for(const [n,m] of Object.entries(p)){const top=/^(head|back|ring)/.test(n);const {p:at,s:size}=m.userData.own,w=top?h.head:h.thick,l=top?h.head:n==='haft'?(h.top+.03*h.head)/(EDGE_Y+.03):1;m.scale.set(size[0]*w,size[1]*l,size[2]*w);m.position.set(at[0]*w,at[1]*l+(top?h.top-EDGE_Y*h.head:0),at[2]*w);}
    }
    axe2.visible=arm==='dual';if(anew){swing=0;hand='r';}if(anew||again){settle();lay();}
    steel.u.rust.value=t.rust;steel.u.rough.value=t.rough;steel.u.dam.value=t.dam;steel.u.gold.value=t.gold;steel.u.tip.value=RIG.axe.reach[k];wood.tone.value.set(t.wood);
  }
  function lay(){ // the axe where the swing has it, and the arms to it
    if(held!=='dual'){put('r',swing,jar);axe.quaternion.copy(pose.q);axe.position.copy(foot);arms.r.reach(pose.q,foot,hold.grip);arms.l.reach(pose.q,foot,hold.left);return;}
    for(const s of ['r','l']){const mine=s===hand,g=s==='r'?axe:axe2;put(s,mine?swing:0,mine?jar:0);g.quaternion.copy(pose.q);g.position.copy(foot);arms[s].reach(pose.q,foot,hold.grip);}
  }
  function put(s,t,ring=0){ // pose and foot of the axe in this hand
    const left=held==='dual'&&s==='l';other.copy(target);if(left)other.x*=-1;axePose(t,other,reach,pose,hold);if(left)mirror(pose);
    if(ring)pose.q.multiply(_q.setFromAxisAngle(_a.set(0,0,1),ring));foot.set(0,-hold.grip,0).applyQuaternion(pose.q).add(pose.p);
  }
  // each fist keeps one place on the haft for good: the turn about it that asks the least of his wrists over a whole swing
  function settle(){
    for(const a of Object.values(arms)){
      let best=0,least=1e9;
      for(let k=0;k<72;k++){a.roll=k/72*Math.PI*2;let most=0,sum=0;for(let i=0;i<=14;i++){put(a.s,i/14);a.reach(pose.q,foot,a.s==='l'&&held!=='dual'?hold.left:hold.grip);most=Math.max(most,a.strain);sum+=a.strain/15;}if(most*.5+sum<least){least=most*.5+sum;best=a.roll;}}
      a.roll=best;
    }
  }
  setTier(0);
  /** The bark in front of him, for the crosshair: how far along the ray, and where on the trunk. */
  function aim(s,from,dir){
    const cx=s.x+s.girth.x,cz=s.z+s.girth.z,r=s.girth.r,ox=from.x-cx,oz=from.z-cz,a=dir.x*dir.x+dir.z*dir.z,b=ox*dir.x+oz*dir.z,c=ox*ox+oz*oz-r*r,k=b*b-a*c;
    if(k<0||a<1e-6)return null;const t=(-b-Math.sqrt(k))/a;return t>0?from.clone().addScaledVector(dir,t):null;
  }
  // the patch for the notch: a piece of the trunk's own round, a touch proud of the bark
  function patch(r){
    const R=r*.98,P=[],N=[],I=[],w=16,h=6,half=.075;
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){const a=(i/w-.5)*2.7;P.push(Math.sin(a)*R,(j/h-.5)*2*half,(Math.cos(a)-1)*R);N.push(Math.sin(a),0,Math.cos(a));}
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){const a=j*(w+1)+i;I.push(a,a+1,a+w+2,a,a+w+2,a+w+1);}
    notch.geometry.dispose();const g=notch.geometry=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setIndex(I);cut.u.radius.value=R;
  }
  /** Shows the cut in this palm: s from palm(), dir: the way it faces, done: 0 to 1 */
  function showCut(s,dir,done){
    if(!s){notch.visible=mark.visible=false;site=null;return;}
    if(site!==s.key){site=s.key;patch(s.girth.r);}
    const R=cut.u.radius.value;notch.position.set(s.x+s.girth.x+Math.sin(dir)*R,s.y+s.high,s.z+s.girth.z+Math.cos(dir)*R);notch.rotation.set(0,dir,0);
    cut.u.deep.value=R*(.12+1.05*done);cut.u.half.value=.016+.036*done;notch.visible=done>0;
  }
  /** The mark: a (sideways, in turns about the trunk) and y (up) from the middle of the cut */
  function showMark(s,dir,m,size,hot,rare){
    mark.visible=!!s&&!!m;if(!mark.visible)return;
    const R=s.girth.r+.004,a=dir+m.a;mark.position.set(s.x+s.girth.x+Math.sin(a)*R,s.y+s.high+m.y,s.z+s.girth.z+Math.cos(a)*R);mark.rotation.set(0,a,0);mark.scale.setScalar(size);
    spot.u.hot.value+=((hot?1:0)-spot.u.hot.value)*.35;spot.u.rare.value=rare?1:0;
  }
  /** Everything about the palm on a tile that this view needs. at: from render.js palmAt. An acacia forks low, so it is cut low. */
  function palm(at,key){const high=at.kind==='acacia'?.2:.4;return {...at,key,high,away:at.kind==='acacia'?.2:.29,girth:trunkGirth(at.geometry,at,high),level:trunkGirth(at.geometry,at,EYE)};}
  // The sawn tree is made while the first blows fall and drawn with no size, so that its shaders are there when it comes down:
  // otherwise the palm would be gone for a second, and then lie on the ground.
  const NOTHING=new T.Matrix4().makeScale(0,0,0);let ready=null;
  function prepare(s){
    if(ready?.key===s.key)return;unready();
    const part=sawn(s.geometry,s.high/s.sy,s),fall=new T.Group(),stay=new T.Group(),colour=new T.Color(...s.tint);
    const make=(g,to)=>{const m=new T.InstancedMesh(g,s.material,1);m.setMatrixAt(0,NOTHING);m.setColorAt(0,colour);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;to.add(m);return m;};
    const tree=make(part.high,fall),stump=make(part.low,stay),top=new T.Mesh(part.cap,pale),butt=new T.Mesh(part.cap.clone(),pale);
    for(const m of [top,butt]){m.matrixAutoUpdate=false;m.matrix.copy(NOTHING);m.receiveShadow=true;m.frustumCulled=false;}stay.add(top);fall.add(butt);
    fall.position.set(s.x,s.y,s.z);stay.position.set(s.x,s.y,s.z);scene.add(fall,stay);ready={key:s.key,fall,stay,tree,stump,top,butt};
  }
  function unready(){if(ready){discard(ready.fall);discard(ready.stay);ready=null;}}
  function fell(s,away){
    prepare(s);const {fall,stay,tree,stump,top,butt}=ready;ready=null;
    // the hinge: the far lip of the cut
    const hinge=V(s.girth.x+Math.sin(away)*s.girth.r*.8,s.high,s.girth.z+Math.cos(away)*s.girth.r*.8),place=new T.Matrix4().compose(V(-hinge.x,-hinge.y,-hinge.z),about(V(0,1,0),s.yaw),V(s.sx,s.sy,s.sz));
    const root=.035,base=new T.Matrix4().compose(V(0,-root,0),about(V(0,1,0),s.yaw),V(s.sx,s.sy*(s.high+root)/s.high,s.sz)); // its foot a little deeper in the ground
    tree.setMatrixAt(0,place);stump.setMatrixAt(0,base);stump.instanceMatrix.needsUpdate=true;top.matrix.copy(base);top.matrixWorldNeedsUpdate=true;fall.position.set(s.x+hinge.x,s.y+hinge.y,s.z+hinge.z);
    // The palm's own shader adds the wind to a place in the world, so the turn has to be in the instance and not in the group.
    const tall=s.geometry.boundingBox?.max.y*s.sy||2;
    clearStump(s.key);stumps.set(s.key,stay);
    falling.push({fall,tree,place,butt,axis:V(Math.cos(away),0,-Math.sin(away)),away,tall:tall-s.high,a:.02,v:.12,age:0,end:Math.PI/2+Math.atan2(s.high,tall*.62)*.9,down:false,s});
  }
  const _t=new T.Matrix4(),turn=new T.Quaternion();
  const stumps=new Map(); // they stand until he goes back; render.js draws its own from then on
  function clearStump(key){const o=stumps.get(key);if(o){stumps.delete(key);discard(o);}}
  function discard(g){scene.remove(g);g.traverse(o=>{if(o.isMesh)o.geometry.dispose();if(o.isInstancedMesh)o.dispose();});}
  function fallOn(dt,onDown){
    for(let i=falling.length-1;i>=0;i--){
      const f=falling[i];f.age+=dt;
      if(!f.down){
        f.v+=2.7*Math.sin(Math.max(.05,f.a))*dt;f.a+=f.v*dt;
        if(f.a>=f.end){
          f.a=f.end;if(f.v>.7)f.v*=-.16;else{f.down=true;f.age=0;}
          if(!f.landed){f.landed=true;const dx=Math.sin(f.away),dz=Math.cos(f.away);for(let k=.3;k<f.tall;k+=.22){const x=f.s.x+dx*k,z=f.s.z+dz*k;fx.dust(x+(Math.random()-.5)*.4,ground(x,z)+.06,z+(Math.random()-.5)*.4,2,.8,.6);}onDown?.(f.s.x+dx*f.tall*.6,f.s.z+dz*f.tall*.6);}
        }
        if(f.v<0)f.v+=6*dt;
      }
      const sink=f.down?Math.max(0,f.age-7)*.09:0;turn.setFromAxisAngle(f.axis,f.a);_t.makeRotationFromQuaternion(turn).multiply(f.place);f.tree.setMatrixAt(0,_t);f.tree.instanceMatrix.needsUpdate=true;
      f.butt.matrix.copy(_t);f.butt.matrixWorldNeedsUpdate=true;
      f.fall.position.y=f.s.y+f.s.high-sink;
      if(sink>.75)drop(i);
    }
  }
  function drop(i){discard(falling[i].fall);falling.splice(i,1);}
  const look={x:0,y:0},was={yaw:0,pitch:0};
  return {
    rig,part,arms,point:V,setTier,
    /** Fetches an axe ahead of time; settles when it is there, or cannot be had. */
    axe:(k,arm='one',star=false)=>fetchAxe(sort(k,arm,star)),palm,aim,shoulder,present,showCut,showMark,prepare,fell,stumps,clearStump,get swing(){return swing;},get busy(){return swing>0;},get falling(){return falling.length;},
    open(){rig.visible=true;swing=0;fetchProp('log-bundle');},
    lights,
    close(){rig.visible=false;if(find){rig.remove(find.g);find=null;}lights.clear();unready();showCut(null);mark.visible=false;while(falling.length)drop(0);for(const k of [...stumps.keys()])clearStump(k);},
    /** Begins a blow that takes so many seconds. */
    strike(seconds,light=null){if(swing>0)return false;charge=light;if(light)lights.colour(light);if(held==='dual')hand=hand==='r'?'l':'r';swing=1e-4;span=seconds;struck=false;return true;},
    chips(at,dir,n,big){for(let i=0;i<n;i++)fx.work('wood',at.x-Math.cos(dir)*.3,at.y-.04,at.z-Math.sin(dir)*.3,dir);if(big)fx.dust(at.x,at.y,at.z,3,.3,.3);},
    /** where: the point on the bark the crosshair is on, or null. Answers true at the moment the edge meets it. */
    frame(dt,{where,walk=0,stride=0,time=0,onDown}){
      let met=false;const before=swing;
      if(swing>0){swing+=dt/span;if(!struck&&swing>=BLOW){struck=true;met=true;}if(swing>=1)swing=0;}
      camera.updateMatrixWorld();
      // aimed at the wood until the edge is in it; then it stays where it struck
      if(where&&before<BLOW){_a.copy(where).applyMatrix4(_m.copy(camera.matrixWorld).invert()).divideScalar(SIZE);if(_a.z<-.12){const far=_a.length();if(far>.64)_a.multiplyScalar(.64/far);target.lerp(_a,Math.min(1,dt*18));if(before>BLOW*.6)target.copy(_a);}stuck.copy(where);}
      else if(before>=BLOW&&before<BLOW+.14&&stuck.lengthSq())target.copy(stuck).applyMatrix4(_m.copy(camera.matrixWorld).invert()).divideScalar(SIZE);
      else if(!before)target.lerp(_a.set(.02,-.02,-.56),Math.min(1,dt*6));
      // his arms follow his look a moment late, and swing with his steps
      const e=camera.rotation;let dy=e.y-was.yaw,dp=e.x-was.pitch;was.yaw=e.y;was.pitch=e.x;if(Math.abs(dy)>1)dy=0;
      const free=swing>0?between(BLOW,BLOW*.5,swing)+between(BLOW+.14,1,swing):1;
      look.x+=(Math.max(-.05,Math.min(.05,dy*.9))-look.x)*Math.min(1,dt*12);look.y+=(Math.max(-.05,Math.min(.05,-dp*.9))-look.y)*Math.min(1,dt*12);
      kick=Math.max(0,kick-dt*7);if(met)kick=1;
      const bob=walk*free,s=Math.sin(stride*Math.PI*2),c=Math.sin(stride*Math.PI*4);
      rig.position.set((look.x*.5+s*.006*bob)*SIZE,(look.y*.5-Math.abs(c)*.006*bob+Math.sin(time*1.7)*.0022*free)*SIZE,0).applyQuaternion(camera.quaternion).add(camera.position);
      rig.quaternion.copy(camera.quaternion);rig.scale.setScalar(SIZE);
      jar=kick>0&&swing>=BLOW?Math.sin(kick*26)*kick*.014:0; // it rings in his hands
      // under a load the axe hangs low in his hands
      weight+=(laden-weight)*Math.min(1,dt*7);if(weight>.002)rig.translateY(-.13*weight*SIZE);
      load.visible=weight>.03;if(load.visible){load.scale.setScalar(load.userData.full||1);load.position.set(-.335-.12*(1-weight),.185+.13*weight-.22*(1-weight)+Math.sin(stride*Math.PI*4)*.005*walk,-.34);load.rotation.set(.06+Math.sin(stride*Math.PI*2)*.012*walk,-.10,.05);}
      presenting(dt);lay();
      if(charge&&swing>BLOW*.66&&swing<BLOW+.03){ // the edge leaves its light in the air
        const g=hand==='l'?axe2:axe;rig.updateMatrixWorld(true);lights.trail(g.localToWorld(_a.set(reach,hold.top,0)),g.localToWorld(_b.set(reach*.55,hold.top-.035,0)),.32);
      }
      lights.frame(dt,time);
      spot.u.time.value=time;fallOn(dt,onDown);return met;
    },
    debug:{pose(t){swing=t;struck=true;lay();},settle,target,hold(){return Object.values(arms).map(a=>[a.s,a.roll,a.strain,a.twist]);}},
  };
}
