// Hand-space props. The longitudinal axis of a haft is +Y, and the
// knuckles point along +X. Keep the grip at the origin on every tool.
import { finish,dark,panel,crest,tau,pi,lerp,sample,v } from './meshcraft.mjs';
import { chart } from './faience.mjs';
import { wicker,tray,loaves } from './market.mjs';

const origin=[0,0,0],both=[-1,1];
const steel=finish(0xbcbfc0,'steel',.098,.29,.86);
const keen=finish(0xe4e3df,'steel',.125,.19,.91);
const darkSteel=finish(0x48494c,'steel',.112,.41,.8);
const blue=finish(0x354452,'steel',.143,.38,.82);
const brass=finish(0xd29942,'steel',.115,.39,.78);
const gold=finish(0xffcc61,'steel',.15,.28,.8);
const verdigris=finish(0x2a827a,'faience',.083,.24,.14);
const walnut=finish(0x6a371c,'oak',.182,.68);
const ash=finish(0xc08d50,'timber',.32,.66);
const ebony=finish(0x34201a,'oak',.143,.67);
const ox=finish(0x713010,'leather',.095,.69);
const shagreen=finish(0x383630,'leather',.064,.54);
const court=crest(finish(0x133e6c,'brocade',.101,.65));
const hemp=finish(0xdebd74,'rope',.071,.79);
const ivory=finish(0xf6d8a2,'limestone',.089,.52);
const iron=finish(0x535055,'steel',.094,.53,.74);
const leather=finish(0x75452a,'leather',.133,.73);
const dot=(g,p,s,m,n=7)=>g.ball(p,[s,s*.83,s],m,n,4);
const lathe=(g,profile,n=9,m=walnut)=>g.turn(origin,profile,n,m,{close:true});
const collar=(g,y,r,h,m=brass,n=9)=>lathe(g,[[r,y-h*.5],[r,y+h*.5]],n,m);
function grip(g,y0,y1,r,m=ox,n=6){
  const step=(y1-y0)/n;
  const section=[];
  for(let i=0;i<n;i++)section.push([r*.955,y0+i*step],[r,y0+(i+.29)*step]);
  section.push([r*.95,y1]);
  lathe(g,section,8,m);
}

