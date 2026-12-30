// The light in a room one can walk into (interiors.js). The lamps of the scene know nothing of walls and doors, so a room brings its
// own light: the bright world outside shines in through the door and the lattice windows as if they were large lamps, the sun lays
// its patches on floor and walls and hangs in the dust of the air, fires and oil lamps flicker, and whatever light is about is thrown on
// by the walls and dies in the corners. All of it is worked out per pixel from the few boxes the room is made of; no maps are drawn.
// Everything here is in the building's own frame, in tiles.
import * as T from 'three';
import { Break, dFdx, dFdy, cross, Fn, If, Loop, attribute, bool, cameraPosition, cameraViewMatrix, clamp, dot, exp, float, floor, fract, int, length, materialColor, max, min, mix, mx_noise_float, normalize, normalView,
  positionGeometry, positionLocal, positionWorld, pow, reflect, sin, smoothstep, uniform, uniformArray, varying, vec2, vec3, vec4, mat3 } from 'three/tsl';
import { flameTime } from './light-field.js';
import { scanHeight, scanNames, scanned } from './scan-library.js';
import { fixedTable } from './fixed-table.js';

export const OPENINGS=10,BOXES=24,LAMPS=6,DOORS=6;
// All lists share one buffer: a surface may only bind a dozen.
const table=uniformArray(Array.from({length:OPENINGS*3+BOXES*2+LAMPS*2},()=>new T.Vector4()),'vec4');
const list=(from,step,n)=>({element:i=>table.element(int(i).mul(step).add(from)),array:Array.from({length:n},(_,i)=>table.array[from+i*step])});
const FIRST=OPENINGS*3,LIT=FIRST+BOXES*2;
/** The one room that is open just now. */
export const room={
  into:uniform(new T.Matrix4()),turn:uniform(new T.Matrix3()),eye:uniform(new T.Vector3()),
  low:uniform(new T.Vector3()),high:uniform(new T.Vector3()),
  inside:uniform(0),doors:uniform(0,'int'),openings:uniform(0,'int'),boxes:uniform(0,'int'),lamps:uniform(0,'int'),
  at:list(0,3,OPENINGS),       // middle of an opening, and half its width
  way:list(1,3,OPENINGS),      // the way out of it, and half its height
  kind:list(2,3,OPENINGS),     // shape (0 square, 1 arched, 2 lattice, 3 round), how far open, how much sun gets there, depth of a doorway
  lo:list(FIRST,2,BOXES),hi:list(FIRST+1,2,BOXES),
  lamp:list(LIT,2,LAMPS),glow:list(LIT+1,2,LAMPS), // place and size, colour and flicker
  sun:uniform(new T.Vector3(0,1,0)),beam:uniform(new T.Color(0,0,0)),outside:uniform(new T.Color(0,0,0)),fill:uniform(new T.Color(0,0,0)),
  gain:uniform(1),haze:uniform(1),boards:uniform(.05), // boards: how deep in its hole the door hangs
};
const R=room,PI=Math.PI;
/** Where a pixel is in the building. */
export const placed=R.into.mul(vec4(positionWorld,1)).xyz;

// How much of an opening is free at (u,v) from its middle; soft is the width of a blurred edge.
const gap=Fn(([shape,u,v,hu,hv,soft])=>{
  const s=max(soft,.0015),au=u.abs(),square=smoothstep(hu.add(s),hu.sub(s),au).mul(smoothstep(hv.add(s),hv.sub(s),v.abs()));
  const spring=hv.sub(hu),crown=smoothstep(hu.add(s),hu.sub(s),length(vec2(u,max(v.sub(spring),0))));
  const c=.052,p=fract(u.add(v).div(c)),q=fract(u.sub(v).div(c)),e=clamp(s.div(c),.03,.5),bar=.2;
  const line=x=>smoothstep(float(bar).sub(e),float(bar).add(e),x).mul(smoothstep(float(1-bar).add(e),float(1-bar).sub(e),x));
  const lattice=mix(line(p).mul(line(q)),float(.36),smoothstep(.25,.6,s.div(c)));
  const disc=smoothstep(hu.add(s),hu.sub(s),length(vec2(u,v)));
  return shape.lessThan(.5).select(square,shape.lessThan(1.5).select(square.mul(crown),shape.lessThan(2.5).select(square.mul(lattice),disc)));
});
const flat=(d,n)=>n.y.abs().greaterThan(.5).select(d.x,d.x.mul(n.z).sub(d.z.mul(n.x)));  // sideways and up in the plane of an opening
const rise=(d,n)=>n.y.abs().greaterThan(.5).select(d.z,d.y);

