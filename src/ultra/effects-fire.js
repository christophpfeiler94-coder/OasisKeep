// Fire of Ultra Fidelity: the same burning gas as render-fire.js, torn into tongues by a noise that rises through it, thinner, so
// that the bright heart shows inside a red rim, and smoke that catches the light of what burns below it and of the sun.
import { Fn, attribute, positionGeometry, varying, vec2, vec3, vec4, mix, smoothstep, sin, cos, exp, dot, float,
  cameraViewMatrix, cameraProjectionMatrix, If, Discard } from 'three/tsl';
import * as T from 'three';
import { daylight, windForce, windWay } from '../light-field.js';
import { lightDirection } from '../render-water.js';

export const SPARKS=34;
export const ultraFlames=noise=>({sparks:SPARKS,
  gas({mat,place,clock,span,step}){
    const {coord,data,sample}=place();
    mat.colorNode=Fn(()=>{
      const rise=coord.y,gust=rise.mul(rise).mul(windForce).mul(.2);
      const p=coord.sub(vec3(gust.mul(windWay.x),0,gust.mul(windWay.y))).toVar();
      const d=p.sub(.5).abs();
      If(d.x.max(d.y).max(d.z).greaterThan(.5),()=>{Discard();});
      // One reading of slow broad air and one of quick small tongues, both drawn out along the way they rise.
      const time=clock.add(data.z),round=p.x.add(p.z.mul(.73));
      const air=noise(vec2(round.mul(.031),rise.mul(.022).sub(time.mul(.021)))).level(0);
      const curl=noise(vec2(round.mul(.083).add(p.z.mul(.037)),rise.mul(.043).sub(time.mul(.062)))).level(0);
      const loose=smoothstep(.03,.5,rise);
      p.x.addAssign(air.r.sub(.5).mul(.17).add(curl.g.sub(.5).mul(.075)).mul(loose));
      p.z.addAssign(air.g.sub(.5).mul(.17).add(curl.b.sub(.5).mul(.075)).mul(loose));
      p.y.addAssign(curl.r.sub(.5).mul(.09).mul(loose));
      p.assign(p.clamp(0,1));
      const gas=sample(p).toVar();
      const torn=curl.r.mul(.6).add(air.b.mul(.4));
      const heat=gas.x.mul(data.x).mul(1.06).sub(smoothstep(.28,.74,torn).mul(rise.mul(.75).add(.12))).max(0).toVar();
      const hot=smoothstep(.15,.7,heat);
      const soot=gas.y.mul(data.y).mul(hot.oneMinus()).mul(data.x).mul(torn.mul(1.1).add(.42));
      const fire=smoothstep(.13,.6,heat).mul(4.1);
      const extinction=fire.add(soot.mul(1.75)).toVar();
      If(extinction.lessThan(.01),()=>{Discard();});
      // Red where it cools, orange through most of the flame, yellow only at the heart near the fuel.
      const rim=vec3(1.15,.055,.004),body=vec3(3.1,.56,.024),heart=vec3(5.1,2.15,.33),white=vec3(5.9,3.7,1.15);
      const low=smoothstep(.62,.08,rise);
      const glow=mix(mix(mix(rim,body,smoothstep(.16,.46,heat)),heart,smoothstep(.52,.95,heat).mul(low.mul(.7).add(.3))),white,smoothstep(.8,1.05,heat).mul(low));
      // Smoke: sun or moon on the side turned to it, the fire on its underside.
      const side=dot(p.sub(vec3(.5,rise,.5)),lightDirection).mul(1.5).add(.62).clamp(.25,1.2);
      const under=exp(rise.mul(-3.1)).mul(data.x).mul(torn.mul(.9).add(.45)).mul(daylight.mul(-.8).add(1));
      const smoke=mix(vec3(.024,.024,.029),vec3(.25,.215,.175),daylight).mul(gas.y.mul(-.6).add(1)).mul(side)
        .add(vec3(1.5,.36,.045).mul(under)).add(rim.mul(heat.mul(.5)));
      const colour=mix(smoke,glow,fire.div(extinction));
      const alpha=exp(extinction.mul(step).mul(span.z).negate()).oneMinus();
      return vec4(colour,alpha);
    })();
  },
  // Embers: more of them, each with its own height and life, swinging as they climb, bright at the start and dull red at the end.
  coals({mat,clock}){
    const origin=attribute('plumeOrigin','vec4'),config=attribute('plumeSource','vec4'),pg=positionGeometry;
    const seed=pg.z.mul(.618034).add(config.z).fract(),other=pg.z.mul(.7548777).add(config.z.mul(1.7)).fract();
    const age=clock.mul(seed.mul(.42).add(.36)).add(pg.z.mul(.37)).add(config.z).fract(),t=clock.mul(other.mul(2).add(2)).add(seed.mul(40));
    const y=age.mul(other.mul(1.5).add(.75)).add(.2),blow=windForce.mul(.42).mul(age.mul(age).add(age.mul(.35)));
    const turn=seed.mul(78.1),wide=age.mul(.17).add(.1);
    const x=sin(turn).mul(wide).add(sin(t).mul(.055).mul(age)).add(blow.mul(windWay.x));
    const z=cos(turn).mul(wide).add(cos(t.mul(1.31)).mul(.055).mul(age)).add(blow.mul(windWay.y));
    const v=cameraViewMatrix.mul(vec4(origin.xyz.add(vec3(x,y,z).mul(origin.w)),1));
    // Never thinner than a pixel or so, or they would twinkle out from the height the game is played at.
    const size=vec2(.0085,.021).mul(origin.w.mul(.5).add(.5)).mul(other.mul(.8).add(.6)).max(v.z.negate().mul(vec2(.00085,.0012)));
    const way=cameraViewMatrix.mul(vec4(windWay.x.mul(.45),1,windWay.y.mul(.45),0)).xy.normalize();
    const offset=way.mul(pg.y.mul(size.y)).add(vec2(way.y,way.x.negate()).mul(pg.x.mul(size.x)));
    mat.vertexNode=cameraProjectionMatrix.mul(v.add(vec4(offset,0,0)));
    const live=smoothstep(0,.08,age).mul(smoothstep(.45,1,age).oneMinus()).mul(sin(t.mul(5)).mul(.25).add(.75));
    const power=varying(live.mul(config.x).mul(other.mul(.6).add(.4))),cool=varying(age),p=varying(pg.xy);
    mat.colorNode=vec4(mix(vec3(5.2,1.75,.28),vec3(2.6,.32,.03),smoothstep(.1,.75,cool)),power.mul(smoothstep(.12,.5,p.length()).oneMinus()));
    mat.blending=T.AdditiveBlending;
  }});
