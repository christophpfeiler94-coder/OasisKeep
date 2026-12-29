// Marks of experience, beaten to the shape of each soldier's own helmet (helmet-fit.js): a gilded, engraved cap with a spike
// (Seasoned), a deeper cap with a dyed horsehair tail (Veteran), a cap set with turquoise, a longer tail and two egret plumes
// (Royal guard). Gilding, hair, feather and fleece are photographs (tools/bake-insignia.mjs); light, rain and lamps reach
// them as they reach shields and swords, and the blue dye turns red for a rival. He faces +X, the origin is his crown.
import { loadAgain } from './fetch-again.js';
import * as T from 'three';
import { attribute,cameraPosition,positionWorld,texture,uv,vec2,vec3,vec4,float,mix,normalMap,normalViewGeometry,smoothstep } from 'three/tsl';
import { rainAmount } from './building-detail.js';
import { daylight,lamplight,localLight } from './light-field.js';
import { lightDirection } from './render-water.js';
import { sampleFinish,paintSurface,surfaceCavity } from './render-surfaces.js';
import { glossySky } from './render-reflections.js';
import { finishes,finishId } from './surface-library.js';
import { helmetProfile,neckOf } from './helmet-fit.js';

const TAU=Math.PI*2,TEAM=32,PHOTO=128,CLOTH=144;             // layers from 128 up lie on the photographed sheet: 144 is cloth, 160 takes the owner's colour
const mirror=t=>1-Math.abs(((t%2)+2)%2-1);                   // to and fro, so a cell of the sheet meets itself without a seam
const cell=(cx,cy)=>(u,v)=>[(cx+.012+.976*u)/4,1-(cy+.012+.976*v)/2];
const hairCell=cell(0,0),plumeCell=cell(1,0),giltCell=cell(0,1),fleeceCell=cell(1,1);
const tiled=c=>(u,v)=>c(mirror(u),mirror(v));

// the right half of the sheet: two wound turbans, one above the other, then quilted felt and the fringed end of a cloth
export const turbanCell=row=>(u,v)=>[.5+.5*(.002+.996*u),1-.375*(row+.004+.992*v)];
const feltCell=(u,v)=>[.5+.25*(.004+.992*u),.25*(.992-.984*v)],endCell=(u,v)=>[.75+.25*(.006+.988*u),.25*(.992-.984*v)];
// what a piece is made of: [colour, layer, roughness, metal, where its picture lies]
export const looks={
  gilt:[0xffe9c4,PHOTO,1,.94,tiled(giltCell)],
  dark:[0xa9927a,PHOTO,1,.86,tiled(giltCell)],
  fleece:[0xffffff,PHOTO,1,0,tiled(fleeceCell)],
  felt:[0x47765c,CLOTH,1,0,feltCell],
  turban:row=>[0xffffff,CLOTH,1,0,turbanCell(row)],
  end:hex=>[hex,PHOTO,1,.34,endCell],                         // hangs free, cut out like hair: the last number lets light through
  turquoise:[0x1c8f92,finishId(finishes.limestone),.2,0],
  cord:[0x7c2a20,finishId(finishes.rope),.82,0],
};
const dye=0x3a589c,ivory=0xfff6e2;