/** Does the eye look at this place from within, or through an open door? */
export const seen=Fn(([p])=>{
  const ok=R.inside.greaterThan(.5).toVar();
  Loop(R.doors,({i})=>{
    const a=R.at.element(i),w=R.way.element(i),k=R.kind.element(i),run=p.sub(R.eye),toward=dot(run,w.xyz);
    If(toward.lessThan(-1e-4).and(k.y.greaterThan(.001)),()=>{
      const t=dot(a.xyz.sub(R.eye),w.xyz).div(toward),q=R.eye.add(run.mul(t)).sub(a.xyz);
      ok.assign(ok.or(t.greaterThan(0).and(t.lessThan(1.0001)).and(gap(k.x,flat(q,w.xyz),rise(q,w.xyz),a.w,w.w,.0015).greaterThan(.5))));
    });
  });
  return ok;
});
export const inBox=p=>p.x.greaterThan(R.low.x).and(p.x.lessThan(R.high.x)).and(p.y.greaterThan(R.low.y.sub(.006))).and(p.y.lessThan(R.high.y)).and(p.z.greaterThan(R.low.z)).and(p.z.lessThan(R.high.z));
/** Is this place in the hole a door leaves in the wall? p: in the building's own frame, as modelled. */
export const inDoorway=Fn(([p])=>{
  const hit=bool(false).toVar();
  Loop(R.doors,({i})=>{
    const a=R.at.element(i),w=R.way.element(i),k=R.kind.element(i),d=p.sub(a.xyz),out=dot(d,w.xyz);
    hit.assign(hit.or(k.w.greaterThan(.001).and(out.lessThan(.03)).and(out.greaterThan(k.w.negate())).and(gap(k.x,flat(d,w.xyz),rise(d,w.xyz),a.w.add(.004),w.w.add(.004),.0015).greaterThan(.5))));
  });
  return hit;
});

// ---------- what stands in the light's way ----------
const cut=(p,d,i)=>{ // where a ray enters and leaves a box
  const a=R.lo.element(i).xyz.sub(p).div(d),b=R.hi.element(i).xyz.sub(p).div(d),n=min(a,b),f=max(a,b);
  return [max(n.x,max(n.y,n.z)),min(f.x,min(f.y,f.z))];
};
const safe=d=>d.add(vec3(1.3e-5,2.1e-5,1.7e-5));
const free=Fn(([p,dir,far])=>{ // 1 when nothing stands between; edges soften with the way the light has come
  const open=float(1).toVar(),d=safe(dir);
  Loop(R.boxes,({i})=>{
    const [n,f]=cut(p,d,i),through=min(f,far).sub(max(n,0));
    open.mulAssign(n.greaterThan(.004).and(n.lessThan(far)).select(smoothstep(0,.012,through).oneMinus(),1));
  });
  return open;
});
// Corners are dimmer: how near the next wall or piece of furniture is, a little and a little more in front of the surface. What this place itself belongs to does not count.
const nooks=Fn(([own,n])=>{
  const H=[.034,.13],p=H.map(h=>own.add(n.mul(h))),d=p.map(q=>{const w=min(q.sub(R.low),R.high.sub(q));return min(w.x,min(w.y,w.z)).toVar();});
  Loop(R.boxes,({i})=>{
    const a=R.lo.element(i).xyz,b=R.hi.element(i).xyz,m=a.add(b).mul(.5).toVar(),h=b.sub(a).mul(.5).toVar(),o=own.sub(m).abs().sub(h).toVar(),far=max(o.x,max(o.y,o.z)).toVar();
    If(far.greaterThanEqual(-.004).and(far.lessThan(.27)),()=>{p.forEach((q,k)=>{const e=q.sub(m).abs().sub(h);d[k].assign(min(d[k],length(max(e,0)).add(min(max(e.x,max(e.y,e.z)),0))));});});
  });
  return max(float(1).sub(float(H[0]).sub(d[0]).div(H[0]).clamp(0,1).mul(.38)).sub(float(H[1]).sub(d[1]).div(H[1]).clamp(0,1).mul(.42)),.22);
});
const sunAt=Fn(([p,soft])=>{ // what of the sun comes to a place, through all openings
  const got=float(0).toVar();
  Loop(R.openings,({i})=>{
    const a=R.at.element(i),w=R.way.element(i),k=R.kind.element(i),toward=dot(R.sun,w.xyz);
    If(k.z.greaterThan(.01).and(toward.greaterThan(.03)),()=>{
      const t=dot(a.xyz.sub(p),w.xyz).div(toward),q=p.add(R.sun.mul(t)).sub(a.xyz);
      If(t.greaterThan(0),()=>{got.addAssign(gap(k.x,flat(q,w.xyz),rise(q,w.xyz),a.w,w.w,t.mul(.006).add(soft)).mul(k.y).mul(k.z));});
    });
  });
  return min(got,1);
});
const waver=(k,i)=>{const t=flameTime.mul(7.3).add(float(i).mul(13.7));return sin(t).mul(.5).add(sin(t.mul(2.31).add(1.7)).mul(.3)).add(sin(t.mul(4.9)).mul(.2)).mul(k).add(1);};

