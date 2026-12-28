// Life in the figures of Ultra Fidelity, worked out per corner on the graphics card: breath, coats and capes in the wind, the
// tails, ears and heads of the beasts. The poses stay the game's own. How freely a corner moves was measured offline
// (tools/ultra/unit-motion.py) and is read by its number from a small texture, since a posed figure already fills all eight
// vertex buffers. Everything a man holds and everything he stands on has no weight there.
import * as T from 'three';
import { Fn, attribute, uniform, float, vec2, vec3, ivec2, int, mix, sin, cos, step, smoothstep, vertexIndex, textureLoad,
  referenceAttribute, positionLocal, positionGeometry, normalLocal } from 'three/tsl';
import { flameTime, windForce, windWay } from '../light-field.js';

export const FULL=.06;            // units at full weight; MOST in tools/ultra/unit-motion.py
export const WIDE=256;
const REST=[128,0,0,0];
export const stir=uniform(1);     // dial for all of it, 0 stands still
// Where a beast's neck turns, in its own units (x ahead, y up).
export const NECKS={horsearcher:[.2,.55],camelknight:[.22,.52],nanny:[.14,.38],billy:[.14,.36],dromedary:[.26,.58],packcamel:[.26,.5]};
const BEASTS=new Set([...Object.keys(NECKS),'warelephant','hen','rooster','dove','eagle','sandworm']);

// The weights as a texture with room for the longest pose: some carry a tool behind the corners of the body.
export function weightSheet(bytes,corners){
  const h=Math.max(1,Math.ceil(corners/WIDE)),data=new Uint8Array(WIDE*h*4);
  for(let i=0;i<data.length;i+=4)data.set(REST,i);
  data.set(bytes.subarray(0,Math.min(bytes.length,data.length)));
  const t=new T.DataTexture(data,WIDE,h,T.RGBAFormat,T.UnsignedByteType);
  t.minFilter=t.magFilter=T.NearestFilter;t.generateMipmaps=false;t.colorSpace=T.NoColorSpace;t.needsUpdate=true;
  return t;
}
// The resting figure, corner by corner: ground for a pattern that must not swim while he moves.
export function restSheet(geometry){
  const p=geometry.attributes.position,data=new Float32Array(WIDE*Math.ceil(p.count/WIDE)*4);
  for(let i=0;i<p.count;i++)data.set([p.getX(i),p.getY(i),p.getZ(i),1],i*4);
  const t=new T.DataTexture(data,WIDE,data.length/WIDE/4,T.RGBAFormat,T.FloatType);
  t.minFilter=t.magFilter=T.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;
  return t;
}
export const cornerOf=sheet=>{const i=int(vertexIndex);return textureLoad(sheet,ivec2(i.mod(WIDE),i.div(WIDE)));};

// The pose between two keys as render-poses.js draws it, in the figure's own space. The shadow pass knows only the first key.
function betweenKeys(){
  const k=attribute('_pose','vec4'),p=mix(positionGeometry,attribute('_nextPosition','vec3'),k.x).toVar();
  const turn=smoothstep(.16,.37,p.y).mul(k.y),c=cos(turn),s=sin(turn);
  const code=k.z.negate().sub(1).max(0),high=code.div(2048).floor();
  const grade=vec2(high,code.sub(high.mul(2048))).sub(1024).div(1024).mul(code.greaterThan(0).select(1,0));
  const dh=p.xz.dot(grade).clamp(-.13,.13);
  const flex=dh.max(0).mul(dh.negate().add(.56)).sqrt().mul(.36).mul(smoothstep(.047,.16,p.y)).mul(smoothstep(.16,.29,p.y).oneMinus());
  const knee=k.z.max(0).mul(smoothstep(.03,.19,p.y)),duck=knee.mul(smoothstep(.14,.3,p.y)).mul(.145);
  return vec3(p.x.mul(c).sub(p.z.mul(s)).add(knee.mul(.095)).sub(duck).add(k.w.mul(smoothstep(.19,.45,p.y))).add(flex),
    p.y.sub(duck).add(dh.mul(smoothstep(.032,.306,p.y).oneMinus())),p.z.mul(c).add(p.x.mul(s)));
}

