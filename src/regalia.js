import * as T from 'three';
import { merge } from './render-models.js';
import { block,round,turn,diamond } from './architecture.js';
import { windForce } from './light-field.js';
import { LORD_COLORS, PLAYER } from './defs.js';
import { standardId } from './campaign.js';
import { keepFlag } from './keep-flag.js';
import { HOUSES } from './civilizations.js';
import { builder,feather,insigniaMaterial,insigniaReady,loadInsignia,looks } from './insignia.js';
import { helmetProfile } from './helmet-fit.js';
import { turbans,wound,outline,seamAt,PILE } from './turban.js';

const pi=Math.PI;
const gold=0xf5bd50,ivory=0xffe6bc,
  jade=0x155345,felt=0x48322e,lapis=0x174177,cyan=0x0faac5;
// The dynasties' own troops wear their people's headgear over the helmet, wound and fitted to its measured shape. Cloth, fleece
// and gilding use the equipment's photographed materials. He faces +X; the origin follows the helmet's crown.
const TAU=2*pi;
const quilted=fit=>{ // the Turkmen cap: a soft felt crown above the fleece, wherever it stands out further than the steel
  const crown=d=>d>=.05?.043:.043*Math.sqrt(Math.max(0,1-(1-d/.05)**2.4));
  return {neck:.0015,radius:(a,d)=>Math.max(fit.radius(a,d)+.001,crown(d)*(.965+.05*Math.abs(Math.cos(3*a))))};
};
// A wound turban: the mesh follows its outline and the pile of its cloths, the picture and relief bring every pleat.
const outside=(turban,fit,a,q,pile)=>{
  const {depth,out,lean}=outline(turban,a,q),r=fit.radius(-a,depth)+out+lean[0]*pile-.001;
  return [r*Math.cos(a),-depth+lean[1]*pile,-r*Math.sin(a)];
};
function windTurban(b,fit,house){
  const turban=turbans[house],look=looks.turban(Object.keys(turbans).indexOf(house)),rows=18,cols=54;
  const p=new T.Vector3(),q=new T.Vector3(),o=new T.Vector3(),at=(v,a,t)=>v.fromArray(outside(turban,fit,a,t,PILE*.6));
  b.weave(rows,cols,look,(j,i)=>{
    const u=i/cols,a=seamAt(u),t=j/rows,k=Math.max(.02,Math.min(.98,t));
    at(o,a,k-.02);at(p,a,k+.02).sub(o);at(o,a-.06,k);at(q,a+.06,k).sub(o);
    const n=p.cross(q).normalize();if(n.x*Math.cos(a)-n.z*Math.sin(a)<0)n.negate(); // the outline alone: the folds are in the relief
    return [outside(turban,fit,a,t,wound(turban,a,t).h*PILE),u,t,1,[n.x,n.y,n.z]];
  });
}
const looseEnd=(f,hex,z,lean,depth,len)=>f.weave(9,6,looks.end(hex),(j,i)=>{ // the end of the cloth, gathered under the turban, falls down the neck
  const t=j/9,s=i/3-1,w=.0085+.0125*Math.min(1,t*1.5),fold=.0026*Math.cos(s*7+t*1.4)*(1-.35*t);
  return [[-lean-.013*Math.sin(t*2.2)+fold,-depth-len*t,z+s*w+.005*Math.sin(t*3)],i/6,t,.45+.55*Math.min(1,t*2.5),[-.93,.3,s*.22]];
});
const brooch=(b,x,depth)=>{
  b.stud(x,-depth,0,.0088,looks.gilt);b.stud(x+.0045,-depth,0,.0046,looks.turquoise);
  for(const y of [-1,1])b.stud(x-.001,-depth+y*.0085,0,.0026,looks.gilt);
  return x;
};
export function headgear(house,fit){
  const b=builder(),f=builder();
  if(house==='seljuk'){                                      // black karakul fleece around a quilted green felt crown
    const hat=quilted(fit),rows=8,per=5;
    b.weave(rows,6*per,looks.felt,(j,i)=>{                   // six gores, two to a picture, that meet where the quilting draws in
      const a=(i/per+.5)*TAU/6,g=Math.min(5,Math.floor(i/per)),s=i/per-g,half=g%2?.455+.545*s:.455*s,d=.053*(j/rows);
      const r=hat.radius(-a,d)+.0012;
      return [[j?r*Math.cos(a):0,-d+.001,j?-r*Math.sin(a):0],(g>>1)%2?1-half:half,.04+.92*j/rows];
    });
    b.wrap(hat,{depth:.055,half:.0165,thick:.0125,tilt:.002,toward:pi,look:looks.fleece,around:2,n:34,m:8,lift:0});
    return {solid:b.done(),hair:null};
  }
  // a crimson silk turban with a gold border and a hawk's feather; or, from Samarkand, indigo and undyed cotton wound together
  const samanid=house==='samanid',q=samanid?.44:.5,[x,y]=outside(turbans[house],fit,0,q,PILE);
  windTurban(b,fit,house);
  brooch(b,x+.0005,-y);
  looseEnd(f,samanid?0x7a2a23:0xc4b592,samanid?.006:-.008,fit.radius(pi,.058)+.013,.052,samanid?.07:.084);
  if(samanid)feather(f,[x-.003,y+.004,0],[x-.052,y+.082,.004],[.012,.03],.013,0x7d5a3e);
  return {solid:b.done(),hair:f.done()};
}
export function crests(scene,Inst){
  const batches=new Set(),byHelmet=new WeakMap();
  function wear(house,model){
    let own=byHelmet.get(model);if(!own)byHelmet.set(model,own={});
    if(!own[house]){
      const fit=helmetProfile(model),{solid,hair}=headgear(house,fit),pieces=[new Inst(scene,solid,insigniaMaterial({cloth:true}),16,{cast:true,receive:true})];
      if(hair)pieces.push(new Inst(scene,hair,insigniaMaterial({hair:true}),16,{cast:true,receive:true}));
      for(const b of pieces)batches.add(b);
      own[house]={house,fit:house==='seljuk'?quilted(fit):fit,pieces};
    }
    return own[house];
  }
  return {
    // returns what the soldier now wears, for the mark of experience on top of it
    put(house,frame,model){
      if(!house || !HOUSES[house]?.kind)return null;
      if(!insigniaReady()){loadInsignia();return null;}
      const hat=wear(house,model);
      for(const b of hat.pieces)frame.toArray(b.M,16*b.next());
      return hat;
    },
    begin(){for(const b of batches)b.begin();},
    end(){for(const b of batches)b.end();},
    get meshes(){return [...batches].map(b=>b.mesh);}};
}

