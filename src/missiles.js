import * as THREE from 'three';
import { attribute, float, mx_noise_float, positionLocal, vec3 } from 'three/tsl';

// What flies in a fight: the arrow, with a socketed leaf head, an ash shaft bound with sinew, three barred goose vanes and a horn
// nock. Shaped here in code, so there is nothing to load and nothing that can fail to load.
// Arrows point along +X with the tip near the origin. `_make` holds metal, roughness and which grain runs through the part.
const TAU=Math.PI*2,{sin,cos,sqrt,hypot}=Math;
const ASH=[.52,.32,.155],SINEW=[.62,.53,.38],HORN=[.10,.075,.055],STEEL=[.46,.47,.48],EDGE=[.72,.73,.73],SOCKET=[.24,.225,.21];
const GOOSE=[.56,.48,.37],BAR=[.21,.145,.095],QUILL=[.76,.68,.50];

class Shape{
  constructor(){this.p=[];this.n=[];this.c=[];this.m=[];this.i=[];}
  vert(p,n,c,m){const l=hypot(...n)||1;this.p.push(...p);this.n.push(...n.map(v=>v/l));this.c.push(...c);this.m.push(...m);return this.p.length/3-1;}
  // A round bar along x through [x, radius, colour, make] rings
  bar(rings,seg){
    let last=null;
    rings.forEach(([x,r,c,m],k)=>{
      const near=rings[Math.min(k+1,rings.length-1)],past=rings[Math.max(k-1,0)],slope=(near[1]-past[1])/((near[0]-past[0])||1),row=[];
      for(let j=0;j<=seg;j++){const a=TAU*j/seg;row.push(this.vert([x,r*cos(a),r*sin(a)],[-slope,cos(a),sin(a)],c,m));}
      if(last)for(let j=0;j<seg;j++)this.i.push(last[j],row[j+1],row[j],last[j],last[j+1],row[j+1]);
      last=row;
    });
  }
  // A thin plate seen from both sides: corners counter-clockwise about n, a colour each
  plate(pts,n,cols,m,gap=.0004){
    for(const s of [1,-1]){
      const q=pts.map((p,k)=>this.vert(p.map((v,a)=>v+n[a]*gap*s),n.map(v=>v*s),cols[k],m));
      for(let k=2;k<q.length;k++)this.i.push(...(s>0?[q[0],q[k-1],q[k]]:[q[0],q[k],q[k-1]]));
    }
  }
  done(){
    const g=new THREE.BufferGeometry();
    for(const [k,v,z] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['_make',this.m,3]])g.setAttribute(k,new THREE.Float32BufferAttribute(v,z));
    g.setIndex(this.i);g.computeBoundingSphere();g.computeBoundingBox();return g;
  }
}
export function arrowShape(far=false){
  const s=new Shape(),wood=[0,.62,1],tie=[0,.8,2],horn=[0,.38,0],steel=[1,.34,3],vane=[0,.86,4],r=.0068;
  if(far){
    s.bar([[-.455,r*1.5,ASH,wood],[-.03,r*1.5,ASH,wood]],3);
    s.plate([[-.045,-.016,0],[.035,0,0],[-.045,.016,0]],[0,0,1],[STEEL,EDGE,STEEL],steel);
  }else{
    s.bar([[-.449,r*.92,ASH,wood],[-.25,r,ASH,wood],[-.06,r*.94,ASH,wood]],7);
    s.bar([[-.466,.001,HORN,horn],[-.466,r*1.2,HORN,horn],[-.447,r*1.15,HORN,horn],[-.440,r*.95,HORN,horn]],7);
    for(const x of [-.436,-.332])s.bar([[x,r*.98,SINEW,tie],[x+.002,r*1.22,SINEW,tie],[x+.013,r*1.22,SINEW,tie],[x+.015,r*.98,SINEW,tie]],7);
    s.bar([[-.078,r*.98,SINEW,tie],[-.076,r*1.2,SINEW,tie],[-.062,r*1.2,SINEW,tie],[-.060,r*1.1,SOCKET,steel],[-.036,r*1.0,SOCKET,steel],[-.024,r*.7,STEEL,steel]],7);
    // leaf blade: a ridge down each face, ground edges
    const L=[[-.032,.005,.0045],[-.016,.0165,.004],[.004,.0135,.0032],[.036,0,0]];
    for(let k=0;k<3;k++)for(const y of [1,-1])for(const z of [1,-1]){
      const [x0,w0,t0]=L[k],[x1,w1,t1]=L[k+1],n=[.12,y*.32,z],a=s.vert([x0,0,z*t0],n,STEEL,steel),b=s.vert([x0,y*w0,0],n,EDGE,steel),c=s.vert([x1,y*w1,0],n,EDGE,steel);
      const turn=y*z>0;
      if(t1){const d=s.vert([x1,0,z*t1],n,STEEL,steel);s.i.push(...(turn?[a,d,c,a,c,b]:[a,c,d,a,b,c]));}
      else s.i.push(...(turn?[a,c,b]:[a,b,c]));
    }
  }
  // Three vanes: low at the front, a high back swept toward the nock, barred like a goose feather
  const steps=far?1:7,x0=-.436,x1=-.322,high=far?.026:.0225;
  for(let v=0;v<3;v++){
    const a=TAU*v/3+Math.PI/2,o=[0,cos(a),sin(a)],n=[0,-sin(a),cos(a)],rise=t=>high*(far?1:sqrt(Math.max(0,1-((t-.18)/.86)**2))*.96+.03);
    const at=(t,h)=>[x0+(x1-x0)*t-h*.35,...[1,2].map(k=>o[k]*(r*.8+h))];
    for(let k=0;k<steps;k++){
      const t0=k/steps,t1=(k+1)/steps,dark=k%2?BAR:GOOSE,edge=dark.map(q=>q*.88);
      if(far)s.plate([at(0,0),at(1,0),at(.75,high*.7),at(.05,high)],n,[GOOSE,BAR,GOOSE,GOOSE],vane);
      else{
        s.plate([at(t0,0),at(t1,0),at(t1,.0028),at(t0,.0028)],n,[QUILL,QUILL,QUILL,QUILL],vane);
        s.plate([at(t0,.0028),at(t1,.0028),at(t1,rise(t1)),at(t0,rise(t0))],n,[dark,dark,edge,edge],vane);
      }
    }
  }
  return s.done();
}
// Fine grain along the ash, turns of sinew, barbs on the vanes, tarnish on the steel.
export function missileMaterial(){
  const mat=new THREE.MeshStandardNodeMaterial({vertexColors:false}),paint=attribute('color','vec3'),make=attribute('_make','vec3'),P=positionLocal,is=k=>float(1).sub(make.z.sub(k).abs().mul(2).clamp(0,1));
  let light=float(1),rough=make.y;
  const grain=mx_noise_float(vec3(P.x.mul(26),P.y.mul(620),P.z.mul(620))),dirt=mx_noise_float(P.mul(vec3(34,90,90)));
  const turns=P.x.mul(TAU/.0032).sin(),barb=P.x.add(P.y.abs().add(P.z.abs()).mul(.62)).mul(TAU/.0042).sin(),spot=mx_noise_float(P.mul(210)).sub(.25).clamp(0,1);
  light=light.add(is(1).mul(grain.mul(.2).add(dirt.mul(.16)))).add(is(2).mul(turns.mul(.22))).add(is(4).mul(barb.mul(.12))).sub(is(3).mul(spot.mul(.55)));
  rough=rough.add(is(3).mul(spot.mul(.5)));
  mat.colorNode=paint.mul(light);mat.roughnessNode=rough.clamp(.2,1);mat.metalnessNode=make.x.mul(.45);
  return mat;
}