export function builder(){
  const pos=[],nor=[],coord=[],paint=[],finish=[],index=[],c=new T.Color();
  function vertex(p,uvs,look,shade,normal){
    c.set(look[0]);pos.push(...p);coord.push(...(look[4]?look[4](...uvs):uvs));
    paint.push(c.r,c.g,c.b);finish.push(look[1]/255,look[2],look[3],shade);
    nor.push(normal);
  }
  // rows of points, sewn into a cloth. at(j,i): [point, u, v, shade?, normal?]
  function weave(rows,cols,look,at){
    const start=pos.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const [p,u,v,shade=1,normal]=at(j,i);
      vertex(p,[u,v],look,shade,normal);
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const a=start+j*(cols+1)+i,b=a+cols+1;index.push(a,b,a+1,a+1,b,b+1);
    }
  }
  const ring=(r,y,a)=>[r*Math.cos(a),y,-r*Math.sin(a)];
  return {
    weave,
    turned(profile,look,n=12){                               // [radius, height] pairs from the foot up
      const H=profile.at(-1)[1]-profile[0][1]||1;
      weave(profile.length-1,n,look,(j,i)=>{const [r,y]=profile[j];return [ring(r,y,-i/n*TAU),i/n*1.1,(y-profile[0][1])/H*.5];});
    },
    stud(x,y,z,r,look){                                      // a cabochon that looks away from the axis
      const out=new T.Vector3(x,0,z).normalize(),side=new T.Vector3(-out.z,0,out.x);
      weave(3,7,look,(j,i)=>{
        const a=i/7*TAU,t=(3-j)/3*Math.PI/2,s=Math.sin(t)*r,h=Math.cos(t)*r*.75;
        return [[x+out.x*h+side.x*Math.cos(a)*s,y+Math.sin(a)*s,z+out.z*h+side.z*Math.cos(a)*s],i/7,j/3];
      });
    },
    // A shell over the helmet from depth a down to b(bearing), with a rolled lip that closes the gap to the steel.
    shell(fit,a,b,look,{thick=.0016,lip=.0022,n=24,rows=6,scale=1}={}){
      weave(rows+3,n,look,(j,i)=>{
        const angle=i/n*TAU,end=b(angle),k=Math.min(1,j/rows),d=a+(end-a)*k;
        const extra=j<=rows?thick:j===rows+1?thick+lip:j===rows+2?thick+lip*.8:-.001;
        const drop=j<=rows?0:j===rows+1?.0004:j===rows+2?.0024:.0026;
        // bearings turn towards +Z in the table; a ring here runs the other way round, to face outwards
        return [ring(fit.radius(-angle,d+drop)+extra,-(d+drop),angle),i/n*2*scale,(d-a+(j>rows?extra:0))*9*scale,j===rows+3?.45:1];
      });
    },
    // A roll of fleece round the helmet: depth, half width and thickness, tilted towards a bearing.
    wrap(fit,{depth,half,thick,tilt=0,toward=0,look,around=3,n=30,m=6,lift=.001}){
      weave(m,n,look,(j,i)=>{
        const angle=i/n*TAU+Math.PI,t=j/m*2-1,d=depth+tilt*Math.cos(angle-toward)+half*t; // the seam lies at the back
        const swell=Math.sqrt(Math.max(0,1-t*t*.96));
        return [ring(fit.radius(-angle,d)+lift+thick*swell,-d,angle),i/n*around,j/m*.35+depth*7,.55+.45*swell];
      });
    },
    // a flat strip along at(t), as wide as width(t); drawn from both sides where the material says so
    strip(at,width,look,{steps=7,roll=0,u0=0,u1=1,shade=()=>1,round=0}={}){
      const p=new T.Vector3(),q=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3();
      weave(steps,round?2:1,look,(j,i)=>{
        const t=j/steps;at(Math.max(0,t-.03),p);at(Math.min(1,t+.03),q);
        const along=q.sub(p).normalize().clone();at(t,p);
        side.set(0,0,1).addScaledVector(along,-along.z).normalize();
        up.crossVectors(side,along).normalize();
        const w=side.clone().multiplyScalar(Math.cos(roll)).addScaledVector(up,Math.sin(roll)),face=new T.Vector3().crossVectors(w,along);
        const s=(round?i-1:i*2-1),bend=round?(1-Math.abs(s))*round*width(t):0;
        const normal=face.clone().addScaledVector(w,s*.6),out=q.set(p.x+.024,p.y+.03,p.z).normalize();
        normal.multiplyScalar(normal.dot(out)<0?-1:1).add(out).normalize(); // lit as part of a bunch, away from its heart
        return [[p.x+w.x*s*width(t)+face.x*bend,p.y+w.y*s*width(t)+face.y*bend,p.z+w.z*s*width(t)+face.z*bend],
          u0+(u1-u0)*(s*.5+.5),t,shade(t),[normal.x,normal.y,normal.z]];
      });
    },
    done(){
      const g=new T.BufferGeometry(),f=(a,n)=>new T.Float32BufferAttribute(a,n);
      g.setAttribute('position',f(pos,3));g.setAttribute('uv',f(coord,2));
      g.setAttribute('_paint',f(paint,3));g.setAttribute('_finish',f(finish,4));
      g.setIndex(index);
      if(nor.some(n=>!n)){g.computeVertexNormals();closeSeams(g);}else g.setAttribute('normal',f(new Float32Array(3*nor.length),3));
      nor.forEach((n,i)=>{if(n){const l=1/Math.hypot(...n);g.attributes.normal.setXYZ(i,n[0]*l,n[1]*l,n[2]*l);}});
      g.computeBoundingSphere();return g;
    },
  };
}
// The first and last column of a ring share a place but not a coordinate on the picture. Give them one normal.
function closeSeams(g){
  const p=g.attributes.position,n=g.attributes.normal,at=new Map(),key=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*2e5)).join();
  for(let i=0;i<p.count;i++){
    const k=key(i),j=at.get(k);if(j===undefined){at.set(k,i);continue;}
    const x=n.getX(i)+n.getX(j),y=n.getY(i)+n.getY(j),z=n.getZ(i)+n.getZ(j),l=Math.hypot(x,y,z);
    if(l<.6)continue;                                        // two sides of an edge, not one skin
    n.setXYZ(i,x/l,y/l,z/l);n.setXYZ(j,x/l,y/l,z/l);
  }
}