// ---------- a surface in this light ----------
const lightOn=Fn(([p,n,albedo,rough,metal,occluded])=>{
  const e=vec3(0).toVar(),view=normalize(R.eye.sub(p)),back=reflect(view.negate(),n),shine=vec3(0).toVar(),hard=rough.mul(rough);
  Loop(R.openings,({i})=>{
    const a=R.at.element(i),w=R.way.element(i),k=R.kind.element(i),d=a.xyz.sub(p),r2=dot(d,d),dir=d.div(r2.sqrt().max(1e-4)),area=a.w.mul(w.w).mul(4).mul(k.x.greaterThan(1.5).and(k.x.lessThan(2.5)).select(.5,1));
    const from=dot(dir,w.xyz).max(0).mul(.9).add(.1),on=dot(n,dir).mul(.8).add(.2).max(0);
    e.addAssign(R.outside.mul(k.y).mul(area).mul(from).mul(on).div(r2.mul(PI).add(area)));
    // the bright opening once more, as a mirror image on what is smooth
    const toward=dot(back,w.xyz);
    If(toward.greaterThan(.02).and(rough.lessThan(.62)),()=>{
      const t=dot(d,w.xyz).div(toward),q=p.add(back.mul(t)).sub(a.xyz),blur=t.mul(hard).mul(1.5).add(.004);
      shine.addAssign(R.outside.div(PI).mul(k.y).mul(t.greaterThan(0).select(gap(k.x,flat(q,w.xyz),rise(q,w.xyz),a.w,w.w,blur),0)).mul(a.w.mul(w.w).div(a.w.add(blur).mul(w.w.add(blur)))));
    });
  });
  Loop(R.lamps,({i})=>{
    const a=R.lamp.element(i),c=R.glow.element(i),d=a.xyz.sub(p),r=length(d),dir=d.div(r.max(1e-4)),lit=dot(n,dir).mul(.86).add(.14).max(0);
    const power=c.xyz.mul(waver(c.w,i)).div(r.mul(r).add(a.w.mul(a.w))),clear=float(1).toVar(),dark=float(.88).sub(a.w.mul(1.2)).max(.4);
    const counts=smoothstep(.12,.3,power.x.mul(lit).div(R.fill.x.add(R.outside.x.mul(.02)).max(1e-4))).mul(dark).toVar(); // only a lamp that does something here throws a shadow
    If(counts.greaterThan(.01),()=>{clear.assign(free(p.add(n.mul(.006)),dir,r.sub(a.w.mul(1.6)).max(.01)).mul(counts).add(counts.oneMinus()));});
    e.addAssign(power.mul(lit).mul(clear));
    shine.addAssign(power.mul(pow(dot(back,dir).max(0),float(2).div(hard.mul(hard).max(.002)).min(400))).mul(clear).mul(float(.35).div(hard.max(.05))));
  });
  const dim=nooks(p,n).mul(occluded);
  e.assign(e.mul(dim.mul(.7).add(.3)).add(R.fill.mul(n.y.mul(-.12).add(1)).mul(dim)));
  const facing=dot(n,R.sun);
  If(facing.greaterThan(0).and(R.beam.r.greaterThan(.001)),()=>{
    const s=sunAt(p,.002).toVar();
    If(s.greaterThan(.004),()=>{s.mulAssign(free(p.add(n.mul(.005)),R.sun,4));e.addAssign(R.beam.mul(facing).mul(s));shine.addAssign(R.beam.mul(s).mul(pow(dot(back,R.sun).max(0),float(2).div(hard.mul(hard).max(.002)).min(300))).mul(float(.12).div(hard.max(.05))));});
  });
  const f0=mix(vec3(.04),albedo,metal),skim=pow(dot(n,view).max(0).oneMinus(),5).mul(rough.oneMinus()),mirror=f0.add(f0.oneMinus().mul(skim).mul(.7));
  return e.mul(albedo).mul(metal.oneMinus()).div(PI).add(shine.add(R.fill.mul(dim).mul(.55).div(PI)).mul(mirror).mul(dim)).mul(R.gain);
});
/** Sunlight that hangs in the dust between the eye and a place: how far the look runs through the slanting beam behind each opening. */
const shafts=Fn(([p])=>{
  const sum=float(0).toVar();
  If(R.beam.r.greaterThan(.001),()=>{
    const run=p.sub(R.eye),far=length(run),dir=safe(run.div(far.max(1e-4))),a=R.low.sub(R.eye).div(dir),b=R.high.sub(R.eye).div(dir),lo=min(a,b),t0=max(max(lo.x,max(lo.y,lo.z)),0);
    Loop(R.openings,({i})=>{
      const o=R.at.element(i),w=R.way.element(i),k=R.kind.element(i),toward=dot(R.sun,w.xyz);
      If(k.z.greaterThan(.01).and(toward.greaterThan(.03)),()=>{
        const spot=q=>{const h=q.add(R.sun.mul(dot(o.xyz.sub(q),w.xyz).div(toward))).sub(o.xyz);return vec2(flat(h,w.xyz),rise(h,w.xyz));};
        const q0=spot(R.eye),q1=spot(R.eye.add(dir)).sub(q0).add(vec2(1.3e-5,1.7e-5)),half=vec2(o.w,w.w).mul(k.x.greaterThan(2.5).select(.89,1)),c=half.negate().sub(q0).div(q1),d=half.sub(q0).div(q1),n=min(c,d),f=max(c,d);
        const on=max(max(n.x,n.y),t0),off=min(min(f.x,f.y),far),deep=off.sub(on).max(0),mid=R.eye.add(dir.mul(on.add(off).mul(.5)));
        If(deep.greaterThan(0),()=>{const dust=mx_noise_float(mid.mul(7).add(vec3(0,flameTime.mul(.05),flameTime.mul(.03)))).mul(.4).add(.8);
        sum.addAssign(deep.div(deep.mul(.6).add(1)).mul(k.y).mul(k.z).mul(k.x.greaterThan(1.5).and(k.x.lessThan(2.5)).select(.5,1)).mul(dust));});
      });
    });
    sum.mulAssign(pow(dot(normalize(run),R.sun).mul(.5).add(.5),3).mul(1.6).add(.35));
  });
  return R.beam.mul(sum).mul(R.haze).mul(.05).mul(R.gain);
});