// Flat facets at the edge catch the light independently of the fuller.
// A chart per facet follows the blade even along the curved tip.
function edge(g,rows,surface=steel){
  const sides=[keen,surface,dark(surface,.89),surface,keen];
  const row=([x,y,w,d])=>[
    [x-w,y,0],[x-.71*w,y,.79*d],[x-.23*w,y,d],
    [x+.23*w,y,d],[x+.71*w,y,.79*d],[x+w,y,0]
  ];
  for(const s of both){
    let A;
    for(const r of rows){
      const B=row(r).map(([x,y,z])=>[x,y,s*z]);
      if(A)for(let k=0;k<5;k++){
        if(!r[2])g.face([A[k],A[k+1],B[k]],sides[k],null,s<0);
        else g.patch(A[k],A[k+1],B[k+1],B[k],sides[k],null,s<0);
      }
      A=B;
    }
  }
}
// A sabre's own section: a flat spine, a dark fuller under it that runs out before the point, and one long bevel ground
// to the cutting edge on the outside of the curve.
function sabre(g,rows,surface){
  const mats=[surface,dark(surface,.72),dark(surface,.5),dark(surface,.8),surface,keen],last=rows.length-1;
  const row=([x,y,w,d],i)=>{
    const f=i>last*.66?1:.5;
    return [[x-w,y,.72*d],[x-.7*w,y,d],[x-.58*w,y,f*d],[x-.26*w,y,f*d],[x-.14*w,y,d],[x+.34*w,y,.92*d],[x+w,y,.0002]];
  };
  for(const s of both){
    let A;
    rows.forEach((r,i)=>{
      const B=row(r,i).map(([x,y,z])=>[x,y,s*z]);
      if(A)for(let k=0;k<6;k++){
        if(!r[2])g.face([A[k],A[k+1],B[k]],mats[k],null,s<0);
        else g.patch(A[k],A[k+1],B[k+1],B[k],mats[k],null,s<0);
      }
      A=B;
    });
  }
  for(let i=1;i<last;i++){
    const [a,b]=[row(rows[i-1],i-1)[0],row(rows[i],i)[0]],m=p=>[p[0],p[1],-p[2]];
    g.patch(m(a),a,b,m(b),dark(surface,.85));
  }
}
function blade(g,style){
  const courtly=style===0,ink=style===2;
  const trim=courtly?gold:ink?brass:darkSteel;
  const hilt=courtly?ivory:ink?shagreen:ox;
  const size=courtly?.553:ink?.548:.525;
  grip(g,-.046,.048,.012,hilt,8);
  lathe(g,[[.008,-.064],[.016,-.06,hilt],[.017,-.053,trim],[.014,-.042]],9,trim);
  collar(g,.047,.015,.013,trim);
  const a=ink?.063:.058;
  for(const d of both){
    const path=[[0,.055,0],[d*a*.46,.055,0],[d*a*.82,.061,0],[d*a,.058+(ink?d*.009:.004),0]];
    g.tube(path,[.012,.009,.006,.005],trim,6);
    dot(g,path[3],.007,trim,6);
  }
  g.block([0,.064,0],[.031,.034,.022],trim,.004);
  for(const d of both)dot(g,[0,.064,.011*d],.0058,courtly?verdigris:ink?gold:iron);
  const n=14,profile=[];
  for(let k=0;k<=n;k++){
    const t=k/n;
    const curve=courtly?-.08*t*t*t:ink?-.064*t*t-.016*t**6:-.03*t*t;
    const width=(ink?.0205:.018)*(1-.28*t+.17*Math.sin(pi*t*t))*(k<n-2?1:k===n-2?.93:k===n-1?.69:0);
    profile.push([curve,.069+t*(size-.069),width,k===n?0:.0047*(1-.46*t)]);
  }
  sabre(g,profile,ink?dark(steel,.7):courtly?steel:dark(steel,.83));
  for(const d of both){
    g.face([[-.006,.074,d*.0051],[.006,.074,d*.0051],[0,.128,d*.0046]],trim,null,d<0);
    if(courtly||ink)for(let j=0;j<4;j++)dot(g,[-.001,.089+.013*j,d*.0048],.0023,gold,5);
  }
}