// The stem closes over the tip of the helmet and ends in a spike, or in the cup that holds the hair.
const HOLD=.016;                                             // height of the cup above the helmet's tip
export function capGeometry(level,fit){
  const b=builder(),neck=fit.neck??neckOf(fit),deep=[0,.017,.023,.031][level],lobes=level===3?8:6;
  b.shell(fit,Math.max(0,neck-.002),a=>neck+deep*(.8+.2*Math.abs(Math.cos(a*lobes/2))**.7),looks.gilt);
  const foot=-neck-.0005;
  if(level===1)b.turned([[.0118,foot-.002],[.0128,foot+.001],[.0108,foot+.004],[.0066,foot*.45+.003],[.0052,.002],[.0085,.0055],[.0098,.0095],
    [.0085,.0135],[.005,.018],[.0032,.024],[.0012,.037],[0,.039]],looks.gilt);
  else b.turned([[.0118,foot-.002],[.0132,foot+.001],[.011,foot+.004],[.0072,foot*.45+.003],[.0062,.001],[.0092,.004],[.0098,.0065],
    [.0074,.009],[.0088,HOLD-.003],[.0108,HOLD],[.0104,HOLD+.0015],[.0085,HOLD],[0,HOLD-.001]],looks.gilt);
  if(level>1)b.turned([[.0082,.0085],[.0096,.0095],[.0096,.0125],[.0086,.0135]],looks.cord,10);
  if(level===3)for(let i=0;i<8;i++){
    const a=(i+.5)/8*TAU,d=neck+deep*.62,r=fit.radius(-a,d)+.0014;
    b.stud(r*Math.cos(a),-d,-r*Math.sin(a),.0034,looks.turquoise);
  }
  return b.done();
}
// Horsehair rises out of the cup, bows over and hangs behind the helmet. Origin: the mouth of the cup.
const bezier=(p,a,b,c,d,t)=>{const s=1-t,k0=s*s*s,k1=3*s*s*t,k2=3*s*t*t,k3=t*t*t;
  return p.set(a[0]*k0+b[0]*k1+c[0]*k2+d[0]*k3,a[1]*k0+b[1]*k1+c[1]*k2+d[1]*k3,a[2]*k0+b[2]*k1+c[2]*k2+d[2]*k3);};
