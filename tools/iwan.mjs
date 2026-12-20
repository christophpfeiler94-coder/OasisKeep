// Common brick, mosaic and carved timber work. Local +Z faces the street.
// An iwan is a vaulted hall open at one side. Model the opening rather
// than painting a dark arch over the wall, so light reaches the recess.
import { finish,dark,panel,crest,rectangle,tau,pi,sample } from './meshcraft.mjs';
import { chart } from './faience.mjs';
import { brass,bronze,cedar,honey } from './market.mjs';

export const brick=finish(0xd19a61,'ashlar',.92,.84);
export const clay=finish(0xcd904f,'adobe',.68,.78);
export const plaster=finish(0xe4b67c,'adobe',.72,.81);
export const limestone=finish(0xdfbc8f,'limestone',.61);
export const floor=finish(0xc8a27a,'sandstone',.72,.84);
export const coping=finish(0xf0d4a3,'limestone',.51,.7);
export const stone=finish(0xad7951,'sandstone',.57,.79);
export const blue=finish(0x134471,'faience',.52,.34);
export const teal=finish(0x189199,'faience',.53,.29);
export const ink=finish(0x152840,'limestone',.34,.71);
export const shade=finish(0x321f19,'timber',.53,.74);
export const wood=finish(0x85451d,'oak',.54,.71);
export const silk=finish(0xaf3723,'brocade',.49,.72);
export const gate=panel(chart.gate),carved=panel(chart.door,.45,0);
export const screen=panel(chart.screen,.49,0),mosaic=panel(chart.vault);
export const braid=panel(chart.braid),vine=panel(chart.vine),rosette=panel(chart.rose);
export const tile=panel(chart.dome,.28,0),scroll=panel(chart.scroll);
export const banner=crest(panel(chart.banner,.72,0)),rug=panel(chart.rug,.83,0);

export function tablet(g,x,y,z,w,h,m,n=1,rows=1){
  for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
    const u=x-w/2+w*i/n,v=y+h*j/rows,a=w/n,b=h/rows;
    g.patch([u,v,z],[u+a,v,z],[u+a,v+b,z],[u,v+b,z],m,m.chart?rectangle(1,1):null);
  }
}
export function paving(g,x,y,z,w,d,m=floor,spacing=.39){
  if(g.fine){
    const n=Math.max(1,Math.round(w/spacing)),h=Math.max(1,Math.round(d/spacing));
    g.block([x,y-.025,z],[w,.035,d],dark(m,.63));
    for(let i=0;i<n;i++)for(let j=0;j<h;j++){
      const uv=rectangle(w/n,d/h,g.rand()*.7,g.rand()*.7);
      const x0=x+w*(i/n-.5),z0=z+d*(j/h-.5);
      const p=rectangle(w/n-.007,d/h-.007,x0+.0035,z0+.0035);
      const tint=dark(m,.92+.15*g.rand());
      const a=p.map(([u,v])=>[u,y,v]);
      g.face(a,tint,uv,true);
      // The short chamfer at each joint catches raking light at noon.
      for(let k=0;k<4;k++){
        const b=a[(k+1)%4],q=a[k],down=[0,0,0];
        down[k%2?0:2]=(k===0||k===3?-.0034:.0034);
        const point=r=>[r[0]+down[0],y-.008,r[2]+down[2]];
        g.patch(b,q,point(q),point(b),tint,null,true);
      }
    }
  }else{
    g.block([x,y-.02,z],[w,.04,d],m);
  }
}
// A ribbon on a round drum. Each repeat owns its two UV seam vertices.
export function drum(g,r,y,h,m,n,repeat,top=r,angle=0){
  const count=Math.max(1,Math.round(n/repeat));
  for(let k=0;k<repeat;k++){
    g.turn([0,0,0],[[r,y],[top,y+h]],count,m,{
      angle:angle+tau*k/repeat,range:tau/repeat,uv:(u,k)=>[u,k]
    });
  }
}
export function finial(g,y,r){
  const n=g.count(12,7,5);
  g.transform([0,y,0],null,r,()=>{
    const profile=g.mid?[[1,0],[.84,.32],[.42,.54],[.37,.91],[.69,1.31],[.75,1.64],[.44,2.1],
      [.215,2.3],[.2,2.97],[.4,3.21],[.2,3.47],[0,4.54]]:[[1,0],[.46,1.81],[0,4.4]];
    g.turn([0,0,0],profile,n,brass,{smooth:true,close:true});
  });
}

