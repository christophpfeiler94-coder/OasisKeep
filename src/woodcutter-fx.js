// Light and splinters for the strong blows of the woodcutter in the player's hands (woodtools.js): the track of a charged axe through the
// air, the flash where it meets the wood, splinters that fly, and the glint of a palm that hides heartwood. Drawn only while they last.
import * as T from 'three';
import { abs, atan, attribute, float, sin, smoothstep, uniform, uv, vec3 } from 'three/tsl';

const TRACK=14,SPLINTERS=36,GLINTS=3;
export const LIGHT={wedge:[1.5,.98,.36],fell:[.75,1.5,.45],star:[.62,1.15,1.9],rush:[1.7,.62,.2],find:[1.7,1.2,.4]};
const glow=()=>new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,side:T.DoubleSide});

export function woodLights(scene,camera,pale,ground){
  // ---------- the track of the edge ----------
  const track=new T.BufferGeometry(),P=new Float32Array(TRACK*6),A=new Float32Array(TRACK*2),I=[];
  for(let i=0;i<TRACK-1;i++){const a=i*2;I.push(a,a+1,a+2,a+1,a+3,a+2);}
  track.setAttribute('position',new T.BufferAttribute(P,3).setUsage(T.DynamicDrawUsage));track.setAttribute('fade',new T.BufferAttribute(A,1).setUsage(T.DynamicDrawUsage));track.setIndex(I);
  const tm=glow(),tint=uniform(new T.Vector3(1,1,1));tm.colorNode=tint;tm.opacityNode=attribute('fade','float').clamp(0,1);
  const ribbon=new T.Mesh(track,tm);ribbon.frustumCulled=false;ribbon.visible=false;ribbon.renderOrder=4;scene.add(ribbon);
  let path=[];
  function trail(edge,back,k){if(k>0)path.unshift({e:edge.clone(),b:back.clone(),age:0,k});if(path.length>TRACK)path.length=TRACK;}
  // ---------- the flash ----------
  const fm=glow(),t=uniform(0),hue=uniform(new T.Vector3(1,1,1)),at=uv().sub(.5).mul(2),r=at.length(),ring=smoothstep(.07,0,abs(r.sub(t.mul(.72).add(.16)))).mul(.6),ray=smoothstep(.72,1,sin(atan(at.y,at.x).mul(9)).mul(.5).add(.5)).mul(smoothstep(1,.1,r)).mul(.26),core=smoothstep(.3,0,r).mul(t.oneMinus()).mul(.55);
  fm.colorNode=hue;fm.opacityNode=ring.add(ray).add(core).mul(t.oneMinus()).mul(t.oneMinus()).mul(smoothstep(1,.82,r)).mul(.7).clamp(0,1);
  const flash=new T.Mesh(new T.PlaneGeometry(1,1),fm);flash.frustumCulled=false;flash.visible=false;flash.renderOrder=5;scene.add(flash);let span=0;
  // ---------- splinters ----------
  const chips=new T.InstancedMesh(new T.BoxGeometry(.022,.0035,.005),pale,SPLINTERS),bits=[],m=new T.Matrix4(),q=new T.Quaternion(),one=new T.Vector3(1,1,1),none=new T.Matrix4().makeScale(0,0,0);
  chips.frustumCulled=false;chips.castShadow=true;chips.visible=false;for(let i=0;i<SPLINTERS;i++)chips.setMatrixAt(i,none);scene.add(chips);let next=0;
  // ---------- glints ----------
  const gm=glow(),clock=uniform(0),g=uv().sub(.5).mul(2),star=smoothstep(.05,0,abs(g.x).mul(abs(g.y)).mul(9).add(g.length().mul(.05))).mul(smoothstep(1,.05,g.length()));
  gm.colorNode=vec3(...LIGHT.find);gm.opacityNode=star.mul(sin(clock.mul(2.3)).mul(.5).add(.5).pow(4)).mul(float(.9)).clamp(0,1);
  const glints=Array.from({length:GLINTS},()=>{const o=new T.Mesh(new T.PlaneGeometry(.34,.34),gm);o.visible=false;o.frustumCulled=false;o.renderOrder=5;scene.add(o);return o;});
  // ---------- the treasure palm ----------
  const gold=new T.Group(),bm=glow(),away=uniform(1),b=uv(),side=smoothstep(1,0,abs(b.x.sub(.5)).mul(2)),wave=sin(b.y.mul(16).sub(clock.mul(1.6)).add(b.x.mul(5))).mul(.5).add(.5);
  bm.blending=T.NormalBlending;bm.colorNode=vec3(1.25,.74,.10);bm.opacityNode=side.mul(side).mul(smoothstep(1,.12,b.y)).mul(smoothstep(0,.05,b.y)).mul(wave.mul(.25).add(.55)).mul(away);
  const beam=new T.Mesh(new T.PlaneGeometry(1.5,6).translate(0,3,0),bm);
  const pm=glow(),d=uv().sub(.5).mul(2).length();pm.colorNode=vec3(1.5,1.02,.34);pm.opacityNode=smoothstep(1,.1,d).mul(.34).add(smoothstep(.06,0,abs(d.sub(clock.mul(.45).fract()))).mul(clock.mul(.45).fract().oneMinus()).mul(.5)).clamp(0,1);
  const pool=new T.Mesh(new T.PlaneGeometry(1.7,1.7).rotateX(-Math.PI/2).translate(0,.03,0),pm);for(const o of [beam,pool]){o.frustumCulled=false;o.renderOrder=3;gold.add(o);}
  gold.visible=false;scene.add(gold);
  const all=[ribbon,flash,chips,gold,...glints];
  return {
    trail,colour(c){tint.value.set(...c);},
    /** where: on the bark. size in tiles, n splinters, art: which light */
    burst(where,art,size,n){
      flash.position.copy(where).lerp(camera.position,.09);flash.quaternion.copy(camera.quaternion);flash.scale.setScalar(size);hue.value.set(...LIGHT[art]);t.value=0;span=.38;flash.visible=true;
      const back=camera.position.clone().sub(where).setY(0).normalize();
      for(let i=0;i<n;i++){const s=(Math.random()-.5)*2.2;bits[next]={p:where.clone().addScaledVector(back,.03),v:new T.Vector3(back.x*(.35+Math.random()*.5)-back.z*s*.6,.25+Math.random()*.85,back.z*(.35+Math.random()*.5)+back.x*s*.6),a:new T.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize(),w:0,s:8+Math.random()*14,k:.6+Math.random()*.9,age:0};next=(next+1)%SPLINTERS;}
    },
    /** at: places of palms worth a look, nearest first */
    glint(at){glints.forEach((o,i)=>{o.visible=i<at.length;if(o.visible)o.position.set(at[i].x,at[i].y,at[i].z).lerp(camera.position,.12);});},
    /** at: the foot of the treasure palm, or null */
    beacon(at){gold.visible=!!at;if(at)gold.position.set(at.x,at.y,at.z);},
    frame(dt,time){
      if(gold.visible)away.value=.12+.88*Math.min(1,Math.max(0,Math.hypot(camera.position.x-gold.position.x,camera.position.z-gold.position.z)-.6)/2);
      if(gold.visible)beam.rotation.y=Math.atan2(camera.position.x-gold.position.x,camera.position.z-gold.position.z);
      clock.value=time;for(const o of glints)if(o.visible)o.quaternion.copy(camera.quaternion);
      for(const p of path)p.age+=dt;path=path.filter(p=>p.age<.2);ribbon.visible=path.length>1;
      if(ribbon.visible){for(let i=0;i<TRACK;i++){const p=path[Math.min(i,path.length-1)],f=i<path.length?p.k*(1-p.age/.2)*(1-i/TRACK):0;P.set([p.e.x,p.e.y,p.e.z,p.b.x,p.b.y,p.b.z],i*6);A[i*2]=f;A[i*2+1]=0;}track.attributes.position.needsUpdate=track.attributes.fade.needsUpdate=true;}
      if(flash.visible){t.value=Math.min(1,t.value+dt/span);flash.visible=t.value<1;}
      let live=false;
      for(let i=0;i<bits.length;i++){
        const b=bits[i];if(!b)continue;live=true;b.age+=dt;
        const floor=ground(b.p.x,b.p.z)+.006;if(b.p.y>floor){b.v.y-=3.4*dt;b.p.addScaledVector(b.v,dt);b.w+=b.s*dt;if(b.p.y<floor)b.p.y=floor;}
        const k=b.k*Math.min(1,Math.max(0,(4-b.age)*2));if(!(k>0)){bits[i]=null;chips.setMatrixAt(i,none);continue;}
        chips.setMatrixAt(i,m.compose(b.p,q.setFromAxisAngle(b.a,b.w),one.setScalar(k)));
      }
      chips.visible=live;if(live)chips.instanceMatrix.needsUpdate=true;
    },
    clear(){path=[];bits.length=0;next=0;for(const o of all)o.visible=false;for(let i=0;i<SPLINTERS;i++)chips.setMatrixAt(i,none);},
  };
}