export function plumeGeometry(level){
  const b=builder(),long=level===3?1.16:1,hair=[dye,TEAM+PHOTO,1,0,hairCell],shade=t=>.42+.58*Math.min(1,t*2.6);
  const fall=(spread,reach,rise,drop)=>(t,p)=>bezier(p,[0,-.002,0],[-.004*reach,.052*rise,spread*.012],[-.062*reach*long,.062*rise,spread*.036],[-.074*reach*long,-.082*drop*long,spread*.038],t);
  // the body of the tail, then loose locks around it: no two of one dye, none as straight as its neighbour
  const lock=(i,s,reach,rise,drop,width,span,roll)=>{
    const u=(i*.381)%(1-span),tone=.62+.5*((i*.618)%1),wave=(i*.27)%1*TAU,path=fall(s,reach,rise,drop);
    b.strip((t,p)=>{path(t,p);p.z+=.0035*t*Math.sin(t*5+wave);p.y+=.002*Math.sin(t*9+wave)*t;return p;},
      t=>width*(.35+.65*Math.sin(Math.min(1,t*1.2+.08)*1.9)),hair,{roll,u0:u,u1:u+span,shade:t=>shade(t)*tone,steps:9});
  };
  for(let i=0;i<9;i++){const s=(i-4)/4;lock(i,s*.4,.86+.07*(i%3),.88+.04*(i%2),.86+.05*(i%3),.0122,.3,s*1.1+(i%2-.5)*.5);}
  for(let i=0;i<22;i++){
    const s=((i*.618+.2)%1)*2-1,k=(i*.414)%1;
    lock(i+9,s*1.05,.72+.5*k,.8+.34*((i*.271)%1),.66+.5*((i*.73)%1),.006,.14,s*1.2+(i%3-1)*.8);
  }
  if(level===3)for(const z of [-1,1])for(const roll of [.35,-.95])
    b.strip((t,p)=>bezier(p,[.003,-.003,z*.002],[.016,.05,z*.006],[.012,.1,z*.017],[-.03,.142,z*.024],t),()=>.026,
      [ivory,PHOTO,1,.5,(u,v)=>plumeCell(u,1-v)],{roll:roll*z,steps:7,round:.22,shade:t=>.7+.3*t});
  return b.done();
}
// a small dark hawk's feather for a turban's brooch
export function feather(b,from,to,bend,width,hex=0x6b4a34){
  for(const roll of [.2,-1.1])b.strip((t,p)=>bezier(p,from,[from[0]+bend[0],from[1]+bend[1],from[2]],[to[0]+bend[0],to[1]*.8,to[2]],to,t),()=>width,
    [hex,PHOTO,1,.3,(u,v)=>plumeCell(u,1-v)],{roll,steps:6,round:.2});
}

// ---------- materials ----------
const dot=(rgba,space)=>{const t=new T.DataTexture(new Uint8Array(rgba),1,1);if(space)t.colorSpace=space;t.needsUpdate=true;return t;};
const picture=texture(dot([190,150,90,255],T.SRGBColorSpace)),relief=texture(dot([128,128,140,255]));
picture.mergeable=relief.mergeable=false;
let sheet=null,ready=false,retry=0;
export function loadInsignia(){
  if(sheet||performance.now()<retry)return sheet;
  const get=(name,space)=>loadAgain(new T.TextureLoader(),new URL('../assets/materials/'+name+'.webp',import.meta.url).href).then(t=>{
    if(space)t.colorSpace=space;t.anisotropy=8;t.minFilter=T.LinearMipmapLinearFilter;return t;});
  return sheet=Promise.all([get('insignia',T.SRGBColorSpace),get('insignia-surface')]).then(([a,b])=>{
    picture.value.dispose();relief.value.dispose();picture.value=a;relief.value=b;ready=true;
  }).catch(e=>{sheet=null;retry=performance.now()+30000;console.warn('Marks of experience wait for their pictures',e);});
}
const mats=new Map();
// hair: cut out of the picture and lit from both sides alike, as a bunch of strands rather than a sheet
// cloth: the same, with the soft light that the fuzz of a fabric gives off towards its edges
export function insigniaMaterial({hair=false,rival=false,cloth=false}={}){
  const key=hair+'/'+rival+'/'+cloth;if(mats.has(key))return mats.get(key);
  const m=cloth?new T.MeshPhysicalNodeMaterial():new T.MeshStandardNodeMaterial(hair?{side:T.DoubleSide,alphaTest:.36}:{});
  const finish=attribute('_finish','vec4'),colour=attribute('_paint','vec3'),code=finish.x.mul(255).round();
  const {sky,bounce}=localLight(),wet=rainAmount;
  if(hair){
    const team=code.greaterThanEqual(PHOTO+TEAM);
    let paint=colour;if(rival)paint=team.select(paint.bgr.mul(vec3(.86,.5,.62)),paint);
    const live=paint.mul(picture.rgb).mul(finish.w).mul(wet.mul(.3).oneMinus());
    m.colorNode=vec4(live,picture.a);
    m.normalNode=normalViewGeometry;
    m.roughnessNode=relief.b.sub(wet.mul(.2)).clamp(.24,.9);
    m.aoNode=sky.mul(finish.w);
    // sunlight comes through the barbs of a feather, and most of it when the sun stands behind them
    const through=cameraPosition.sub(positionWorld).normalize().dot(lightDirection).negate().max(0).pow(2).mul(.9).add(.62).mul(finish.z);
    m.emissiveNode=bounce.add(lamplight()).add(daylight.mul(through)).mul(live);
  }else{
    const photo=code.greaterThanEqual(PHOTO),fabric=cloth?code.equal(CLOTH):null,layer=photo.select(float(0),code),slice=layer.greaterThan(15).select(layer.sub(1),layer);
    const swatch=sampleFinish(slice,uv()),open=finish.w;
    // the chiselled lines hold old wax and dust: they are dark, dull and no longer metal
    const lum=picture.rgb.dot(vec3(.3,.59,.11)),worn=smoothstep(.03,.2,lum);
    const live=photo.select(colour.mul(picture.rgb).mul(finish.z.greaterThan(.5).select(float(1.5),float(1.25))),paintSurface(colour,swatch,1.14))
      .mul(open.mul(.6).add(.4)).mul(wet.mul(.14).oneMinus());
    m.colorNode=vec4(live,1);
    m.normalNode=normalMap(vec3(photo.select(relief.rg,swatch.gb),1),vec2(photo.select(float(.9),float(1))));
    m.roughnessNode=photo.select(relief.b,mix(finish.y,swatch.a,.31)).sub(wet.mul(.18)).clamp(.17,.98);
    m.metalnessNode=finish.z.mul(photo.select(worn,float(1)));
    m.aoNode=sky.mul(open).mul(photo.select(float(1),surfaceCavity(swatch)));
    if(cloth){
      // close by, the threads of the weave stand out on the photographed folds; alpha is the sky that a crease still sees
      const thread=sampleFinish(finishId(finishes.linen),uv().mul(vec2(26,14))),shut=fabric.select(picture.a,float(1));
      m.colorNode=vec4(fabric.select(colour.mul(picture.rgb).mul(thread.r.sub(.5).mul(.3).add(1)).mul(open),live).mul(wet.mul(.22).oneMinus()),1);
      const weave=thread.gb.sub(.5).mul(.3),fold=fabric.select(relief.rg.add(weave),photo.select(relief.rg,swatch.gb));
      m.normalNode=normalMap(vec3(fold,1),vec2(1.05));
      m.aoNode=sky.mul(open).mul(shut).mul(photo.select(float(1),surfaceCavity(swatch)));
      m.sheenNode=fabric.select(live.mul(.3).add(vec3(.035,.033,.028)),vec3(0)).mul(shut).mul(wet.oneMinus());
      m.sheenRoughnessNode=relief.b.mul(.75).clamp(.35,.8);
    }
    m.envNode=glossySky();
    m.emissiveNode=bounce.mul(open).add(lamplight()).mul(live);
  }
  mats.set(key,m);return m;
}