// Scaled, repeated fittings at plot corners use the same material and
// visibility bake as the rest of the city. Distinct from the owner colours.
export function dynasticPier(house,lo){
  const p=[block(0x835134,0,-.01,0,.306,.093,.306),block(0xd1a474,0,.083,0,.283,.052,.283),
    round(0xf0cd91,0,.135,0,.168,.042,8,.139)];
  if(house==='samanid'){
    p.push(round(0xb77249,0,.124,0,.136,.894,lo?8:16,.11),
      round(0xa8663e,0,.951,0,.109,.094,12,.156),
      round(0xe4bb80,0,1.045,0,.154,.03,12),
      round(0x72482c,0,1.075,0,.134,.109,8),
      {g:new T.SphereGeometry(.138,lo?8:16,6,0,2*pi,0,pi/2),c:0xdc9e67,p:[0,1.182,0],s:[1,.8,1]},
      round(gold,0,1.27,0,.034,.102,9,.003));
    if(!lo){
      for(const y of [.182,.251,.822,.881,.948])
        p.push(round(y===.881?gold:0xeac690,0,y,0,.146-y*.024,.021,16));
      for(let j=0;j<8;j++){
        const a=j*pi/4;
        p.push(...turn([block(0xdfb07c,0,1.066,.135,.071,.126,.024),
          diamond(0x91482d,0,1.181,.14,.056,.02),
          diamond(0xdfab6d,0,.54,.127,.067,.017)],0,0,a));
        if(j%2===0)p.push(...turn([block(0x97512d,0,.295,.12,.085,.485,.016),
          diamond(0xf4ca8a,0,.479,.13,.093,.022),diamond(0xf4ca8a,0,.601,.128,.093,.022),
          diamond(0xae6d42,0,.479,.143,.05,.01),diamond(0xae6d42,0,.601,.14,.05,.01)],0,0,a));
      }
    }
  }else if(house==='seljuk'){
    p.push(block(0xe4c89e,0,.127,0,.231,.89,.23),
      block(jade,0,.873,0,.249,.087,.244),block(ivory,0,.981,0,.292,.111,.292),
      round(jade,0,1.081,0,.173,.331,8,.007));
    if(!lo)for(let j=0;j<4;j++)p.push(...turn([block(felt,0,.499,.118,.098,.275,.018),
      diamond(gold,0,.774,.125,.076,.022)],0,0,j*pi/2));
  }else{
    p.push(round(lapis,0,.12,0,.148,.889,lo?6:12,.116),round(0xf6c783,0,.853,0,.178,.073,12),
      round(cyan,0,.926,0,.156,.198,12,.123),
      {g:new T.SphereGeometry(.167,lo?7:16,lo?4:8),p:[0,1.16,0],c:cyan,s:[1,1.31,1]},
      round(gold,0,1.34,0,.046,.151,8,.005));
    if(!lo)for(let j=0;j<6;j++)p.push(...turn([diamond(cyan,0,.58,.122,.128,.023),
      diamond(ivory,0,.58,.135,.071,.022)],0,0,j*pi/3));
  }
  return p;
}

export function standards(scene){
  const flags=new Map();
  let world=null;
  function frame(s,dt,cam,low,deck,spot){ // of a keep: the height of its deck, and its model's own banner spot (render-assets SPECS standard)
    if(world!==s){
      for(const flag of flags.values())flag.dispose();
      world=s;flags.clear();
    }
    for(const lord of s.lords){
      const o=lord.owner,keep=s.buildings.get(s.keepId[o]);
      let flag=flags.get(o);
      const achievement=!s.humans&&o===PLAYER?standardId():null;
      if(flag&&flag.achievement!==achievement){
        flag.dispose();flags.delete(o);flag=null;
      }
      if(!keep || (!achievement&&!HOUSES[lord.house]?.kind)){
        if(flag){flag.dispose();flags.delete(o);}
        continue;
      }
      const x=keep.x+keep.w*.5,z=keep.y+keep.h*.5;
      const d2=(x-cam.x)**2+(z-cam.y)**2;
      if(d2>(cam.dist+48)**2)continue;
      if(!flag){
        flag=keepFlag(lord.house,s.colors?.[o]||LORD_COLORS[o],achievement);
        flags.set(o,flag);scene.add(flag.group);
        flag.advance(.1,1,o*1.1);
      }
      const flagAt=spot(keep);
      if(flagAt)flag.group.position.set(x+flagAt[0],flagAt[1]+.94,z+flagAt[2]);
      else flag.group.position.set(x-.46,deck(keep)+.94,z-.37);
      flag.group.rotation.y=-.23;
      if(low && (d2>900||cam.dist>50))continue;
      flag.advance(dt,windForce.value,o*1.1);
    }
  }
  return {frame,get meshes(){return [...flags.values()].map(q=>q.group);}};
}
