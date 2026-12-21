import * as T from 'three';
import { merge } from './render-models.js';
import { block,round,face,turn,diamond } from './architecture.js';
import { windForce } from './light-field.js';
import { LORD_COLORS, PLAYER } from './defs.js';
import { standardId } from './campaign.js';
import { campaignStandard } from './standard-art.js';
import { silk } from './silk.js';
import { HOUSES } from './civilizations.js';

const pi=Math.PI;
const gold=0xf5bd50,ivory=0xffe6bc,ruby=0x932e22,
  jade=0x155345,felt=0x48322e,lapis=0x174177,cyan=0x0faac5;
const tie=(c,x,y,z,r,w,tilt=0)=>({c,g:new T.TorusGeometry(r,w,7,24),
  p:[x,y,z],r:[pi/2+tilt*.46,tilt,0],s:[1.07,.975,.95]});
function crest(id){
  // The soldiers face +X. The origin follows the interpolated helmet crown.
  const p=[];
  if(id==='samanid'){
    p.push(tie(ruby,0,-.029,0,.043,.009,-.071),
      tie(gold,0,-.017,0,.041,.004),round(gold,0,-.018,0,.02,.031,10,.012));
    const feather=[[-.004,-.003],[.003,.022],[-.008,.042],[-.039,.061],
      [-.067,.061],[-.096,.044],[-.113,.011],[-.095,.019],
      [-.098,.013],[-.077,.026],[-.068,.022],[-.039,.037],[-.018,.031]];
    p.push(face(ruby,feather,0,.015,.003));
    for(const z of [-.012,.012])p.push(face(gold,[[-.007,.014],[-.021,.038],[-.051,.045],[-.019,.032]],z,.003));
  }else if(id==='seljuk'){
    p.push(round(jade,0,-.03,0,.048,.072,16,.006),
      tie(felt,0,-.024,0,.046,.01,-.11),tie(0x9e7547,0,-.019,0,.047,.005,.14),tie(ivory,0,-.012,0,.043,.005,-.05),
      tie(gold,0,-.001,0,.024,.004),round(gold,0,.035,0,.013,.024,8,.004));
    for(const z of [-.042,.042])p.push(face(felt,[[-.035,-.019],[.017,-.015],[-.017,-.067],[-.04,-.063]],z,.008));
  }else{
    p.push(tie(0x162e4b,0,-.025,0,.044,.008,.09),tie(0x10768c,0,-.014,0,.042,.007,.19),
      tie(0xd6c6a9,0,-.009,0,.038,.006,-.14),tie(lapis,0,-.005,0,.033,.007,-.15),
      ...turn([diamond(gold,0,-.017,0,.019,.009),diamond(cyan,0,-.017,.006,.009,.006)],.051,0,pi/2));
    p.push(face(cyan,[[-.037,-.009],[-.053,-.024],[-.083,-.113],[-.052,-.095]],-.019,.023));
  }
  return merge(p);
}
export function crests(scene,Inst){
  const batches=new Map();
  const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.52});
  const fit=new T.Matrix4(),size=new T.Vector3();
  function put(house,frame){
    if(!house || !HOUSES[house]?.kind)return;
    if(!batches.has(house))batches.set(house,new Inst(scene,crest(house),mat,16,{cast:true,receive:true}));
    const b=batches.get(house);
    const scale=house==='seljuk'?.88:house==='samanid'?.81:.86;
    fit.copy(frame).scale(size.setScalar(scale));
    // Seat the bottom braid around the lowest edge of the metal cap.
    const inset=house==='seljuk'?.029:house==='samanid'?.018:.014;
    const m=fit.elements;
    for(let i=0;i<3;i++)m[12+i]-=m[4+i]*inset;
    const index=b.next();
    fit.toArray(b.M,16*index);
  }
  return {put,begin(){for(const b of batches.values())b.begin();},
    end(){for(const b of batches.values())b.end();},
    get meshes(){return [...batches.values()].map(b=>b.mesh);}};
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

