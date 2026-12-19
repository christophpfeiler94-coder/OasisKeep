import * as T from 'three';
import { DECK } from '../src/observatory-deck.js';

const PI=Math.PI, turn=PI*2, inclination=PI*39.65/180;
const gold=[0xf1bd62,.81,.285],bronze=[0xc47a35,.79,.34],edge=[0xffdc87,.76,.23];
const blue=[0x132d52,.18,.27],jade=[0x29b5ae,.24,.21],black=[0x251810,.14,.48];
const dark=[0x5e2e1a,.04,.69],paper=[0xf3dcaa,0,.79],red=[0x9c3422,.015,.47];
const wood=[0xffffff,.01,.58,'wood'],page=[0xffffff,0,.76,'page'];
const enamel=[0xffffff,.125,.23,'star'],mosaic=[0xffffff,.14,.25,'tiles'];
const ruler=[0xffffff,.68,.32,'ruler'],ticks=[0xffffff,.35,.29,'ticks'];
const charts={
  star:[0,0,2048,1024],page:[0,1024,1024,768],
  ruler:[1024,1024,1024,160],ticks:[1024,1184,1024,160],
  wood:[1024,1344,1024,448],tiles:[1024,1792,1024,256],
  solid:[428,1850,162,165]
};
const centre=[-.97,.555,.38], ball=[.176,.381,.32];
const polar=[0,Math.sin(inclination),-Math.cos(inclination)];
const tilt=inclination-PI/2;
const up=new T.Vector3(0,1,0);

// Indexed geometry in one draw per moving assembly. Brass, enamel,
// manuscript, wood and stone use different finish values in the same mesh.
function bench(level){
  const positions=[],faces=[],normals=[],uv=[],colours=[],finish=[];
  const rgb=new T.Color(),fine=level===0,near=level<2;
  const N=[64,32,12][level],n=[24,12,6][level];
  function vertex(p,a,b,material){
    const [color,metal,rough,tile='solid']=material;
    const [x,y,w,h]=charts[tile],pad=tile==='star'?1:5;
    positions.push(...p);
    rgb.setHex(color);
    colours.push(rgb.r,rgb.g,rgb.b);
    finish.push(metal,rough);
    // Three extends the unused tip UV of a sphere by half a segment.
    // Keep even those vertices within their chart before UNORM16 packing.
    const u=Math.max(0,Math.min(1,a)),v=Math.max(0,Math.min(1,b));
    uv.push((x+pad+u*(w-2*pad))/2048,(y+pad+v*(h-2*pad))/2048);
  }
  function put(g,m,at,orientation){
    if(orientation){
      if(orientation.isQuaternion)g.applyQuaternion(orientation);
      else g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...orientation)));
    }
    const offset=positions.length/3;
    const {position:p,normal,uv:chart}=g.attributes;
    for(let i=0;i<p.count;i++){
      vertex([p.getX(i)+at[0],p.getY(i)+at[1],p.getZ(i)+at[2]],chart.getX(i),1-chart.getY(i),m);
      normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
    }
    if(g.index)for(const i of g.index.array)faces.push(offset+i);
    else for(let i=0;i<p.count;i++)faces.push(offset+i);
  }
  const box=(m,p,w,h,d,r)=>put(new T.BoxGeometry(w,h,d),m,p,r);
  const post=(m,p,r,h,end=r,count=n)=>put(new T.CylinderGeometry(end,r,h,count),m,p);
  const sphere=(m,p,r,count=n,rot)=>put(new T.SphereGeometry(r,count,Math.max(4,count/2)),m,p,rot);
  const bar=(m,a,b,r,end=r,count=fine?10:6)=>{
    const u=new T.Vector3(...a),v=new T.Vector3(...b),dir=v.clone().sub(u);
    const q=new T.Quaternion().setFromUnitVectors(up,dir.clone().normalize());
    put(new T.CylinderGeometry(end,r,dir.length(),count),m,u.lerp(v,.5).toArray(),q);
  };
  function band(at,r,w,h,rot,m,scale=null,length=turn,count=N){
    // True rectangular rings with individually charted bevels. A scale
    // repeats once per quadrant and the graduation seam is split.
    const inset=fine?Math.min(w,h)*.15:0;
    const i=r-w*.5,o=r+w*.5,b=-h*.5,t=h*.5;
    const cross=fine?[[i,b+inset],[i+inset,b],[o-inset,b],[o,b+inset],
      [o,t-inset],[o-inset,t],[i+inset,t],[i,t-inset]]:[[i,b],[o,b],[o,t],[i,t]];
    const repeats=scale&&length===turn?4:1;
    const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot));
    const pt=(a,[r,y])=>new T.Vector3(Math.sin(a)*r,y,Math.cos(a)*r).applyMatrix4(matrix).add(new T.Vector3(...at)).toArray();
    const sn=(a,dr,dy)=>new T.Vector3(dy*Math.sin(a),-dr,dy*Math.cos(a)).normalize().applyMatrix4(matrix).toArray();
    for(let j=0;j<cross.length;j++){
      const p=cross[j],q=cross[(j+1)%cross.length];
      const dr=q[0]-p[0],dy=q[1]-p[1];
      const top=fine?j===5:j===2,outer=fine?j===3:j===1;
      const paint=scale&&(top||outer)?scale:fine&&j%2===0&&m===gold?edge:m;
      const seg=scale&&paint===scale?repeats:1;
      const parts=Math.max(2,Math.round(count/seg));
      for(let piece=0;piece<seg;piece++){
        for(let l=0;l<=parts;l++){
          const a=length*(piece+l/parts)/seg;
          const normal=sn(a,dr,dy);
          const ix=positions.length/3;
          vertex(pt(a,p),l/parts,0,paint);
          vertex(pt(a,q),l/parts,1,paint);
          normals.push(...normal,...normal);
          if(l>0)faces.push(ix-2,ix,ix-1,ix-1,ix,ix+1);
        }
      }
    }
    if(length<turn)for(const a of [0,length]){
      const ix=positions.length/3;
      const dir=a===0?-1:1;
      const normal=new T.Vector3(Math.cos(a)*dir,0,-Math.sin(a)*dir).applyMatrix4(matrix);
      for(const q of cross){
        vertex(pt(a,q),.5,.5,m);
        normals.push(...normal.toArray());
      }
      for(let j=1;j<cross.length-1;j++){
        if(dir===1)faces.push(ix,ix+j,ix+j+1);
        else faces.push(ix,ix+j+1,ix+j);
      }
    }
  }
  function geometry(pivot=[0,0,0]){
    const g=new T.BufferGeometry();
    for(const [key,data,width] of [['position',positions,3],['normal',normals,3],['color',colours,3],['uv',uv,2],['_finish',finish,2]]){
      g.setAttribute(key,new T.Float32BufferAttribute(data,width));
    }
    g.setIndex(faces);g.translate(-pivot[0],DECK.height-pivot[1],-pivot[2]);
    g.computeBoundingSphere();g.computeBoundingBox();
    return g;
  }
  return {box,post,sphere,band,bar,put,geometry,N,n,near,fine};
}