// Pointed vault in the same coordinates as the vector gate in bake-faience.
// For the large gate the cusp is at (768,510), spring at (+/-530,1112).
export function vaultCurve(t,r,start,end){
  return [r*(t*t+2*(470/530)*t*(1-t)),end-(end-start)*(t*t+2*(239/602)*t*(1-t))];
}
function chartFace(g,vertices,m,w,h,flip=false,light=1){
  const uv=m.chart?vertices.map(([x,y])=>[x/w+.5,y/h]):vertices.map(([x,y])=>[x,y]);
  g.face(vertices,m,uv,flip,light);
}
// A solid arch, two reveals and a back face. For through doors the
// reverse face is also finished. For rooms the back wall closes the recess.
export function vault(g,w,h,d,options={}){
  const {mat=brick,front=mat,soffit=dark(plaster,.81),radius=w*530/1536,
    start=h*(1-1112/1536),end=h*(1-510/1536),back=dark(mat,.69),
    through=false,steps=g.count(10,6,3),reverse=mat,trim=null,edging=.015}=options;
  const r=radius;
  const xy=t=>vaultCurve(t,r,start,end);
  const mid=(t,z,s)=>{const [x,y]=xy(t);return [s*x,y,z];};
  const draw=(face,m,s,z=0)=>chartFace(g,face.map(([x,y])=>[x*s,y,z]),m,w,h,s*(z<0?-1:1)<0);
  for(const s of [-1,1]){
    for(const z of through?[0,-d]:[0]){
      const m=z<0?reverse:front;
      draw([[r,0],[w/2,0],[w/2,h],[r,h]],m,s,z);
      for(let k=0;k<steps;k++){
        const A=xy(k/steps),B=xy((k+1)/steps);
        draw([A,B,[B[0],h],[A[0],h]],m,s,z);
      }
    }
    const a=s*w/2,b=s*r;
    g.patch([a,0,0],[a,0,-d],[a,h,-d],[a,h,0],mat,null,s<0);
    g.patch([b,0,0],[a,0,0],[a,0,-d],[b,0,-d],mat,null,s>0);
    g.patch([b,0,0],[b,0,-d],[b,start,-d],[b,start,0],soffit,soffit.chart?rectangle(1,1):null,s>0);
    for(let k=0;k<steps;k++){
      const t=k/steps,u=(k+1)/steps;
      const A=mid(t,0,s),B=mid(u,0,s),C=mid(u,-d,s),D=mid(t,-d,s);
      g.patch(A,B,C,D,soffit,soffit.chart?rectangle(1/steps,1,t,0):null,s>0);
      if(trim){
        const edge=v=>[v[0]*(r+edging)/r,v[1]+(v[1]-start)*edging/(end-start),.004];
        const p=A.slice(),q=B.slice();p[2]=q[2]=.004;
        g.patch(p,q,edge(B),edge(A),Array.isArray(trim)?trim[k%trim.length]:trim,null,s<0);
      }
    }
    if(trim)g.block([s*(r+edging*.5),start*.5,.002],[edging,start,.008],Array.isArray(trim)?trim[0]:trim);
  }
  g.patch([-w/2,h,0],[w/2,h,0],[w/2,h,-d],[-w/2,h,-d],mat);
  if(!through){
    // Put the closure just inside the throat. Its outer face is masonry.
    tablet(g,0,0,-d+.0008,w,h,back);
    g.patch([w/2,0,-d],[-w/2,0,-d],[-w/2,h,-d],[w/2,h,-d],mat);
  }
}
export function door(g,w,h,{face=carved,frame=wood,knobs=true}={}){
  tablet(g,0,0,.001,w,h,face);
  if(g.mid){
    const b=g.fine?w*.004:0;
    for(const s of [-1,1])g.block([s*w*.49,h*.5,.001],[w*.06,h*1.03,w*.067],frame,b);
    g.block([0,h,.001],[w*1.075,w*.054,w*.078],frame,b);
    if(g.fine&&knobs){
      g.block([0,h*.5,.007],[w*.008,h,.012],shade);
      for(const s of [-1,1]){
        const x=s*w*.086;
        g.post([x,h*.52,0],[x,h*.52,w*.04],w*.022,brass,9);
        g.transform([x,h*.46,w*.041],[pi/2,0,0],1,()=>g.ring([0,0,0],w*.064,w*.009,bronze,14,5));
      }
    }
  }
}