// Runs after the figure has been put in its place, in the space of the ground, in the picture and in the shadow alike.
export function living(kind,sheet){
  const neck=uniform(new T.Vector2(...(NECKS[kind]||[0,0]))),beast=uniform(BEASTS.has(kind)?1:0);
  return Fn((_,builder)=>{
    const M=referenceAttribute('instanceMatrix','mat4').toVar();
    const shade=builder.material.isShadowPassMaterial&&builder.geometry.hasAttribute('_pose');
    const p=(shade?M.mul(betweenKeys()).xyz:positionLocal).toVar();
    const w=cornerOf(sheet).toVar(),o=M.element(3).xyz,size=M.element(1).xyz.length().toVar();
    const ahead=M.element(0).xyz.div(size).toVar(),up=M.element(1).xyz.div(size).toVar(),side=M.element(2).xyz.div(size).toVar();
    // His own time: it drifts smoothly with the place he stands on, and two men side by side are far apart in it.
    const own=sin(o.x.mul(1.7).add(o.z.mul(.9))).add(sin(o.z.mul(2.3).sub(o.x.mul(.6)))).mul(5).toVar(),t=flameTime;
    const alive=smoothstep(.55,.9,up.y).mul(stir).toVar();                       // the fallen lie still
    const coat=float(128/255).sub(w.r).max(0).mul(255/127*FULL).toVar(),loose=w.r.sub(128/255).max(0).mul(255/127*FULL).toVar();
    const wind=vec3(windWay.x,0,windWay.y),height=positionGeometry.y;
    // A coat fills on the lee side and lies against the legs to windward. It only ever moves outwards from the man.
    const from=p.sub(o),flat=from.sub(up.mul(from.dot(up))),out=flat.div(flat.length().max(.001)).toVar();
    const lee=out.dot(wind).mul(.5).add(.5),run=t.mul(2.7).add(own).sub(height.mul(17)).add(out.dot(side).mul(2.4)).add(out.dot(ahead).mul(1.7));
    const swell=sin(run).mul(.42).add(sin(run.mul(.43).add(1.7)).mul(.3)).add(.72).mul(lee.mul(.75).add(.35)).mul(windForce);
    const move=out.mul(swell).add(wind.mul(sin(t.mul(.9).add(own)).mul(.2).add(.12))).mul(coat).toVar();
    // Capes and tassels stream with the wind; tails swish and ears flap when the beast will. The end follows the root.
    const will=w.a.toVar(),lag=loose.mul(38),beat=t.mul(mix(float(2.9),float(1.25),step(.25,will))).add(own).sub(lag);
    const flick=sin(beat).mul(.62).add(sin(beat.mul(2.17).add(.6)).mul(.26));
    const across=mix(side,ahead,step(.75,will));
    move.addAssign(across.mul(flick).add(wind.mul(sin(beat.mul(.61)).mul(.3).add(.42)).mul(step(will,.25)).mul(windForce)).mul(loose));
    // Breath: the chest of a man, the flanks of a beast, and the shoulders with all they carry.
    const breath=sin(t.mul(mix(float(1.75),float(1.2),beast)).add(own.mul(1.3))).mul(.5).add(.5);
    const swells=mix(ahead,side.mul(from.dot(side).sign()),beast).mul(w.g).mul(mix(float(.0085),float(.0075),beast));
    move.addAssign(swells.add(up.mul(smoothstep(.36,.47,height).mul(beast.oneMinus()).mul(.0042))).mul(breath));
    // The head of a beast looks about and nods, and tosses now and then.
    const toss=sin(t.mul(.47).add(own.mul(2.1))).max(0).pow(14).mul(sin(t.mul(7))).mul(.09);
    const nod=sin(t.mul(.83).add(own)).mul(.045).add(toss),look=sin(t.mul(.37).add(own.mul(.7))).mul(.11).add(sin(t.mul(.91).add(own)).mul(.03));
    const arm=from.sub(ahead.mul(neck.x.mul(size))).sub(up.mul(neck.y.mul(size)));
    const turn=up.mul(look).add(side.mul(nod)).cross(arm).mul(w.b);
    // The folds that run down the cloth catch the light.
    if(!shade&&!builder.material.isShadowPassMaterial&&builder.geometry.hasAttribute('normal'))
      normalLocal.assign(normalLocal.add(up.mul(cos(run).mul(coat).mul(7).mul(normalLocal.dot(out)).add(cos(beat).mul(loose).mul(8).mul(normalLocal.dot(across))).mul(alive))).normalize());
    return p.add(move.mul(size).add(turn).mul(alive));
  })();
}