// The hoist stripe follows the player's colour. The field, border and
// geometric emblems identify the dynasty even in an alliance.
function damask(house,stripe,achievement){
  if(achievement)return fabric(campaignStandard(achievement,stripe));
  const c=document.createElement('canvas');c.width=768;c.height=456;
  const g=c.getContext('2d');
  const field={samanid:'#862a23',seljuk:'#0c5148',timurid:'#153c78'}[house];
  g.fillStyle=field;g.fillRect(0,0,c.width,c.height);
  g.fillStyle=stripe;g.fillRect(0,0,85,456);
  g.fillStyle=HOUSES[house].colour;
  for(let i=0;i<2;i++){
    const edge=i?17:9;
    g.strokeStyle=i?'#bb883e':'#f4d582';g.lineWidth=i?3:6;
    g.strokeRect(70+edge,edge,698-edge*2,456-edge*2);
  }
  g.save();
  g.translate(420,228);
  const star=(x,y,n,r,t,colour,spin=0)=>{
    g.beginPath();
    for(let i=0;i<2*n;i++){
      const a=pi*i/n+spin,w=i%2?t:r;
      g.lineTo(x+Math.cos(a)*w,y+Math.sin(a)*w);
    }
    g.closePath();g.fillStyle=colour;g.fill();
  };
  const gild='#f9cf63',cream='#ffedb9';
  for(let i=-6;i<=6;i++)for(const y of [-174,174]){
    star(i*48,y,4,17,7,i%2?gild:cream);
  }
  for(const x of [-275,275])for(let i=-2;i<=2;i++)star(x,i*59,8,18,9,cream,pi/8);
  if(house==='samanid'){
    for(let j=0;j<8;j++){
      g.save();g.rotate(j*pi/4);
      g.fillStyle=j%2?cream:gild;g.beginPath();g.moveTo(-26,-44);
      g.lineTo(-34,-111);g.lineTo(0,-153);g.lineTo(34,-111);g.lineTo(26,-44);
      g.lineTo(0,-61);g.fill();g.restore();
    }
    star(0,0,8,58,40,gild);star(0,0,8,32,14,field);
  }else if(house==='seljuk'){
    star(0,0,8,166,88,gild,pi/8);star(0,0,8,136,68,field,pi/8);
    star(0,0,8,103,71,cream);star(0,0,8,72,48,'#249f8a');star(0,0,8,49,28,gild);
  }else{
    for(const [x,y] of [[0,-75],[-81,63],[81,63]]){
      for(const size of [69,48]){
        g.beginPath();g.fillStyle=size===69?gild:field;g.arc(x,y,size,0,2*pi);g.fill();
      }
      star(x,y,8,31,13,'#6be8da');
    }
  }
  g.restore();
  g.fillStyle='#ffde9922';
  for(let i=0;i<c.width;i+=3)g.fillRect(i,0,1,c.height);
  g.fillStyle='#301b1624';
  for(let i=0;i<c.height;i+=2)g.fillRect(0,i,c.width,1);
  return fabric(c);
}
function fabric(c){
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
  return tex;
}
function standard(house,colour,achievement){
  const cloth=silk(),{cols,rows,points}=cloth;
  const geo=new T.PlaneGeometry(1,1,cols,rows);
  geo.setAttribute('position',new T.BufferAttribute(points,3).setUsage(T.DynamicDrawUsage));
  geo.boundingSphere=new T.Sphere(new T.Vector3(.5,-.4,0),1.42);
  const mat=new T.MeshPhysicalMaterial({
    roughness:.74,metalness:.035,sheen:.46,sheenColor:0xffe6c6,sheenRoughness:.65,
    map:damask(house,colour,achievement),side:T.DoubleSide
  });
  const group=new T.Group(),banner=new T.Mesh(geo,mat);
  const shaft=merge([round(0x57311d,0,-.99,0,.033,2.57,9,.022),
    round(0x855e36,0,-.98,0,.13,.185,8,.106),round(gold,0,-.798,0,.109,.032,8),
    round(0x936331,0,-.766,0,.103,.119,8,.043),round(gold,0,-.654,0,.048,.045,10),
    round(gold,0,1.455,0,.047,.155,9),
    round(gold,0,1.595,0,.068,.142,8,.004),
    round(gold,0,.72,0,.05,.058,9)]);
  const pole=new T.Mesh(shaft,new T.MeshStandardMaterial({vertexColors:true,metalness:.58,roughness:.43}));
  pole.castShadow=banner.castShadow=banner.receiveShadow=true;
  banner.position.set(.017,1.493,0);
  group.add(pole,banner);
  return {group,cloth,banner,achievement,dispose(){
    group.removeFromParent();geo.dispose();shaft.dispose();
    mat.map.dispose();mat.dispose();pole.material.dispose();
  }};
}
export function standards(scene){
  const flags=new Map();
  let world=null;
  function frame(s,dt,cam,low,deck,citadel,flagAt){ // flagAt: the citadel model's own banner spot (render-assets SPECS.arkkeep.standard)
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
        flag=standard(lord.house,s.colors?.[o]||LORD_COLORS[o],achievement);
        flags.set(o,flag);scene.add(flag.group);
        flag.cloth.advance(.1,1,o*1.1);flag.banner.geometry.computeVertexNormals();
      }
      if(keep.ark&&flagAt)flag.group.position.set(x+flagAt[0],flagAt[1]+.94,z+flagAt[2]);
      else flag.group.position.set(x-.46,(keep.ark?citadel:deck)+.94,z-.37);
      flag.group.rotation.y=-.23;
      if(low && (d2>900||cam.dist>50))continue;
      if(flag.cloth.advance(dt,windForce.value,o*1.1)){
        flag.banner.geometry.attributes.position.needsUpdate=true;
        flag.banner.geometry.computeVertexNormals();
      }
    }
  }
  return {frame,get meshes(){return [...flags.values()].map(q=>q.group);}};
}