// ---------- drawing ----------
export function insignia(scene,Inst){
  const plumes=new Map(),caps=new Map(),byHelmet=new WeakMap(),frame=new T.Matrix4(),step=new T.Matrix4();
  const add=(batch,m)=>m.toArray(batch.M,16*batch.next());
  function cap(level,model,house,shape){
    let own=byHelmet.get(model);if(!own)byHelmet.set(model,own={});
    const key=(house||'')+level;
    if(!own[key]){own[key]=new Inst(scene,capGeometry(level,shape),insigniaMaterial(),16,{cast:true,receive:true});caps.set(own[key],1);}
    return own[key];
  }
  return {
    // helmet: the crown's frame; model: his mesh at rest; hat: { house, fit } if a dynasty's headgear covers the helmet;
    // wind: a slow nod of the plume, in radians
    put(level,side,helmet,model,hat,wind){
      if(!ready){loadInsignia();return;}
      add(cap(level,model,hat?.house,hat?.fit||helmetProfile(model)),helmet);
      if(level===1)return;
      frame.copy(helmet).multiply(step.makeTranslation(0,HOLD,0)).multiply(step.makeRotationZ(wind));
      const key=level+'/'+side;
      if(!plumes.has(key))plumes.set(key,new Inst(scene,plumeGeometry(level),insigniaMaterial({hair:true,rival:!!side}),16,{cast:true,receive:true}));
      add(plumes.get(key),frame);
    },
    begin(){for(const b of plumes.values())b.begin();for(const b of caps.keys())b.begin();},
    end(){for(const b of plumes.values())b.end();for(const b of caps.keys())b.end();},
    get meshes(){return [...plumes.values(),...caps.keys()].map(b=>b.mesh);},
  };
}
export const insigniaReady=()=>ready;