const turned=n=>R.turn.mul(cameraViewMatrix.transpose().mul(vec4(n,0)).xyz).normalize(); // from the eye's space into the building's
function finish(m,rgb,p){m.colorNode=vec4(rgb.add(shafts(p)),1);m.fog=false;return m;}

// ---------- the room itself: scans, tiles, carpets, panes and flames in one surface ----------
// What a piece is made of comes with its corners: make = scan, pattern, polish, way of the grain; dye = its colour; own = its place
// and grain = its outward side before it was put where it stands.
export const PATTERN={plain:0,carpet:1,tiles:2,pane:3,flame:4,water:5,ember:6,cloth:7,marble:8};
// How deep the joints and hollows of a scan lie, in tiles (one is 2.8 m). What is not named is too fine to look into.
const DEEP={masonry:.018,ashlar:.010,sandrock:.014,sandstone:.012,limestone:.010,mudbrick:.012,brick:.009,paving:.009,planks:.006,roof_planks:.006,adobe_worn:.007,limewash:.005},depths=fixedTable(scanNames.map(n=>DEEP[n]||0),'float');
export function roomMaterial(){
  const m=new T.MeshBasicNodeMaterial(),make=varying(attribute('_make','vec4')),dye=varying(attribute('_dye','vec3')),own=varying(attribute('_own','vec3')),grain=varying(attribute('_grain','vec3'));
  const id=make.x.add(.5),pattern=floor(make.y.add(.5)),polish=make.z,lie=make.w,p=placed;
  const is=k=>pattern.equal(k),lying={side:lie.greaterThan(.5).select(1,0),top:lie.greaterThan(1.5).select(1,0)},deep=depths.element(int(id)).mul(is(0).select(1,0)).toVar();
  // The look goes into the relief until it meets the stone: joints lie back behind their edges and move as he moves.
  const sunk=Fn(()=>{
    const ox=dFdx(own).toVar(),oy=dFdy(own).toVar(),px=dFdx(p).toVar(),py=dFdy(p).toVar(),to=own.toVar(),v=R.eye.sub(p),far=length(v),n=normalize(cross(px,py)).toVar();
    If(deep.greaterThan(.001).and(far.lessThan(2.4)),()=>{
      const look=v.div(far),up=dot(look,n).abs().max(.22),t=look.sub(n.mul(dot(look,n))).div(up),e=dot(px,px),f=dot(px,py),g=dot(py,py),a=dot(t,px),b=dot(t,py),det=e.mul(g).sub(f.mul(f)).max(1e-14);
      const slide=ox.mul(a.mul(g).sub(b.mul(f)).div(det)).add(oy.mul(b.mul(e).sub(a.mul(f)).div(det))).mul(deep).mul(smoothstep(1.4,2.4,far).oneMinus()).negate().toVar(),steps=7;
      const was=float(0).toVar(),over=float(1).toVar(),met=float(0).toVar();
      Loop(steps,({i})=>{
        const d=float(i).add(1).div(steps),gapTo=scanHeight(id,own.add(slide.mul(d)),grain,lying,ox,oy).oneMinus().sub(d).toVar(); // above 0: still in the air
        If(gapTo.lessThanEqual(0),()=>{met.assign(was.add(d.sub(was).mul(over.div(over.sub(gapTo).max(1e-4)))));Break();});
        was.assign(d);over.assign(gapTo);met.assign(d);
      });
      to.assign(own.add(slide.mul(met)));
    });
    return to;
  })().toVar();
  const s=scanned(id,{p:sunk,N:grain,lying});
  // a woven carpet: borders, a field of small flowers and a medallion; own.xy runs over it in tiles, own.z is half its width, dye its ground
  const carpet=Fn(()=>{
    const hw=grain.x,hl=grain.y,u=own.x.abs(),v=own.z.abs(),e=min(hw.sub(u),hl.sub(v)),k=hw.div(.2),band=e.div(k),q=vec2(u,v).div(k);
    const cream=vec3(.62,.50,.33),dark=vec3(.035,.045,.085),rust=vec3(.42,.12,.045);
    const c=dye.toVar(),cell=q.div(.042),g=fract(cell).sub(.5),flower=length(g).sub(sin(g.y.atan(g.x).mul(4)).mul(.07));
    c.assign(mix(c,cream,smoothstep(.24,.2,flower).mul(.75)));c.assign(mix(c,rust,smoothstep(.12,.08,flower)));
    const star=q.x.mul(.9).add(q.y.mul(.62)).add(max(q.x,q.y.mul(.7)).mul(.5));
    c.assign(mix(c,dark,smoothstep(.145,.14,star)));c.assign(mix(c,cream,smoothstep(.13,.126,star)));c.assign(mix(c,dye.mul(.75),smoothstep(.118,.114,star)));c.assign(mix(c,rust,smoothstep(.055,.05,star)));c.assign(mix(c,cream,smoothstep(.022,.018,star)));
    const run=u.greaterThan(v.sub(hl.sub(hw))).select(v,u).div(k),tooth=fract(run.div(.03)).sub(.5).abs();
    c.assign(mix(c,dark,smoothstep(.056,.054,band)));
    c.assign(mix(c,mix(rust,cream,smoothstep(.24,.2,band.sub(.033).abs().div(.03).add(tooth.mul(.6)).sub(.12))),smoothstep(.052,.05,band)));
    c.assign(mix(c,dark,smoothstep(.014,.012,band)));c.assign(mix(c,cream,smoothstep(.0045,.003,band)));
    return c.mul(s.height.mul(.5).add(.68));
  });
  // glazed tiles laid as eight-pointed stars and crosses
  const tiles=Fn(()=>{
    const a=grain.abs(),q=a.y.greaterThan(.6).select(own.xz,a.x.greaterThan(a.z).select(own.zy,own.xy)).div(.105),c=fract(q).sub(.5).abs(),i=floor(q);
    const star=min(max(c.x,c.y),c.x.add(c.y).mul(.7071)).toVar(),tone=fract(sin(dot(i,vec2(41.3,17.7))).mul(917.13)).mul(.35).add(.8);
    const blue=vec3(.018,.075,.21),teal=vec3(.02,.21,.22),white=vec3(.60,.57,.48),ochre=vec3(.46,.24,.055);
    const o=mix(teal,white,smoothstep(.345,.355,star)).toVar();o.assign(mix(blue,o,smoothstep(.235,.245,star)));o.assign(mix(ochre,o,smoothstep(.09,.1,star)));
    const joint=min(min(star.sub(.35).abs(),star.sub(.24).abs()),star.sub(.095).abs());
    return o.mul(tone).mul(dye).mul(smoothstep(.0,.014,joint).mul(.55).add(.45));
  });
  const outward=normalView,N=turned(mix(s.normal(deep.greaterThan(.001).select(1.55,1.1),outward),outward,is(1).or(is(2)).or(is(5)).or(is(8)).select(1,polish.max(.35).clamp(0,1).mul(.7))));
  const raw=attribute('_make','vec4').y,tip=attribute('_own','vec3').y,seed=attribute('_grain','vec3'),beat=flameTime.add(seed.y);
  m.positionNode=positionLocal.add(vec3(sin(beat.mul(7.1)).add(sin(beat.mul(12.7))),0,sin(beat.mul(8.3).add(2)).add(sin(beat.mul(15.1)))).mul(seed.x).mul(tip.mul(tip)).mul(raw.greaterThan(3.5).and(raw.lessThan(4.5)).select(.055,0)));
  const body=Fn(()=>{
    seen(p).not().discard();
    const out=vec3(0).toVar();
    If(is(3),()=>{ // the bright day behind a lattice
      out.assign(R.outside.div(PI*1.9).mul(vec3(1.02,1.05,1.12)).mul(own.y.mul(2.2).add(.95).clamp(.5,1.7)).mul(R.gain.min(1.7)));
    }).ElseIf(is(4),()=>{ // a flame: own.y runs up it
      const up=own.y,core=normalView.z.abs(),lick=mx_noise_float(vec3(own.x.mul(5),up.mul(3.4).sub(flameTime.mul(2.9)),own.z.mul(5).add(grain.y.mul(3)))),big=smoothstep(.035,.07,grain.x);
      core.lessThan(mix(float(0),up.mul(.62).add(lick.mul(.75)).add(.08),big)).discard();
      const hot=smoothstep(.2,1,core.sub(up.mul(.5)).add(lick.mul(.35)));
      out.assign(mix(vec3(1.35,.20,.018),vec3(4.4,2.4,.75),hot).mul(waver(float(.16),grain.y)).mul(smoothstep(0,.2,up).mul(.6).add(.4)).mul(dye));
    }).ElseIf(is(6),()=>{ // embers
      const glow=smoothstep(.35,.75,mx_noise_float(own.mul(38).add(vec3(0,flameTime.mul(.25),0))).mul(.5).add(.5)).mul(waver(float(.18),3));
      out.assign(vec3(.012,.009,.008).add(vec3(2.6,.48,.05).mul(glow)));
    }).Else(()=>{
      const rgb=s.rgb.mul(dye).toVar(),rough=s.rough.toVar(),dim=smoothstep(.1,.6,s.height).mul(.35).add(.65).toVar();
      If(deep.greaterThan(.004),()=>{ // years of hands, smoke and feet: broad clouds of tone, dust in the joints, a dark foot, worn edges a little smoother
        const broad=mx_noise_float(p.mul(1.7).add(dye)),fine=mx_noise_float(p.mul(7.3)),foot=smoothstep(.02,.30,p.y.sub(R.low.y).add(broad.mul(.10)).add(fine.mul(.05))),up=smoothstep(.6,.9,grain.y.abs());
        dim.assign(smoothstep(.05,.62,s.height).mul(.55).add(.45));
        rgb.mulAssign(broad.mul(.17).add(fine.mul(.09)).add(1));rgb.mulAssign(mix(vec3(.70,.64,.57),vec3(1),foot.max(up)));
        rgb.assign(mix(rgb,rgb.mul(vec3(.74,.66,.56)),smoothstep(.45,.1,s.height).mul(.6)));rough.assign(rough.sub(smoothstep(.55,.9,s.height).mul(fine.mul(.5).add(.5)).mul(.16)).clamp(.2,1));
      });
      If(is(1),()=>{rgb.assign(carpet());rough.assign(.95);dim.assign(1);}).ElseIf(is(2),()=>{rgb.assign(tiles());rough.assign(.2);dim.assign(1);})
        .ElseIf(is(7),()=>{rgb.assign(dye.mul(s.height.mul(.6).add(.62)));rough.assign(.92);})
        .ElseIf(is(8),()=>{ // marble: veins, and on a floor the joints of its slabs
          const q=own.mul(3.6),bend=vec3(mx_noise_float(q.mul(1.3)),mx_noise_float(q.mul(1.3).add(5.2)),mx_noise_float(q.mul(1.3).add(11.7))).toVar(),slab=own.xz.div(.36),e=fract(slab).sub(.5).abs(),lies=grain.y.greaterThan(.9),lot=fract(sin(dot(floor(slab),vec2(12.9,78.2))).mul(437.5)).mul(lies.select(1,0)).toVar();
          const w=q.add(bend.mul(.9)).add(lot.mul(37)),wide=mx_noise_float(w).abs(),thin=mx_noise_float(w.mul(2.7).add(bend.mul(1.4))).abs(),cloud=mx_noise_float(w.mul(.7).add(3)).toVar(),fade=smoothstep(-.35,.45,mx_noise_float(q.mul(.8).add(21)));
          const vein=smoothstep(.075,0,wide).mul(.62).add(smoothstep(.18,0,wide).mul(.22)).mul(fade).add(smoothstep(.05,0,thin).mul(.13)),joint=smoothstep(.488,.495,max(e.x,e.y)).mul(lies.select(.75,0));
          rgb.assign(dye.mul(mix(vec3(.63,.595,.54),vec3(.27,.235,.20),vein.clamp(0,1))).mul(cloud.mul(.13).add(1)).mul(lot.mul(.17).add(lies.select(.84,.97))).mul(joint.oneMinus()));rough.assign(mix(float(.27),float(.5),vein.mul(.6).add(joint).clamp(0,1)));dim.assign(joint.mul(.5).oneMinus());})
        .ElseIf(is(5),()=>{const w=mx_noise_float(vec3(own.xz.mul(16),flameTime.mul(.6))).mul(.5).add(.5);rgb.assign(mix(vec3(.012,.085,.09),vec3(.05,.24,.22),w));rough.assign(.12);dim.assign(1);});
      rough.assign(mix(rough,rough.mul(.32).add(.04),polish.clamp(0,1)));
      const n=N.toVar();If(is(5),()=>{const g=vec3(own.xz.mul(22),flameTime.mul(.9));n.assign(normalize(vec3(mx_noise_float(g).mul(.11),1,mx_noise_float(g.add(7.3)).mul(.11))));});
      out.assign(lightOn(p,n,rgb,rough.clamp(.06,1),pattern.lessThan(.5).select(s.metal,0),dim));
    });
    return out;
  });
  return finish(m,body(),p);
}
// ---------- things from the town that stand in the room ----------
const wraps=new WeakMap();
export function indoors(base){
  let m=wraps.get(base);if(m)return m;
  m=new T.MeshBasicNodeMaterial();m.color.copy(base.color);m.map=base.map;m.side=base.side;m.userData={...base.userData};
  const rgb=(base.colorNode?vec4(base.colorNode).rgb:materialColor.rgb),n=turned(base.normalNode||normalView),p=placed;
  const rough=float(base.roughnessNode||base.roughness),metal=float(base.metalnessNode||(base.metalnessMap?.8:base.metalness));
  finish(m,Fn(()=>{seen(p).not().discard();return lightOn(p,n,rgb,rough.clamp(.08,1),metal,float(1));})(),p);
  wraps.set(base,m);return m;
}
// ---------- the walls of the building, with the hole of the door ----------
const shells=new WeakMap();
/** The building's own surface, but for the doorway and for whatever of it stood where the room is. */
export function shellOf(base){
  let m=shells.get(base);if(m)return m;
  m=base.clone();const hole=inDoorway(placed).or(inBox(placed).and(seen(placed))).not();
  m.maskNode=base.maskNode?base.maskNode.and(hole):hole;m.maskShadowNode=base.maskShadowNode||base.maskNode||bool(true);
  Object.defineProperty(m.userData,'ultraOf',{value:base.userData.ultraOf||base});Object.defineProperty(m.userData,'shellOf',{value:base});
  shells.set(base,m);return m;
}
export const bareOf=m=>Array.isArray(m)?bares.get(m)||m:m?.userData?.shellOf||m;
const cuttable=m=>!!m?.isNodeMaterial&&!m.transparent,cuts=new WeakMap(),bares=new WeakMap();
/** The same for a model of several surfaces; null when none of it can be cut. each: what to do with every new surface. */
export function cutOf(m,each=q=>q){
  if(!Array.isArray(m))return cuttable(m)?each(shellOf(m)):null;if(!m.some(cuttable))return null;
  let out=cuts.get(m);if(!out||out.some((q,i)=>bareOf(q)!==m[i]))cuts.set(m,out=m.map(q=>cuttable(q)?each(shellOf(q)):q));bares.set(out,m);return out;
}
const leaves=new WeakMap();
/** Only what hangs in the doorway: the door itself, cut out of the same model. */
export function leafOf(base,side=0){
  let by=leaves.get(base);if(!by)leaves.set(base,by={});let m=by[side];if(m)return m;
  m=base.clone();const past=positionGeometry.x.sub(R.at.element(int(0)).x),hung=inDoorway(positionGeometry).and(dot(positionGeometry.sub(R.at.element(int(0)).xyz),R.way.element(int(0)).xyz).greaterThan(R.boards.negate())),held=side?hung.and(side>0?past.greaterThanEqual(0):past.lessThan(0)):hung;m.side=T.DoubleSide;
  m.maskNode=base.maskNode?base.maskNode.and(held):held;
  Object.defineProperty(m.userData,'ultraOf',{value:base.userData.ultraOf||base});by[side]=m;return m;
}