function lance(g){
  lathe(g,[[.003,-.324,darkSteel],[.011,-.286,brass],[.011,-.265],[.009,.678,brass],
    [.012,.697,blue],[.014,.717,brass],[.014,.724,darkSteel],[.011,.738]],9,ash);
  grip(g,-.06,.09,.0112,leather,8);
  grip(g,.64,.687,.0105,court,5);
  edge(g,[[0,.718,.01,.006],[0,.748,.023,.007],[0,.779,.024,.006],[0,.833,.014,.004],[0,.876,0,0]]);
  g.post([0,.739,0],[0,.834,0],.0078,brass,6,.0048);
  for(let j=0;j<4;j++)collar(g,.616+.006*j,.0097,.003,brass);
}
function bow(g){
  // Laminated horn bow. The string is a separate, live pair of segments
  // terminating at these two notches and at the archer's drawing hand.
  grip(g,-.047,.047,.014,shagreen,9);
  for(const d of both){
    const shape=[[.039,0,.013],[.057,.011,.014],[.087,.026,.014],[.119,.032,.013],
      [.16,.036,.012],[.183,.032,.011],[.222,.016,.009],[.254,-.014,.008],
      [.27,-.036,.008],[.286,-.053,.009],[.307,-.057,.007],[.321,-.05,.004]];
    for(let i=1;i<shape.length;i++){
      const [y,z,r]=shape[i-1],[Y,Z,R]=shape[i];
      const a=[0,y*d,z],b=[0,Y*d,Z];
      g.post(a,b,r,i>8?ivory:i<3?ox:walnut,8,R);
      if(i>2&&i<9)for(const side of both)
        g.post([side*r*.93,a[1],z],[side*R*.93,b[1],Z],.00135,brass,4);
      if([2,4,8,10].includes(i))
        g.post(lerp(a,b,.72),b,R+.0011,i===8?court:brass,8);
    }
    collar(g,d*.042,.015,.009,brass,9);
  }
}
function shield(g){
  // A shallow convex steel sipar. The front is mapped in polar chords
  // into one inlaid medallion. Brass bosses stand clear of the enamel.
  const n=28,face=crest(panel(chart.rose,.28,.49));
  const dome=r=>.012+.022*(1-(r/.129)**2);
  g.turn(origin,[[0,-.004],[.116,-.005],[.131,-.009,brass],[.132,.008],
    [.119,.014],[.086,.021],[.033,.026],[0,.027]],n,leather);
  g.turn(origin,[[.129,.011],[.123,.013],[.101,dome(.101)],[.064,dome(.064)],
    [.031,dome(.031)],[0,dome(0)]],n,face,{smooth:true,uv:(_i,_j,[x,,z])=>[.5+x/.264,.5-z/.264]});
  g.ring([0,.008,0],.13,.0048,gold,n,5);
  g.ring([0,dome(.115),0],.115,.0027,brass,n,4);
  for(const x of [-.047,.047]){
    for(const z of [-.047,.047]){
      const y=dome(Math.hypot(x,z));
      g.turn([x,y,z],[[.016,-.004],[.016,.002,brass],[.012,.005,gold],[.008,.014],[0,.017]],9,blue);
    }
    g.tube([[x,-.003,-.052],[x,-.032,-.039],[x,-.041,-.015],[x,-.041,.018],
      [x,-.028,.042],[x,-.003,.052]],.008,leather,5);
  }
  lathe(g,[[.024,.029],[.022,.038,gold],[.014,.044,verdigris],[.013,.051],[0,.054]],12,brass);
}
export const weapons={gilded:g=>blade(g,0),hammered:g=>blade(g,1),damascus:g=>blade(g,2),
  bow,gilded_spear:lance,shield};

