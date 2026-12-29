// The men of tools/foot/: what they hold runs through their hands in every pose, and no pose tears them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HANDS } from '../assets/models/hands.js';
import { unitBakes } from '../tools/unit-bakes.mjs';
import { pushGrip,gripTarget } from '../src/siege-crew.js';
import { TORCH } from '../src/unit-weapons.js';

const units=await unitBakes();
const grip=(h,s)=>[0,1,2].map(i=>h[s][i]+(h[s][i+3]-h[s][i])*.85+h[s][i+15]*.016);
const off=(p,t)=>{const v=p.map((c,i)=>c-t[i]),along=v[0]*t[3]+v[1]*t[4]+v[2]*t[5];return [Math.hypot(...v.map((c,i)=>c-along*t[i+3])),along];};

test('both hands of the slave are on the shaft of his shovel while he digs',()=>{
  for(let i=0;i<6;i++)for(const s of ['L','R']){const [away,along]=off(grip(HANDS.slave['work'+i],s),HANDS.slave['work'+i].T);assert.ok(away<.03,`work${i} ${s} ${away}`);assert.ok(along>-.1&&along<.46,`work${i} ${s} at ${along}`);}
});
test('the shovel and the torch stay in his right hand on every way he goes',()=>{
  for(const kind of ['slave','slave@torch'])for(const f in HANDS[kind])assert.ok(off(grip(HANDS[kind][f],'R'),HANDS[kind][f].T)[0]<.03,kind+' '+f);
});
test('sword, halberd and hammer stay in the fists, and both hands are on them where two are needed',()=>{
  const both=(k,f)=>k==='halberdier'&&/^attack/.test(f)||k==='engineer'&&/^work/.test(f);
  for(const kind of ['swordsman','halberdier','engineer'])for(const f in HANDS[kind]){
    const h=HANDS[kind][f];if(Math.hypot(...h.T.slice(3,6))<.5){assert.ok(h.G,kind+' '+f);continue;}   // an engineer at an engine has put it away
    for(const s of both(kind,f)?['R','L']:['R'])assert.ok(off(grip(h,s),h.T)[0]<.03,`${kind} ${f} ${s} ${off(grip(h,s),h.T)[0]}`);
  }
});
test('the engineers hold the bars and cranks of the engines',()=>{
  const {frames,sets}=units.engineer;
  for(const f of ['brace',...sets.push,...sets.winch])frames[f].userData.hands.forEach((p,i)=>{
    const q=f.startsWith('winch')?gripTarget(+f.slice(5)/12):[pushGrip.forward,pushGrip.height,(i?-1:1)*pushGrip.span];
    assert.ok(Math.hypot(...p.map((v,k)=>v-q[k]))<.0005,f);
    const at=frames[f].attributes.position,w=frames[f].attributes._wcol;let near=9;
    for(let k=0;k<at.count;k++)if(w.getW(k)<.5)near=Math.min(near,Math.hypot(at.getX(k)-q[0],at.getY(k)-q[1],at.getZ(k)-q[2]));
    assert.ok(near<.014,`${f} ${near}`);
  });
});
test('the flame sits on the head of the torch in every pose',()=>{
  const u=units['slave@torch'];
  for(const f in u.frames){
    const p=u.frames[f].attributes.position,w=u.frames[f].attributes._wcol,at=u.flame(f);let near=9;
    for(let i=0;i<p.count;i++)if(w.getW(i)>.5)near=Math.min(near,Math.hypot(p.getX(i)-at[0],p.getY(i)-at[1],p.getZ(i)-at[2]));
    assert.ok(near<.012,`${f} ${near}`);assert.ok(at[1]>.3*u.height,f);
  }
  assert.ok(TORCH>.1);
});
test('no pose stretches the skin or the cloth of a foot soldier out of shape',()=>{
  for(const kind of ['slave','slave@torch','archer','spearman','swordsman','halberdier','engineer','hakim']){
    const u=units[kind],ix=u.frames.idle.index.array,w=u.frames.idle.attributes._wcol,rest=u.frames.idle.attributes.position;
    const edge=(p,a,b)=>Math.hypot(p.getX(a)-p.getX(b),p.getY(a)-p.getY(b),p.getZ(a)-p.getZ(b));
    for(const f in u.frames){
      const p=u.frames[f].attributes.position;let more=0;
      for(let t=0;t<ix.length;t+=3)for(let k=0;k<3;k++){const a=ix[t+k],b=ix[t+(k+1)%3];if(!w||w.getW(a)<.5)more=Math.max(more,edge(p,a,b)-edge(rest,a,b));}
      assert.ok(more<(kind==='hakim'?.11:.1)*u.height,   // his robe reaches to the calves and spans both legs at a full stride
        `${kind} ${f} ${(more/u.height).toFixed(3)}`);
    }
  }
});
