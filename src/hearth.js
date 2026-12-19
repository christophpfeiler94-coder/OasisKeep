// A fieldstone hearth, split logs and cinders, in one batch per view.
// Three UV charts use the rock, bark and cut-grain channels of one tile.
import * as T from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, texture, uv, vec3, vec4, float, mix, smoothstep } from 'three/tsl';
import { microNormal } from './building-detail.js';

function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
export function charcoal(n=256) {
  const rand=random(233);
  const bytes=new Uint8Array(n*n*4),tau=Math.PI*2;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const a=x*tau/n,b=y*tau/n,r=Math.hypot(a-Math.PI,b-Math.PI);
    const grain=rand()-.5;
    const seam=8*a+Math.sin(b*3+a)*.91+.5*Math.sin(b*7-a*3)+grain*.9;
    const crust=Math.cos(seam*3)*.22+Math.sin(7*seam+2*b)*.097;
    const chip=Math.sin(9*a+Math.sin(10*b))*Math.cos(14*b+.45*Math.sin(7*a));
    bytes.set([
      122+grain*101+chip*39+Math.cos(7*a-19*b)*21,
      118+grain*61+crust*213+Math.sin(seam)*18,
      136+grain*72+Math.sin(33*r+3*chip+Math.sin(5*a+3*b))*38+12*chip,
      255
    ],(x+y*n)*4);
  }
  return bytes;
}
export function hearthModel(lite=false){
  const rand=random(123),parts=[],tau=Math.PI*2;
  const stone=(x,y,z,sx,sy,sz,a,col,glow=0,level=0)=>{
    const g=new T.IcosahedronGeometry(1,level),p=g.attributes.position;
    const power=v=>Math.sign(v)*Math.pow(Math.abs(v),.74);
    const seed=x*73+z*28;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),w=p.getZ(i);
      const r=1+.101*Math.sin(u*5.2+w*3.1+seed)*Math.cos(v*6.2+seed);
      p.setXYZ(i,power(u)*sx*r,power(v)*sy*r,power(w)*sz*r);
    }
    g.computeVertexNormals();
    for(let i=0;i<p.count;i++){
      const n=g.attributes.normal;
      const v=new T.Vector3(p.getX(i)/sx,p.getY(i)/sy,p.getZ(i)/sz).normalize();
      v.lerp(new T.Vector3().fromBufferAttribute(n,i),.54).normalize();
      n.setXYZ(i,v.x,v.y,v.z);
    }
    g.rotateY(-a).translate(x,y,z);
    paint(g,col,glow,false);
  };
  function paint(g,col,glow,wood){
    const p=g.attributes.position,c=new T.Color(col);
    const base=[],grain=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),h=p.getY(i),r=Math.hypot(x,z);
      const shade=Math.min(1,.34+Math.max(0,h)*6)*(.89+.11*Math.cos(21*x-47*z));
      const end=wood&&i>=wood;
      const burn=wood?Math.max(0,1-r*6):glow;
      const val=shade*(end?1.67:1)*(1-.8*burn);
      base.push(c.r*val,c.g*val,c.b*val);
      grain.push(wood?(end?2:1):0,burn);
    }
    g.setAttribute('_base',new T.Float32BufferAttribute(base,3));
    g.setAttribute('_grain',new T.Float32BufferAttribute(grain,2));
    parts.push(g);
  }
  for(let i=0;i<15;i++){
    const a=tau*i/15+.038*(rand()-.5),r=.344+.019*(rand()-.5);
    stone(Math.cos(a)*r,.031,Math.sin(a)*r,.076+.026*rand(),.053+.04*rand(),.073+.01*rand(),
      a+.45*(rand()-.5),[0xad8d70,0x92725a,0x8e8071,0x827468,0xb19879][i%5],0,lite?0:2);
  }
  for(let i=0;i<6;i++){
    const a=i/6*tau+.11;
    const radius=.035+rand()*.015,len=.27+rand()*.07;
    const log=new T.CylinderGeometry(radius,radius*.92,len,lite?7:22,lite?1:6).toNonIndexed();
    const p=log.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const r=.97+.094*Math.sin(Math.atan2(z,x)*8+2*a+y*4)+.034*Math.cos(53*y+a+z);
      p.setXYZ(i,x*r,y+.007*Math.cos(180*x+70*z),z*r);
    }
    log.rotateZ(Math.PI*.5-.42).translate(.106,.122+.007*(i%2),0).rotateY(a);
    paint(log,0x734229,0,log.groups[0].count);
  }
  // An uneven layer of hot ash, small coal fragments and stone chips.
  stone(0,.001,0,.313,.033,.316,0,0x4c3b32,.16,lite?0:2);
  if(!lite)for(let i=0;i<119;i++){
    const a=rand()*tau,r=i<89?Math.sqrt(rand())*.284:.421+rand()*.072;
    const w=i<89?.017+.026*rand():.006+.012*rand();
    stone(r*Math.cos(a),r>.3?.005:.023,r*Math.sin(a),w*1.3,w,w,a,
      r>.3?0x92735c:0x362b26,r>.3?0:rand()**2*.82);
  }
  const geo=mergeGeometries(parts,false);
  geo.computeBoundingBox();geo.computeBoundingSphere();
  return geo;
}
export function hearth(){
  const grain=new T.DataTexture(charcoal(),256,256,T.RGBAFormat);
  grain.generateMipmaps=true;grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter;
  grain.anisotropy=4;grain.needsUpdate=true;
  const mat=new T.MeshStandardNodeMaterial({roughness:.87});
  const base=attribute('_base','vec3'),g=attribute('_grain','vec2'),data=texture(grain,uv());
  const h=mix(mix(data.r,data.g,smoothstep(.35,.8,g.x)),data.b,smoothstep(1.35,1.8,g.x));
  mat.colorNode=vec4(base.mul(h.mul(1.46).add(.31)),1);
  mat.normalNode=microNormal(h,.00052);
  mat.emissiveNode=vec3(2.24,.249,.016).mul(g.y).mul(mix(float(.09),float(1),smoothstep(.42,.64,h)));
  const high=hearthModel(),low=hearthModel(true);
  const mesh=new T.Mesh(low,mat);
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.name='Fieldstones, logs and coals';
  return {mesh,level(close){mesh.geometry=close?high:low;}};
}