const around=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
const axis=(p,t)=>around(p,0,t*polar[1],t*polar[2]);
const horizontal=[0,0,0],meridian=[0,0,PI/2];

// Horizon, meridian and polar spindle remain fixed. The equator and
// oblique ecliptic turn around the polar spindle as a single assembly.
function armillary(b,rotor){
  const {post,bar,band,sphere,n,N,near,fine}=b;
  const [x,y,z]=centre;
  const base=(paint,h,r,d,end=r)=>post(paint,[x,h+d*.5,z],r,d,end,n);
  base(dark,.001,.224,.036,.204);
  base(gold,.036,.208,.023);
  base(near?mosaic:blue,.058,.191,.057,.161);
  base(bronze,.115,.161,.087,.082);
  base(gold,.201,.095,.044,.069);
  if(near){
    base(edge,.111,.169,.012);
    base(blue,.176,.119,.022,.104);
  }
  for(let k=0;k<4;k++){
    const a=PI*.25+k*PI*.5,c=Math.cos(a),s=Math.sin(a);
    const foot=[x+.138*c,.081,z+.138*s],shoulder=[x+.335*c,y-.028,z+.335*s];
    const waist=[x+.191*c,.232,z+.191*s];
    if(near){
      bar(bronze,foot,waist,.022,.013);
      bar(gold,waist,shoulder,.013,.008);
      sphere(gold,waist,.022,8);
      sphere(edge,shoulder,.018,8);
    }else bar(gold,foot,shoulder,.015,.013,4);
  }
  band(centre,.35,.052,.034,horizontal,gold,near?ticks:null);
  band(centre,.309,.021,.029,meridian,gold,near?ruler:null);
  if(fine){
    band(around(centre,0,.017,0),.375,.005,.009,horizontal,edge);
    band(around(centre,0,.017,0),.326,.005,.009,horizontal,edge);
    for(let i=0;i<12;i++){
      const a=i*turn/12;
      const p=around(centre,.352*Math.sin(a),.019,.352*Math.cos(a));
      const len=i%3?.006:.012;
      sphere(i%3?edge:jade,p,len,8);
    }
  }
  bar(bronze,axis(centre,-.343),axis(centre,.343),.008);
  for(const s of [-1,1]){
    sphere(gold,axis(centre,s*.309),.023,near?10:6);
    if(near)sphere(jade,axis(centre,s*.342),.015,10);
  }
  rotor.band(centre,.272,.016,.028,[tilt,0,0],edge,near?ruler:null);
  rotor.band(centre,.244,.017,.041,[tilt+.4091,0,0],gold,near?ticks:null);
  rotor.band(centre,.209,.017,.016,[tilt,0,PI/2],gold);
  if(near){
    rotor.band(centre,.191,.014,.014,[tilt+PI/2,0,0],gold);
    for(const s of [-1,1]){
      rotor.band(axis(centre,s*.116),.147,.009,.009,[tilt,0,0],edge,null,turn,N/2);
      rotor.sphere(gold,axis(centre,s*.199),.017,10);
    }
  }
  rotor.sphere(jade,centre,.068,n);
  if(near){
    rotor.band(centre,.069,.004,.008,[tilt,0,0],edge,null,turn,N/2);
    for(const s of [-1,1])rotor.sphere(gold,axis(centre,s*.077),.015,10);
  }
}