// Lobe normals come from both derivatives of the same ribbed surface.
// Each run of ribs owns a complete chart. U wraps only at a valley.
export function dome(g,r,h,{ribs=24,repeats=6,material=tile,mould=.067,cap=true,bulge=.24,segments=0}={}){
  const n=segments||g.count(ribs*5,ribs*2,ribs);
  // Give fired clay several gores. A full-turn U coordinate would shear
  // near the pole and using an average width per row breaks the mortar.
  const runs=material.chart?repeats:Math.max(4,Math.round(n/6));
  const N=Math.max(2,Math.round(n/runs)),K=g.count(17,10,6);
  const lobes=g.mid?mould:0;
  // t spans the profile. Stop the inlay before the last ring to avoid
  // squeezing the whole width of a chart onto the tiny gilded cap.
  const phi=t=>t*1.447;
  const rho=t=>Math.cos(phi(t))*(1+bulge*Math.sin(2*phi(t))*.55);
  const profile=(a,t)=>{
    const y=h*Math.sin(phi(t));
    const radius=r*rho(t)*(1-lobes*.5*(1+Math.cos(a*ribs)));
    return [radius*Math.cos(a),y,-radius*Math.sin(a)];
  };
  const deriv=(a,t)=>{
    const radial=1-lobes*.5*(1+Math.cos(a*ribs)),along=lobes*.5*ribs*Math.sin(a*ribs);
    const y=h*1.447*Math.cos(phi(t)),R=-r*(rho(t+.0001)-rho(t-.0001))*5000*radial;
    return [y*(Math.cos(a)*radial+Math.sin(a)*along),R*radial,y*(-Math.sin(a)*radial+Math.cos(a)*along)];
  };
  for(let l=0;l<runs;l++)for(let k=0;k<K;k++){
    const t=k/K,u=(k+1)/K;
    const paint=u>.921&&material.chart?teal:material;
    let last;
    for(let i=0;i<=N;i++){
      const a=tau*(l+i/N)/runs;
      const row=[t,u].map(v=>{
        const uv=paint.chart?[i/N,v/.921]:
          [r*rho(v)*(i/N-.5)*tau/runs,v*Math.hypot(r,h)];
        return g.vertex(profile(a,v),deriv(a,v),sample(paint,...uv),paint,1-.085*lobes/.066*(1+Math.cos(ribs*a)));
      });
      if(last)g.index.push(last[0],row[0],row[1],last[0],row[1],last[1]);
      last=row;
    }
  }
  for(let i=0;i<N*runs;i++){
    const a=profile(tau*i/(N*runs),1),b=profile(tau*(i+1)/(N*runs),1);
    g.face([a,b,[0,h,0]],material.chart?teal:material);
  }
  if(cap)finial(g,h-.012*r,r*.112);
}

export function stringCourse(g,x,y,z,w,h,m=braid,n=Math.max(1,Math.round(w/(4*h)))){
  g.block([x,y+.5*h,z-.009],[w,.98*h,.021],blue);
  tablet(g,x,y,z+.004,w,h,m,n);
  if(g.mid){
    const t=Math.min(h*.11,.028);
    for(const dy of [0,h])g.block([x,y+dy,z-.001],[w+.003,t,.018],coping);
  }
}
export function sideCourse(g,r,y,h,m=braid,n=8){
  for(let i=0;i<4;i++)g.at([0,y,0],i*pi/2,()=>stringCourse(g,0,0,r,2*r,h,m,n));
}