function crescent(g,y,side=1,length=.125,h=.123,hook=false){
  const n=10;
  // Broad blade with a hollow-ground edge. Each station spans the
  // socket, web, shoulder and cutting edge on both sides.
  const row=(t,d)=>{
    const a=pi*(t-.5);
    const x=side*length*(1-.201*Math.cos(a));
    const q=hook?-.033*(1-t)**4:0;
    return [
      [0,y+(t-.5)*h*.68,d*.012],
      [x*.24,y+(t-.5)*h*.62,d*.01],
      [x*.54,y+(t-.5)*h*.777+q*.5,d*.006],
      [x*.89,y+(t-.5)*h+q,d*.004],
      [x,y+(t-.5)*h*1.08+q,0]
    ];
  };
  for(let i=0;i<n;i++)for(const d of both){
    const A=row(i/n,d),B=row((i+1)/n,d);
    for(let k=0;k<4;k++)g.patch(A[k],A[k+1],B[k+1],B[k],
      [iron,blue,steel,keen][k],null,d*side<0);
  }
  for(const d of both){
    const a=row((d+1)/2,1),b=row((d+1)/2,-1);
    for(let k=0;k<4;k++){
      const p=[a[k],a[k+1]];
      if(k<3)p.push(b[k+1]);
      p.push(b[k]);
      g.face(p,steel,null,d*side>0);
    }
    dot(g,[.031*side,y,d*.0098],.0042,brass);
  }
}
function halberd(g){
  lathe(g,[[.008,-.689,darkSteel],[.014,-.656,brass],[.014,-.641],[.012,-.266,ox],
    [.012,.106],[.012,.253,brass],[.014,.263,darkSteel],[.015,.382,brass],
    [.02,.391,blue],[.022,.461,brass],[.018,.474,darkSteel],[.013,.492]],9,ash);
  for(const h of [-.246,-.131,-.016,.099,.302,.352])collar(g,h,.0135,.009,brass,8);
  crescent(g,.419,1,.129,.153,true);
  // A short pick opposite the bearded blade balances the pole.
  g.transform([-.004,.456,0],[0,0,pi/2+.24],1,()=>edge(g,
    [[0,0,.022,.009],[0,.049,.015,.006],[-.016,.104,0,0]],steel));
  edge(g,[[0,.467,.011,.005],[0,.485,.021,.007],[0,.546,.009,.004],[0,.568,0,0]],steel);
}
function staff(g){
  lathe(g,[[.009,-.56,darkSteel],[.013,-.536,brass],[.013,-.519],[.011,.287,brass],
    [.014,.321,verdigris],[.017,.345,brass],[.021,.349],[.016,.355]],9,walnut);
  for(const y of [.205,.227,.249])collar(g,y,.0118,.005,brass);
  lathe(g,[[.007,.345],[.012,.36],[.013,.377],[.004,.411],[0,.42]],10,gold);
  g.ring([0,.374,0],.024,.004,brass,12,5);
  for(let i=0;i<5;i++)g.at(origin,i*tau/5,()=>g.tube([[.009,.35,0],[.021,.363,0],
    [.024,.374,0],[.017,.392,0],[.006,.403,0]],.0042,gold,5));
  grip(g,-.05,.049,.013,ox);
}
function arrow(g){
  // Ash shaft, a leaf head on a dark socket, three barred goose vanes bound on, a horn nock: src/missiles.js shows the same in flight.
  lathe(g,[[.0062,0,ebony],[.0062,.013],[.0054,.016,hemp],[.0054,.026,ash],[.005,.468,hemp],[.0062,.472],[.0062,.488,darkSteel],[.0058,.535]],6,ash);
  edge(g,[[0,.522,.006,.0045],[0,.54,.0165,.0045],[0,.556,.0145,.0036],[0,.592,0,0]],steel);
  const goose=finish(0xb9a684,'cotton',.05,.82),bar=finish(0x57412e,'cotton',.05,.82);
  for(let i=0;i<3;i++)g.at(origin,tau*i/3,()=>{
    const top=[.021,.0225,.021,.0165,.0065],at=k=>.026+k*.0225;
    for(let k=0;k<4;k++){
      const vane=[[.005,at(k),0],[top[k],at(k)-.007*(k<4),0],[top[k+1],at(k+1)-.007*(k<3),0],[.005,at(k+1),0]],paint=k%2?bar:goose;
      g.patch(...vane,paint);g.patch(...vane,paint,null,true);
    }
  });
}
function hammer(g,y,w,h,d){
  const r=.009+.12*h;
  lathe(g,[[r,-.091,iron],[r*1.18,-.079,ox],[r*.92,.053,brass],[r,.064],[r*.86,y-h*.51,iron],
    [r*1.15,y],[r*.74,y+h*.68]],8,walnut);
  g.block([0,y,0],[w*.73,h*.88,d],iron,.004);
  for(const s of both){
    g.block([s*w*.429,y,0],[w*.19,h,d],darkSteel,.003);
    dot(g,[0,y,s*d*.473],.22*h,brass);
  }
  collar(g,y-h*.77,r*1.16,.024,brass,8);
}
// The smith's cross-peen hammer. Head and haft are lofted, so that faces run into
// each other over rounded arrises, and every ring carries its own wear: bare steel
// where it strikes, black scale round the eye, soot and hand polish on the ash.
const blend=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const rgb=n=>[n>>>16&255,n>>>8&255,n&255];
function loft(g,rings,outline,base,place){
  const zero=place(0,[0,0]),axis=place(1,[0,0]).map((x,d)=>x-zero[d]);
  const slope=(k,o)=>rings[o]&&(rings[o].a+rings[o].b-rings[k].a-rings[k].b)*.5/(rings[o].at-rings[k].at);
  let along=0;
  const rows=rings.map((r,k)=>{
    if(k)along+=Math.hypot(r.at-rings[k-1].at,r.a-rings[k-1].a);
    const lean=((slope(k,k-1)??slope(k,k+1))+(slope(k,k+1)??slope(k,k-1)))*.5,shape=outline(r);
    const mottle=[];
    let round=0;
    return shape.map((q,j)=>{
      if(j)round+=Math.hypot(q.p[0]-shape[j-1].p[0],q.p[1]-shape[j-1].p[1]);
      const n=place(0,q.n).map((x,d)=>x-zero[d]-axis[d]*Math.max(-4,Math.min(4,lean))),l=Math.hypot(...n);
      const wear=q.edge||0,grime=mottle[q.id]??=(g.rand()-.5)*(r.vary??.12);
      const c=blend(r.col,r.worn||r.col,wear).map(x=>Math.round(Math.max(0,Math.min(255,x*(1+grime)))));
      const m={...base,c,rough:r.rough-wear*.09+grime*.3};
      return g.vertex(place(r.at,q.p),n.map(x=>x/l),sample(base,q.u??round,along),m);
    });
  });
  // the rings may run either way along the axis
  const flip=(rings.at(-1).at>rings[0].at)===(axis[1]>0);
  const cut=outline(rings[0]).map(q=>q.start);
  for(let k=0;k+1<rows.length;k++)for(let j=0;j+1<rows[k].length;j++){
    if(j&&cut[j+1])continue;
    const a=rows[k][j],b=rows[k][j+1],c=rows[k+1][j+1],d=rows[k+1][j];
    g.index.push(...(flip?[a,c,b,a,d,c]:[a,b,c,a,c,d]));
  }
}
// Four flats joined by rounded arrises; a and b are the half sizes, c the arris.
// Each flat is a chart of its own which ends in the middle of the arris.
const bar=({a,b,c})=>{
  const corner=(q,t,id,more)=>{
    const [sx,sy]=[[1,1],[-1,1],[-1,-1],[1,-1]][q%4],x=Math.cos(t),y=Math.sin(t);
    return {p:[sx*(a-c)+x*c,sy*(b-c)+y*c],n:[x,y],id,...more};
  };
  return [0,1,2,3].flatMap(q=>{
    const t=(q+1)*pi/2,k=q*3,n=(k+3)%12,T=[-Math.sin(t),Math.cos(t)];
    return [corner(q,t-pi/4,k,{edge:1,start:true}),corner(q,t,k+1,{edge:.25}),
      corner(q+1,t,k+2,{edge:.25}),corner(q+1,t+pi/4,n,{edge:1})].map(o=>({...o,u:o.p[0]*T[0]+o.p[1]*T[1]}));
  });
};
const oval=n=>({a,b})=>Array.from({length:n+1},(_,i)=>{
  const t=tau*i/n,x=Math.cos(t),y=Math.sin(t),l=Math.hypot(x*b,y*a);
  return {p:[x*a,y*b],n:[x*b/l,y*a/l],id:i%n,u:t*.0098};
});
function smithHammer(g){
  const y=.15,scale=finish(0,'steel',.062,.5,.86),wood=finish(0,'timber',.13,.55);
  const black=rgb(0x373433),blue=rgb(0x45454a),bare=rgb(0xc9cac8),dull=rgb(0x85848a);
  const head=(at,a,b,c,col,rough,worn=dull,more)=>({at,a,b,c,col,rough,worn,...more});
  // struck face first, then neck, cheeks round the eye, and the peen drawn out to a wedge
  const rows=[
    head(.0397,.0122,.0128,.0060,bare,.21,bare,{vary:.05}),
    head(.0389,.0152,.0158,.0055,bare,.23,bare,{vary:.06}),
    head(.0372,.0170,.0176,.0050,dull,.29,bare),
    head(.0335,.0174,.0180,.0046,blue,.5),
    head(.0290,.0168,.0174,.0046,black,.62),
    head(.0245,.0146,.0150,.0052,black,.68),
    head(.0185,.0138,.0142,.0054,black,.72),
    head(.0138,.0150,.0164,.0040,black,.7),
    head(.0110,.0168,.0190,.0030,blue,.6),
    head(0,.0172,.0202,.0030,black,.7),
    head(-.0110,.0168,.0190,.0030,blue,.6),
    head(-.0142,.0150,.0168,.0038,black,.7),
    head(-.0200,.0128,.0162,.0040,black,.7),
    head(-.0290,.0080,.0170,.0032,blue,.52),
    head(-.0350,.0046,.0174,.0024,dull,.32,bare),
    head(-.0385,.0028,.0170,.0018,bare,.24,bare,{vary:.06}),
    head(-.0397,.0012,.0160,.0009,bare,.22,bare,{vary:.05})];
  const across=(x,[u,w])=>[x,y+u,w];
  loft(g,rows,bar,scale,across);
  for(const [r,s] of [[rows[0],1],[rows.at(-1),-1]]){ // the crowned face and the end of the peen
    const m={...scale,c:bare,rough:.2},rim=bar(r).filter(q=>!q.start);
    const mid=g.vertex([r.at+s*.0009,y,0],[s,0,0],sample(m,0,0),m);
    const ids=rim.map(q=>{
      const n=v([s,q.p[0]*13,q.p[1]*13]).normalize().toArray();
      return g.vertex(across(r.at,q.p),n,sample(m,q.p[0],q.p[1]),m);
    });
    ids.forEach((a,i)=>{const b=ids[(i+1)%ids.length];g.index.push(mid,...(s>0?[a,b]:[b,a]));});
  }
  const ash=rgb(0xb98a55),palm=rgb(0x8a5a33),soot=rgb(0x4a382b),pale=rgb(0xc79a63);
  const haft=(at,a,b,col,rough)=>({at,a,b,col,rough,vary:.16});
  const stick=[
    haft(-.0910,.0068,.0052,palm,.62),haft(-.0895,.0104,.0082,palm,.55),haft(-.0850,.0126,.0100,palm,.49),
    haft(-.0740,.0128,.0101,palm,.45),haft(-.0560,.0112,.0088,palm,.42),haft(-.0250,.0110,.0085,palm,.42),
    haft(.0100,.0119,.0092,blend(palm,ash,.5),.47),haft(.0450,.0114,.0088,ash,.56),haft(.0800,.0098,.0077,pale,.62),
    haft(.1060,.0092,.0073,blend(ash,soot,.45),.67),haft(.1260,.0099,.0078,soot,.72),haft(.1345,.0106,.0083,soot,.74)];
  const upright=(h,q)=>[q[0],h,q[1]];
  loft(g,stick,oval(12),wood,upright);
  const cap=(h,a,b,m,up)=>{
    const rim=oval(12)({a,b}).slice(0,-1),mid=g.vertex([0,h,0],[0,up,0],[.5,.5],m);
    const ids=rim.map(q=>g.vertex([q.p[0],h,q.p[1]],[0,up,0],[.5+q.p[0]*18,.5+q.p[1]*18],m));
    ids.forEach((i,k)=>{const j=ids[(k+1)%ids.length];g.index.push(mid,...(up>0?[j,i]:[i,j]));});
  };
  cap(-.091,.0068,.0052,finish(0x7b5233,'endgrain',1,.7),-1);
  // the haft stands a little proud of the eye and is spread by an iron wedge
  loft(g,[haft(.1650,.0104,.0082,soot,.7),haft(.1705,.0106,.0084,ash,.66),haft(.1716,.0098,.0076,pale,.66)],oval(12),wood,upright);
  cap(.1716,.0098,.0076,finish(0xb58a58,'endgrain',1,.68),1);
  g.block([0,.1716,0],[.0030,.0026,.0118],finish(0x9b9da0,'steel',.12,.36,.86),.0006);
}
function axe(g){
  g.post([.003,-.06,0],[0,.343,0],.012,ash,8,.014);
  grip(g,-.052,.044,.014,ox,6);
  crescent(g,.302,1,.086,.093);
  g.block([-.012,.302,0],[.05,.06,.037],iron,.005);
  collar(g,.254,.017,.024,brass);
}
function knife(g){
  grip(g,-.039,.042,.011,walnut,6);
  collar(g,.044,.015,.01,brass,8);
  edge(g,[[0,.047,.012,.003],[.002,.097,.012,.002],[.011,.156,0,0]],steel);
}
function sickle(g){
  grip(g,-.049,.055,.012,ox,7);
  collar(g,.061,.013,.024,brass,8);
  // Crescent sweeps towards the grain, tangent to the handle.
  for(const d of both)for(let i=0;i<14;i++){
    const row=(j)=>{
      const t=j/14,a=-.18+t*1.147*pi;
      const at=(r,z)=>[.077-r*Math.cos(a),.081+r*Math.sin(a),z*d];
      return [at(.086,0),at(.082,.003*(1-.84*t)),at(.061+.018*t*t,0)];
    };
    const a=row(i),b=row(i+1);
    for(let j=0;j<2;j++)g.patch(a[j],a[j+1],b[j+1],b[j],j?keen:darkSteel,null,d<0);
  }
}
function rod(g){
  lathe(g,[[.01,-.05,ox],[.011,.098,brass],[.009,.103],[.006,.514],[.004,.83]],
    7,ash);
  for(const y of [.204,.439,.66,.82]){
    collar(g,y,.011-y*.006,.011,walnut,7);
    g.transform([0,y,.014],[0,0,pi/2],1,()=>g.ring(origin,.008,.0018,brass,7,4));
  }
  g.post([0,.062,-.003],[0,.062,.032],.021,iron,10);
  g.post([0,.103,.018],[0,.824,.022],.0012,hemp,4);
}
Object.assign(weapons,{halberd,staff,arrow,axe,knife,sickle,rod,
  engineerHammer:g=>hammer(g,.265,.15,.055,.056),
  hammer:smithHammer,
  sledge:g=>g.at(origin,pi/2,()=>hammer(g,.46,.122,.059,.059))});