function celestialGlobe(b,rotor){
  const {post,bar,band,sphere,fine,near}=b;
  const [x,y,z]=ball;
  post(dark,[x,.017,z],.17,.032,.162);
  if(near)post(gold,[x,.037,z],.161,.011);
  post(blue,[x,.075,z],.155,.066,.132);
  post(gold,[x,.114,z],.139,.018);
  post(bronze,[x,.157,z],.082,.071,.033);
  for(const k of [-1,1]){
    const p=[x+.187*k,y,z];
    bar(bronze,[x+.101*k,.073,z],p,.016,.011);
    sphere(gold,p,.019,near?10:6);
    if(fine)bar(gold,[x+.007*k,.136,z],[x+.151*k,.257,z],.009);
  }
  band(ball,.186,.018,.02,horizontal,gold,near?ruler:null,turn,fine?48:near?24:12);
  band(ball,.169,.011,.014,meridian,edge,null,turn,fine?48:near?24:12);
  bar(gold,axis(ball,-.185),axis(ball,.185),.007);
  if(near)for(const d of [-1,1])sphere(gold,axis(ball,.184*d),.014,8);
  rotor.sphere(enamel,ball,.155,fine?48:near?24:12,[tilt,0,0]);
}

function quadrant({post,box,bar,band,sphere,fine,near}){
  const apex=[-.161,.706,-.807],foot=[-.239,0,-.685];
  box(dark,around(foot,0,.026,0),.32,.052,.295);
  if(near)box(gold,around(foot,0,.057,0),.303,.014,.28);
  box(near?wood:dark,around(foot,0,.079,0),.284,.037,.258);
  for(const s of [-1,1]){
    const head=around(apex,-.057,0,.008);
    bar(bronze,around(foot,s*.117,.081,.083),head,.023,.013);
    if(near)bar(gold,around(foot,s*.117,.081,-.098),head,.018,.009);
  }
  bar(gold,around(apex,-.102,0,0),around(apex,.038,0,0),.021);
  const a=[0,0,-PI/2];
  const pt=(t,r,side=0)=>around(apex,side,-Math.sin(t)*r,Math.cos(t)*r);
  band(apex,.505,.094,.035,a,gold,near?ticks:null,PI/2,fine?36:near?16:6);
  for(const t of [0,PI/2]){
    bar(gold,apex,pt(t,.554),.016);
    if(near)sphere(edge,pt(t,.55),.024,10);
  }
  if(near){
    band(apex,.56,.012,.042,a,edge,null,PI/2,fine?36:16);
    for(const t of [PI/6,PI/3])bar(gold,apex,pt(t,.469),.007);
    band(apex,.286,.018,.025,a,bronze,null,PI/2,fine?24:12);
  }
  bar(red,pt(.68,0,.027),pt(.68,.559,.027),.009,.006);
  sphere(jade,pt(.68,.537,.027),.015,near?10:6);
  sphere(gold,apex,.038,near?14:6);
  if(fine){
    sphere(jade,around(apex,.037,0,0),.018,12);
    for(const z of [.054,.493])box(black,around(apex,0,.024,z),.039,.042,.014);
    post(gold,around(apex,0,-.005,.331),.014,.054);
    bar(black,around(apex,0,-.03,.333),around(apex,0,-.324,.333),.0025);
    post(gold,around(apex,0,-.332,.333),.018,.032,.004);
  }
}

