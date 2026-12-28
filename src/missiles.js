import * as THREE from 'three';
import { attribute, float, mx_noise_float, positionLocal, vec3 } from 'three/tsl';
import { gearTag, WATERED } from './forge.js';
import { finishes, finishId } from './surface-library.js';

// What flies in a fight: the arrow, with a socketed head, a shaft bound with sinew, three vanes and a horn nock, and the short bolt
// of the crossbow. Shaped here in code, so there is nothing to load and nothing that can fail to load.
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
const METAL=finishId(finishes.steel),GRAIN={[METAL]:3,[WATERED]:3,[finishId(finishes.timber)]:1,[finishId(finishes.rope)]:2,[finishId(finishes.cotton)]:4};
const BOLT=.193,SIZE=BOLT/.284; // how long a bolt flies: a third longer than it lies on the bow, so that the eye can catch it
const linear=h=>[16,8,0].map(k=>{const v=(h>>k&255)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
const CORNEL=linear(0x74492c),EBONY=linear(0x2f2620),IRON=[.15,.145,.14],GOLD=linear(0xf1bd62),SILK=linear(0x8a1a2b),HIDE=linear(0x7a5532),CHAR=[.018,.013,.01],COAL=[.42,.075,.012];
const SWAN=linear(0xe9e4d6),RAVEN=linear(0x23262b),SAFFRON=linear(0xb58a45);
// What the fletcher has learned, level by level, as the archers hold it (tools/arsenal.mjs): bodkins on barred goose, barbed heads
// on white and black, three blades with gold at the root on crimson and gold.
const MAKES=[{head:'leaf',wood:ASH,tie:SINEW,vanes:[GOOSE,BAR],reach:.036},{head:'bodkin',wood:ASH,tie:SINEW,vanes:[GOOSE,BAR],reach:.044},
  {head:'barbed',wood:CORNEL,tie:SINEW,vanes:[SWAN,SWAN,RAVEN],reach:.044},{head:'three',wood:EBONY,tie:SILK,vanes:[SILK,SILK,SAFFRON],reach:.046}];
// far: a few plates for high up. level: 0 to 3 as above. bolt: a crossbow's, short and stout. tow: bound with pitch-soaked tow behind the head.
export function arrowShape(far=false,level=0,bolt=false,tow=false){
  const s=new Shape(),{head,wood:hue,tie:thread,vanes}=MAKES[level],wood=[0,.62,1],tie=[0,.8,2],horn=[0,.38,0],steel=[1,.34,3],vane=[0,.86,4],r=bolt?.0082:.0068,tail=bolt?-.3:-.449;
  if(far){
    s.bar([[tail-.006,r*1.5,hue,wood],[-.03,r*1.5,hue,wood]],3);
    const wide=head==='bodkin'?.009:.016,back=head==='barbed'?-.056:-.045;
    s.plate([[back,-wide,0],[MAKES[level].reach,0,0],[back,wide,0]],[0,0,1],[STEEL,EDGE,STEEL],steel);
    if(tow)s.bar([[-.17,.004,CHAR,tie],[-.13,.017,COAL,tie],[-.09,.005,CHAR,tie]],3);
  }else{
    s.bar([[tail,r*.92,hue,wood],[-.25,r,hue,wood],[-.06,r*.94,hue,wood]],7);
    s.bar([[tail-.017,.001,HORN,horn],[tail-.017,r*1.2,HORN,horn],[tail+.002,r*1.15,HORN,horn],[tail+.009,r*.95,HORN,horn]],7);
    for(const x of [tail+.013,tail+.117])s.bar([[x,r*.98,thread,tie],[x+.002,r*1.22,thread,tie],[x+.013,r*1.22,thread,tie],[x+.015,r*.98,thread,tie]],7);
    s.bar([[-.078,r*.98,thread,tie],[-.076,r*1.2,thread,tie],[-.062,r*1.2,thread,tie],[-.060,r*1.1,SOCKET,steel],[-.036,r*1.0,SOCKET,steel],[-.024,r*.7,STEEL,steel]],7);
    HEADS[head](s,steel);
    if(tow){ // turns of tow, black with pitch, still red in the folds
      const rows=[];for(let k=0;k<=9;k++){const t=k/9;rows.push([-.155+t*.068,.0062+.0105*sin(Math.PI*t)**.7*(k%2?1.12:.93),k>1&&k<8&&k%3===0?COAL:CHAR,tie]);}
      s.bar(rows,8);
    }
  }
  // The vanes: low at the front, a high back swept toward the nock, barred like a goose feather. A bolt has two, of hide.
  const steps=far?1:7,x0=tail+.013,x1=x0+(bolt?.085:.114),high=(far?.026:.0225)*(bolt?.72:1),many=bolt?2:3,paint=bolt&&level<3?[HIDE]:vanes;
  for(let v=0;v<many;v++){
    const a=TAU*v/many+(bolt?0:Math.PI/2),o=[0,cos(a),sin(a)],n=[0,-sin(a),cos(a)],rise=t=>high*(far?1:sqrt(Math.max(0,1-((t-.18)/.86)**2))*.96+.03);
    const at=(t,h)=>[x0+(x1-x0)*t-h*.35,...[1,2].map(k=>o[k]*(r*.8+h))];
    for(let k=0;k<steps;k++){
      const t0=k/steps,t1=(k+1)/steps,dark=paint[k%paint.length],edge=dark.map(q=>q*.88),last=paint[paint.length-1];
      if(far)s.plate([at(0,0),at(1,0),at(.75,high*.7),at(.05,high)],n,[paint[0],last,paint[0],paint[0]],vane);
      else{
        const q=level>2?SAFFRON:QUILL;
        s.plate([at(t0,0),at(t1,0),at(t1,.0028),at(t0,.0028)],n,[q,q,q,q],vane);
        s.plate([at(t0,.0028),at(t1,.0028),at(t1,rise(t1)),at(t0,rise(t0))],n,[dark,dark,edge,edge],vane);
      }
    }
  }
  const g=s.done();if(!bolt)return g;
  g.scale(...Array(3).fill(far?.7:BOLT/.346));g.computeBoundingSphere();g.computeBoundingBox();return g;
}
// A bolt out of the armoury (tools/arsenal.mjs: its tail at the origin, its head along +Y), turned to fly and told in the terms of this
// material: the same bolt the crossbowman lays in the groove.
export function gearShape(gear){
  const {position:p,normal:n,_wcol:w}=gear.attributes,count=p.count,at=new Float32Array(count*3),turn=new Float32Array(count*3),hue=new Float32Array(count*3),make=new Float32Array(count*3);
  let tip=0;for(let i=0;i<count;i++)tip=Math.max(tip,p.getY(i));
  for(let i=0;i<count;i++){
    const code=w.getW(i)-gearTag,id=Math.floor(code)%32,rough=(code-Math.floor(code)-.125)/.75;
    at.set([(p.getY(i)-tip)*SIZE+.018,p.getZ(i)*SIZE,p.getX(i)*SIZE],i*3);turn.set([n.getY(i),n.getZ(i),n.getX(i)],i*3);
    hue.set([w.getX(i),w.getY(i),w.getZ(i)],i*3);make.set([id===METAL||id===WATERED?1:0,rough,GRAIN[id]??0],i*3);
  }
  const g=new THREE.BufferGeometry();
  for(const [k,v] of [['position',at],['normal',turn],['color',hue],['_make',make]])g.setAttribute(k,new THREE.BufferAttribute(v,3));
  g.setIndex(gear.index);g.computeBoundingSphere();g.computeBoundingBox();return g;
}
// A corner list turned the right way out: the faces of a head look away from its axis.
function facet(s,p,cols,m){
  const [a,b,c]=p,u=b.map((v,k)=>v-a[k]),w=c.map((v,k)=>v-a[k]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
  const out=n[1]*(a[1]+b[1]+c[1])+n[2]*(a[2]+b[2]+c[2])>=0,q=p.map((v,k)=>s.vert(v,out?n:n.map(e=>-e),cols[k],m));
  for(let k=2;k<q.length;k++)s.i.push(...(out?[q[0],q[k-1],q[k]]:[q[0],q[k],q[k-1]]));
}
const HEADS={
  leaf(s,steel){ // a ridge down each face, ground edges
    const L=[[-.032,.005,.0045],[-.016,.0165,.004],[.004,.0135,.0032],[.036,0,0]];
    for(let k=0;k<3;k++)for(const y of [1,-1])for(const z of [1,-1]){
      const [x0,w0,t0]=L[k],[x1,w1,t1]=L[k+1],n=[.12,y*.32,z],a=s.vert([x0,0,z*t0],n,STEEL,steel),b=s.vert([x0,y*w0,0],n,EDGE,steel),c=s.vert([x1,y*w1,0],n,EDGE,steel);
      const turn=y*z>0;
      if(t1){const d=s.vert([x1,0,z*t1],n,STEEL,steel);s.i.push(...(turn?[a,d,c,a,c,b]:[a,c,d,a,b,c]));}
      else s.i.push(...(turn?[a,c,b]:[a,b,c]));
    }
  },
  bodkin(s,steel){ // a square spike, thickest behind its middle
    const B=[[-.037,.0042],[-.023,.0082],[-.006,.0068],[.044,.0003]];
    for(let k=0;k<3;k++)for(let j=0;j<4;j++){
      const p=(i,j)=>[B[i][0],B[i][1]*cos(TAU*j/4),B[i][1]*sin(TAU*j/4)];
      facet(s,[p(k,j),p(k+1,j),p(k+1,j+1),p(k,j+1)],j%2?[STEEL,STEEL,EDGE,EDGE]:[EDGE,EDGE,STEEL,STEEL],steel);
    }
  },
  barbed(s,steel){ // two long barbs that point back
    for(const y of [1,-1])for(const z of [1,-1]){
      const p=[[-.028,0,.005],[-.05,y*.0235,.0003],[-.004,y*.0142,.0012],[.044,0,.0002],[-.027,y*.0092,.0032]].map(([a,b,c])=>[a,b,c*z]);
      facet(s,[p[0],p[4],p[2]],[STEEL,STEEL,STEEL],steel);facet(s,[p[4],p[1],p[2]],[EDGE,EDGE,EDGE],steel);facet(s,[p[0],p[2],p[3]],[STEEL,EDGE,EDGE],steel);
    }
  },
  three(s,steel){ // three wings about a needle, gilt at the root
    s.bar([[-.04,.0062,IRON,steel],[-.02,.005,STEEL,steel],[.034,.0032,STEEL,steel],[.046,.0002,EDGE,steel]],6);
    for(const x of [-.058,-.04])s.bar([[x-.002,.0066,GOLD,steel],[x,.0086,GOLD,steel],[x+.002,.0066,GOLD,steel]],7);
    for(let v=0;v<3;v++){
      const a=TAU*v/3+.3,o=[cos(a),sin(a)],n=[0,-sin(a),cos(a)],p=(x,h)=>[x,o[0]*h,o[1]*h];
      s.plate([p(-.042,.003),p(-.012,.003),p(-.012,.0155),p(-.029,.0175)],n,[GOLD,GOLD,GOLD,GOLD],steel,.0009);
      s.plate([p(-.012,.003),p(.042,.0012),p(-.012,.0155)],n,[STEEL,EDGE,STEEL],steel,.0009);
      s.plate([p(-.012,.0155),p(.042,.0012),p(-.026,.0196),p(-.029,.0175)],n,[EDGE,EDGE,EDGE,EDGE],steel,.0005);
    }
  }
};
// Every kind of arrow in the air or standing somewhere: a batch for each shape, made when the first of its kind is loosed.
export const missileLook=(level,bolt=false,tow=false)=>Math.max(0,Math.min(3,level|0))+(bolt?4:0)+(tow?8:0);
// batch(geometry, material, far): an instanced mesh with begin, next, M and end. gear(name): a piece of the armoury, once it is there.
export function createMissiles(batch,gear=()=>null){
  const mat=missileMaterial(),near=[],far=[];let set=far;
  const of=look=>{
    if(set[look])return set[look];
    const own=set===near&&look&4&&look&3&&gear('bolt'+(look&3));
    if(set===near&&look&4&&look&3&&!own)return of(look&12);                                  // the plain bolt until the armoury has arrived
    const q=set[look]=batch(own?gearShape(own):arrowShape(set===far,look&3,!!(look&4),!!(look&8)),mat,set===far);q.begin();return q;
  };
  return {
    begin(close){set=close?near:far;for(const list of [near,far])for(const q of list)q?.begin();},
    // x, y, z: where its head is; t: the way it flies
    put(look,x,y,z,tx,ty,tz){
      let sx=-tz,sz=tx;const l=hypot(sx,sz)||1;sx/=l;sz/=l;                                  // side = tangent x up, up' = side x tangent
      const q=of(look),o=q.next()*16,M=q.M;
      M[o]=tx;M[o+1]=ty;M[o+2]=tz;M[o+3]=0;M[o+4]=-sz*ty;M[o+5]=sz*tx-sx*tz;M[o+6]=sx*ty;M[o+7]=0;
      M[o+8]=sx;M[o+9]=0;M[o+10]=sz;M[o+11]=0;M[o+12]=x;M[o+13]=y;M[o+14]=z;M[o+15]=1;
    },
    end(){for(const list of [near,far])for(const q of list)q?.end();},
    get batches(){return [...near,...far].filter(Boolean);}
  };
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