function shovel(g){
  lathe(g,[[.012,-.082],[.014,-.062],[.011,.437,iron],[.018,.454],[.021,.535]],8,ash);
  const stations=[[.465,.024,.002],[.492,.06,.016],[.571,.059,.022],[.619,.038,.014],[.638,.012,.002]];
  const n=7;
  const strip=([y,w,h],j,back)=>{
    const u=j/n*2-1;
    return [w*u,y,h*u*u+(back?-.005:0)];
  };
  for(let i=1;i<stations.length;i++){
    const a=stations[i-1],b=stations[i];
    for(let j=0;j<n;j++)for(const back of [false,true]){
      const mat=i===stations.length-1?steel:!j||j===n-1?iron:darkSteel;
      g.patch(strip(a,j,back),strip(a,j+1,back),strip(b,j+1,back),strip(b,j,back),mat,null,back);
    }
    for(const j of [0,n])g.patch(strip(a,j,false),strip(a,j,true),strip(b,j,true),strip(b,j,false),steel,null,!j);
  }
  for(const [i,r] of [[0,true],[stations.length-1,false]]){
    const row=stations[i];
    for(let j=0;j<n;j++)g.patch(strip(row,j,false),strip(row,j,true),strip(row,j+1,true),strip(row,j+1,false),keen,null,r);
  }
  g.post([0,.49,-.007],[0,.58,-.008],.014,iron,7,.003);
}
function bucket(g){
  const n=12;
  for(let i=0;i<n;i++){
    g.turn(origin,[[.051,0],[.062,.096],[.054,.096],[.046,.009]],1,dark(ash,1-g.rand()*.23),
      {angle:i*tau/n,range:tau/n-.007});
  }
  g.post([0,0,0],[0,.011,0],.05,walnut,12);
  for(const y of [.018,.072]){
    const r=.052+y*.114;
    lathe(g,[[r-.005,y-.006],[r+.002,y-.006],[r+.002,y+.006],[r-.005,y+.006],[r-.005,y-.006]],12,iron);
  }
  g.post([0,.072,0],[0,.078,0],.055,ivory,12);
  g.tube(Array.from({length:13},(_,i)=>[.063*Math.cos(pi*i/12),.074+.075*Math.sin(pi*i/12),0]),.0036,iron,6);
  g.post([-.021,.148,0],[.021,.148,0],.0068,walnut,8);
}
function basket(g){
  g.transform(origin,null,[.545,.74,.545],()=>wicker(g));
  g.tube(Array.from({length:14},(_,i)=>[.064*Math.cos(pi*i/13),.061+.052*Math.sin(pi*i/13),0]),.0047,hemp,6);
}
function serving(g){
  g.transform(origin,null,.782,()=>{tray(g);loaves(g);});
}
function rope(g){
  g.tube(Array.from({length:43},(_,k)=>[0,-.45+k*1.14/42,0]),.005,hemp,6);
  for(let i=0;i<3;i++){
    const path=[];
    for(let k=0;k<=42;k++){
      const a=i*tau/3+k*.8;
      path.push([.0061*Math.cos(a),-.45+k*1.14/42,.0061*Math.sin(a)]);
    }
    g.tube(path,.0035,hemp,4);
  }
}
Object.assign(weapons,{shovel,bucket,basket,tray:serving,rope});