// A muqarnas transition under the crown of the half-vault. Each course
// overhangs its predecessor and ends in alternating ceramic facets.
export function honeycomb(g,w,h,d){
  const tiers=g.count(4,2,1);
  for(let k=0;k<tiers;k++){
    const n=g.count(17,11,7)-2*k;
    const t=k/tiers,dx=w/n;
    for(let i=0;i<n;i++){
      const u=(i+.5)/n,a=2*Math.abs(u-.5),x=(u-.5)*w;
      const y=h*(.19+.44*t-.22*a*a),z=d*(.42+.45*t-.22*a*a);
      const H=h*(.38+.06*a);
      const A=[x-dx*.546,y+H,z],B=[x+dx*.546,y+H,z],C=[x,y,z+.059*d];
      const D=[x,y+.46*H,z-.108*d],E=[x,y+H,z+.16*d];
      const p=i%2?teal:blue;
      g.face([A,C,E],p);
      g.face([C,B,E],dark(p,.83));
      g.face([A,D,C],coping);
      g.face([D,B,C],brass);
      g.face([B,A,E],p);
      if(g.fine)g.face([[C[0],C[1]-.02,C[2]],[C[0]+dx*.15,C[1]+.06,C[2]+.025],
        [C[0]-dx*.15,C[1]+.06,C[2]+.025]],brass);
    }
  }
}
export function pishtaq(g,w,h,d,{open=false,front=gate,tier=true,side=true,gateDoor=true}={}){
  const r=w*530/1536,start=h*(1-1112/1536);
  const reveal=g.fine?mosaic:teal;
  vault(g,w,h,d,{mat:brick,front,soffit:reveal,through:open,back:dark(scroll,.77),
    reverse:front,steps:g.count(17,10,6)});
  if(side){
    for(const s of [-1,1]){
      g.block([s*(w*.501),h*.5,-d*.5],[w*.045,h,d*1.075],coping,g.fine?.019:0);
      if(g.mid){
        g.block([s*(w*.5),h*.52,.042*d],[w*.019,h*.96,d*.032],teal);
        g.at([s*w*.524,0,-d*.5],s*pi*.5,()=>tablet(g,0,h*.035,0,d*.9,h*.935,scroll,1,Math.max(1,Math.round(h/d))));
      }
      for(const y of [.01,.97])g.block([s*(w*.506),h*y,-d*.5],[w*.069,h*.056,d*1.11],limestone);
    }
  }
  for(const [a,b,c,m] of [[.015,.063,1.083,coping],[.048,.033,1.04,teal],[.072,.026,1.07,limestone]]){
    g.block([0,h*(1+a),-d*.5],[w*c,h*b,d*(a===.048?1.103:1.14)],m,g.fine?.009:0);
  }
  if(g.mid&&side){
    const n=Math.max(4,Math.round(w/.14));
    for(let i=0;i<n;i++)g.block([(i+.5-n*.5)*w/n,h*.996,.053*d],[w/n*.62,h*.04,.12*d],i%2?stone:limestone);
  }
  if(!open){
    if(tier)g.at([0,h*.335,-d+.001],0,()=>honeycomb(g,r*1.91,h*.275,d));
    if(gateDoor)g.at([0,0,-d+.012],0,()=>door(g,w*.273,h*.33));
    for(const s of [-1,1]){
      const x=s*w*.234;
      g.at([x,h*.075,-d+.014],0,()=>tablet(g,0,0,0,w*.1,h*.193,screen));
      if(g.mid)for(const y of [.058,.276])g.block([x,h*y,-d+.02],[.126*w,.027*h,.052],limestone);
    }
  }
  if(g.mid){
    for(const s of [-1,1]){
      g.post([s*(r-.006),0,0],[s*(r-.006),start,0],.014*w,teal,9);
      for(const y of [.012,start])g.post([s*r,y-.01,0],[s*r,y+.058,0],.021*w,brass,9);
    }
    const n=g.count(28,14);
    g.ball([0,h*(1-510/1536),.003],[w*.011,w*.011,w*.011],brass,g.count(10,6),g.count(6,4));
    for(const s of [-1,1]){
      const path=Array.from({length:n+1},(_,i)=>{
        const [x,y]=vaultCurve(i/n,r,start,h*(1-510/1536));
        return [s*x,y,.003];
      });
      g.tube(path,w*.008,brass,g.count(7,4));
    }
  }
}

export function gallery(g,len,count,h,depth,{window=false,balcony=false,wall=brick,face=wall}={}){
  const step=len/count;
  for(let i=0;i<count;i++){
    const x=(i-(count-1)*.5)*step;
    g.at([x,0,0],0,()=>{
      const radius=.365*step;
      vault(g,step,h,depth,{mat:wall,front:face,back:dark(wall,.79),soffit:dark(limestone,.73),
        start:h*.47,end:h*.86,radius,steps:g.count(6,4,2),trim:g.mid?[teal,blue]:null,edging:.048*step});
      const w=step*(window?.46:.39);
      if(window){
        tablet(g,0,.1*h,-depth+.009,w,.535*h,screen);
      }else g.at([0,0,-depth+.009],0,()=>door(g,w,.57*h,{knobs:false}));
      if(g.fine){
        for(const s of [-1,1]){
          g.block([s*step*.435,h*.074,.004],[step*.09,.148*h,.052],limestone);
          g.block([s*step*.435,h*.492,.001],[step*.11,.052*h,.047],coping);
          g.post([s*step*.43,.14*h,.006],[s*step*.43,.48*h,.006],.032*step,limestone,6);
        }
        tablet(g,0,.614*h,-depth+.006,.12*h,.12*h,rosette);
      }
    });
  }
  g.block([0,h,-depth*.51],[len+.001,.05,depth+.045],coping);
  g.block([0,.006,-depth*.49],[len,.036,depth+.031],limestone);
  if(balcony&&g.mid){
    for(const y of [.066,.245])g.block([0,h*y,.041],[len,.028,.04],cedar);
    const n=g.count(6,3)*count;
    for(let k=0;k<=n;k++){
      const heavy=k%(n/count)===0,w=heavy?.044:.02;
      g.block([(k/n-.5)*len,.141*h,.042],[w,h*(heavy?.29:.21),w],heavy?wood:honey);
    }
  }
}