function crossbar({post,box,bar,sphere,near,fine}){
  const u=-1.173,z=-.534;
  box(dark,[u,.021,z],.188,.042,.188,[0,-.17,0]);
  box(near?mosaic:blue,[u,.076,z],.135,.082,.135,[0,-.17,0]);
  post(gold,[u,.129,z],.095,.032,.064,8);
  bar(bronze,[u,.137,z],[u,.953,z],.023,.014);
  bar(gold,[-1.171,.956,-.461],[-1.028,.956,-.994],.017);
  if(near){
    sphere(edge,[-1.171,.956,-.461],.029,10);
    sphere(edge,[-1.028,.956,-.994],.029,10);
  }
  post(gold,[-1.099,1.016,-.728],.034,.118,.004,near?12:6);
  if(fine){
    post(edge,[u,.202,z],.025,.035);
    sphere(jade,[-1.099,1.047,-.728],.034,12);
    for(let i=0;i<5;i++){
      const t=(i+.5)/5;
      box(blue,[-1.125+.12*t,.936,-.5-.448*t],.051,.045,.054,[0,-.26,0]);
    }
  }
}

function manuscript({box,bar,sphere,put,near,fine}){
  const x=-.161,z=.814;
  box(near?wood:dark,[x,.255,z],.464,.038,.397);
  box(dark,[x,.212,z],.423,.05,.353);
  if(near)box(gold,[x,.233,z],.436,.008,.364);
  for(const side of [-1,1])for(const end of [-1,1]){
    const u=x+.179*side,v=z+.145*end;
    box(dark,[u,.102,v],.042,.206,.042);
    if(fine){
      box(gold,[u,.025,v],.048,.023,.048);
      box(bronze,[u,.173,v],.052,.018,.052);
    }
  }
  box(red,[x,.291,z-.022],.409,.027,.311);
  box(paper,[x,.322,z-.022],.391,.037,.298);
  if(near){
    // Gently lift both leaves beside the spine. The UV charts meet at
    // the binding and the chart lines follow the actual curved surface.
    const book=new T.PlaneGeometry(.388,.298,fine?22:8,2);
    book.rotateX(-PI/2);
    const p=book.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=Math.abs(p.getX(i))/.194;
      p.setY(i,.001+.023*Math.sin(PI*Math.sqrt(u))+.002*u);
    }
    book.computeVertexNormals();
    put(book,page,[x,.341,z-.022]);
    box(blue,[x,.307,z-.174],.012,.013,.105);
    if(fine){
      for(const y of [.311,.322,.333])box(bronze,[x,y,z+.127],.39,.0015,.0015);
      bar(black,[x+.139,.282,z+.158],[x-.121,.282,z+.167],.006,.005);
      bar(gold,[x-.12,.282,z+.167],[x-.162,.282,z+.17],.005,.001);
      sphere(gold,[x+.139,.282,z+.158],.007,8);
    }
  }
}

export function instruments(level){
  const frame=bench(level),cage=bench(level),globe=bench(level);
  armillary(frame,cage);
  celestialGlobe(frame,globe);
  quadrant(frame);
  crossbar(frame);
  manuscript(frame);
  const moving=(kit,at)=>{
    const pivot=around(at,0,DECK.height,0);
    return {geo:kit.geometry(pivot),pivot:new T.Vector3(...pivot),axis:new T.Vector3(...polar)};
  };
  return {
    furniture:{geo:frame.geometry(),pivot:new T.Vector3()},
    armillary:moving(cage,centre),
    globe:moving(globe,ball)
  };
}