// Laced lames over a padded blue backing. In the shop the outer surface
// faces +Z. At the fitting it faces away from the swordsman's shoulders.
function cuirass(g){
  const n=10,h=.0395;
  const enamel=crest(finish(0x394659,'lamellar',.187,.47,.63));
  const hide=finish(0x542711,'leather',.104,.61);
  const relief=(x,y)=>.018-.041*(x/.102)**2-.013*((y+.012)/.111)**2;
  const cut=y=>.097-.015*((y+.014)/.107)**2;
  function scale(u,y,d=0){
    const x=cut(y)*u;
    return [x,y+.01*u*u,relief(x,y)+d];
  }
  for(let i=0;i<5;i++){
    const y=-.119+i*h, top=y+h;
    for(let j=0;j<n;j++){
      const a=j*2/n-1,b=(j+1)*2/n-1;
      const A=scale(a,y,.006),B=scale(b,y,.006),C=scale(b,top),D=scale(a,top);
      const chart=([x,y])=>[x/.187,y/.187];
      g.patch(A,B,C,D,enamel,[A,B,C,D].map(chart));
      g.patch(scale(a,y,-.002),scale(b,y,-.002),B,A,hide);
      g.post(A,B,.00165,brass,5);
    }
    for(const d of both){
      if(i!==4)g.post(scale(d,top,-.034),scale(d,y,-.034),.003,hide,6);
      const edge=scale(d,y,.006);
      g.patch(edge,scale(d,top),scale(d,top,-.036),scale(d,y,-.036),hide,null,d>0);
      for(const u of [.31,.77]){
        const left=scale((u-.086)*d,y,.007),right=scale((u+.086)*d,y,.007);
        const mid=scale(u*d,y+.021,.009);
        g.post(left,mid,.0019,ox,5);g.post(mid,right,.0019,ox,5);
        dot(g,mid,.0036,brass,6);
      }
    }
  }
  for(const d of both){
    const path=[];
    for(let k=0;k<=9;k++){
      const u=k/9;
      path.push(scale(d*(1-.39*u),-.106+.182*u,.01));
    }
    path.push([d*.052,.088,-.007],[d*.051,.089,-.046],[d*.049,.072,-.07]);
    for(let j=1;j<path.length;j++){
      const p=path[j-1],q=path[j];
      g.beam(p,q,.017,.007,ox);
      if(j%2===1&&j<=9)dot(g,[q[0],q[1],q[2]+.004],.0035,gold,6);
    }
  }
  for(let j=0;j<n;j++){
    const a=j*2/n-1,b=(j+1)*2/n-1,y=-.119+h*5;
    g.patch(scale(a,y),scale(b,y),scale(b,y,-.058),scale(a,y,-.058),hide);
    g.post(scale(a,y),scale(b,y),.0025,brass,5);
  }
  g.transform([0,.021,.029],[pi/2,0,0],1,()=>{
    lathe(g,[[.022,-.008],[.022,.001,gold],[.019,.005,blue],[0,.006]],10,brass);
    lathe(g,[[.01,.003],[.01,.009,gold],[0,.015]],8,verdigris);
  });
}
weapons.cuirass=cuirass;
