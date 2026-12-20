import { pi,tau,dark,finish,rectangle,crest } from './meshcraft.mjs';
import { limestone,brick,clay,coping,plaster,stone,blue,teal,shade,screen,braid,vine,
  rosette,mosaic,scroll,banner,wood,rug,vault,tablet,paving,finial,drum,dome,stringCourse,silk } from './iwan.mjs';
import { brass,bronze,cedar,honey,cord,crate } from './market.mjs';

const fired=finish(0xb67542,'ashlar',.71,.78), mortar=finish(0xd7ae79,'limestone',.773);
const muslin=finish(0xf4d9a1,'linen',.223,.86),indigo=finish(0x244771,'brocade',.29,.68);
const red=finish(0xae361b,'cotton',.248,.64),pepper=finish(0xa63714,'adobe',.19,.73);
const cumin=finish(0xeaad42,'limestone',.19,.78),olive=finish(0x84922f,'cotton',.123,.54);
const fruit=[pepper,cumin,olive,finish(0x61311d,'leather',.13,.37)];
const cut=pi/8;

// Stack real brick voussoirs around the four points of entry.
function portal(g){
  const w=1.69,h=1.823,d=.514;
  g.at([0,0,2.223],0,()=>{
    vault(g,w,h,d,{front:scroll,reverse:mosaic,mat:brick,soffit:fired,through:true,
      radius:.589,start:.821,end:1.524,steps:g.count(14,8,4),trim:[coping,brass],edging:.042});
    g.block([0,1.861,-.266],[1.808,.124,.597],limestone,g.fine?.012:0);
    stringCourse(g,0,1.787,.037,1.777,.112,braid,4);
    for(const dir of [-1,1]){
      g.block([dir*.864,.924,-.218],[.171,1.84,.517],plaster,.015);
      g.block([dir*.678,.414,-.248],[.182,.823,.563],stone,g.mid?.015:0);
      if(g.mid){
        g.post([dir*.62,0,.048],[dir*.62,.839,.048],.043,coping,10);
        for(const y of [.041,.761])g.block([dir*.623,y,.043],[.121,.078,.115],limestone);
        tablet(g,dir*.866,.483,.045,.147,1.243,mosaic,1,6);
      }
      if(g.fine){
        const m=dir>0?rosette:mosaic;
        tablet(g,dir*.864,1.43,.053,.161,.17,m);
        const bosses=[.15,.282,.416,.55,.684];
        for(const y of bosses)g.post([dir*.682,y,.029],[dir*.682,y,.041],.022,brass,7);
      }
    }
    const n=g.count(15,9,5);
    for(const s of [-1,1]){
      const point=(k,i,z)=>{const a=k/n,r=.594+.098*i;
        return [s*r*(1.7736*a*(1-a)+a*a),.821+(.704+.098*i)*(1-.794*a*(1-a)-a*a),z];};
      for(let j=0;j<n;j++){
        const a=j+.025,b=j+.975;
        const A=point(a,0,.038),B=point(b,0,.038),C=point(b,1,.038),D=point(a,1,.038);
        const tint=j%4===0?limestone:j%2?brick:mortar;
        g.patch(A,B,C,D,tint,null,s<0);
        g.patch(A,B,point(b,0,-.013),point(a,0,-.013),tint,null,s>0);
        if(g.mid)g.patch(C,D,point(a,1,-.002),point(b,1,-.002),tint,null,s>0);
      }
    }
    // A brass lantern hangs from the keystone on either axis.
    g.post([0,1.672,-.177],[0,1.25,-.177],.009,bronze,5);
    g.at([0,1.053,-.177],0,()=>{
      const n=g.count(12,9,6);
      g.turn([0,0,0],[[0,0],[.095,.042],[.083,.074],[.079,.176],[.095,.19],[0,.252]],n,bronze);
      drum(g,.089,.056,.127,screen,n,3);
      if(g.fine)for(let k=0;k<6;k++)g.at([0,0,0],k*pi/3,()=>g.post([.09,.041,0],[.09,.195,0],.006,brass,5));
    });
    if(g.mid){
      for(const s of [-1,1]){
        const x=s*.682;
        const cordAt=[x,1.198,.138];
        g.beam([x,1.265,.004],cordAt,.023,.024,wood);
        g.post([x-.132,1.198,.138],[x+.132,1.198,.138],.012,brass,6);
        for(const facing of [0,pi])g.at([x,.722,.137],facing,()=>{
          g.patch([-.13,0,.001],[.13,0,.001],[.13,.475,.001],[-.13,.475,.001],rug,rectangle(1,1).map(([x,y])=>[y,1-x]));
        });
      }
    }
  });
}

// Staggered radial courses of fired brick. The number of bricks decreases
// towards the crown so a header remains about a handspan wide. At grazing
// angles the bevels catch sunlight, with real mortar visible in the joints.
function brickDome(g,r,h,n,small){
  const bulge=small?.07:.013,rows=small?10:26;
  const detail=g.fine||(!small&&g.mid);
  dome(g,r,h,{material:detail?dark(mortar,.83):brick,ribs:small?12:32,mould:0,cap:small,bulge,segments:n});
  if(!detail)return;
  const radius=t=>r*Math.cos(t)*(1+.55*bulge*Math.sin(2*t));
  const point=(a,t,d)=>{
    const x=radius(t)+d*Math.cos(t);
    return [x*Math.cos(a),h*Math.sin(t)+d*Math.sin(t),-x*Math.sin(a)];
  };
  const max=1.447;
  const warm=finish(0xd69c62,'limestone',.392,.83);
  for(let j=0;j<rows;j++){
    const t=j/rows*max,q=(j+1)/rows*max,R=radius((t+q)*.5);
    const count=Math.max(7,Math.round(tau*R/(small?.113:.166)));
    for(let i=0;i<count;i++){
      const a=tau*(i+.5*(j%2))/count,b=a+tau/count;
      const d=(small?.013:.018)*(.74+g.rand()*.43);
      const m=dark(warm,.904+g.rand()*.211);
      // The visible face and bevels each get a planar projection.
      const e=(small?.0035:.005)/R,f=(small?.0037:.005)/r;
      const face=[point(a+e,t+f,d),point(b-e,t+f,d),point(b-e,q-f,d),point(a+e,q-f,d)];
      g.face(face,m,rectangle((b-a)*R,(q-t)*r,g.rand(),g.rand()));
      if(g.fine){
        const rim=[point(a,t,0),point(b,t,0),point(b,q,0),point(a,q,0)];
        for(let l=0;l<4;l++){
          const next=(l+1)%4;
          g.patch(rim[l],rim[next],face[next],face[l],dark(m,.87));
        }
      }
    }
  }
}

function crossingHall(g){
  const rad=1.665;
  const n=g.count(56,32,24);
  g.turn([0,0,0],[[1.888,1.661],[1.83,1.794,limestone],[1.86,1.848],
    [1.86,1.916],[1.698,1.958],[1.59,2.51],[1.79,2.531]],8,brick,{angle:cut,close:true});
  // Lower edge of the vault, seen from below through the open passages.
  g.turn([0,0,0],[[.692,1.643],[1.227,1.587],[1.888,1.661]],8,dark(limestone,.73),{angle:cut});
  g.turn([0,0,0],[[0,1.671],[.692,1.643]],8,mosaic,{angle:cut,uv:(u,k,p)=>[.5+p[0]*.718,.5+p[2]*.718]});
  for(let i=0;i<8;i++){
    g.at([0,1.923,0],i*pi/4,()=>{
      const w=2*rad*Math.tan(cut);
      g.block([0,.31,rad-.073],[w,.622,.14],mortar);
      const n=i%2?1:3;
      for(let k=0;k<n;k++){
        g.at([(k-(n-1)*.5)*.443,.105,rad+.047],0,()=>{
          vault(g,.385,.407,.042,{mat:brick,back:screen,radius:.124,start:.177,end:.36,
            trim:g.mid?coping:null,steps:g.count(5,3,2)});
        });
      }
      g.block([0,.609,rad-.016],[w+.034,.102,.164],limestone,g.fine?.01:0);
      if(g.mid)stringCourse(g,0,.007,rad+.021,w,.081,vine,4);
    });
  }
  g.turn([0,0,0],[[1.652,2.49],[1.672,2.576],[1.655,2.637],[1.624,2.683]],n,limestone,{close:true});
  g.at([0,2.669,0],0,()=>brickDome(g,1.621,1.367,n,false));
  // Keep the glazed belt and pierced crown that identify this monument
  // on the minimap and from across the city.
  drum(g,1.687,2.542,.137,braid,n,16,1.638);
  if(g.mid){
    g.ring([0,2.546,0],1.684,.019,coping,n,5);
    g.ring([0,2.684,0],1.641,.018,brass,n,5);
  }
  const cap=g.count(24,16,12);
  g.turn([0,0,0],[[.226,4.006],[.255,4.035],[.238,4.081],[.223,4.233],[.248,4.258],
    [.231,4.295],[.118,4.372],[.071,4.384]],cap,limestone,{close:true});
  drum(g,.242,4.076,.164,screen,cap,8,.229);
  if(g.mid)for(let k=0;k<8;k++)g.at([0,4.076,0],k*pi/4,()=>{
    g.post([.239,0,0],[.227,.169,0],.023,brick,6);
  });
  finial(g,4.36,.046);
}

function corner(g){
  // The crossing remains open. Four small independent domes sit above
  // the shop rooms at the corners, lower than the central drum.
  g.block([0,.842,0],[1.328,1.684,1.328],brick,g.mid?.014:0);
  g.block([0,1.69,0],[1.392,.143,1.392],limestone,g.mid?.012:0);
  g.block([0,.078,0],[1.356,.155,1.356],stone);
  g.turn([0,0,0],[[.632,1.734],[.604,1.827],[.518,1.865],[.474,2.24],[.533,2.271],
    [.539,2.315]],8,brick,{angle:cut,close:true});
  for(let k=0;k<8;k++)g.at([0,1.863,0],k*pi/4,()=>{
    g.at([0,0,.514],0,()=>vault(g,.426,.367,.032,{mat:brick,radius:.086,start:.198,end:.302,back:screen,steps:g.count(5,3,2)}));
    if(g.fine){
      g.post([-.154,0,.487],[-.154,.373,.487],.018,coping,6);
      g.post([.154,0,.487],[.154,.373,.487],.018,coping,6);
    }
  });
  const n=g.count(24,16,10);
  g.turn([0,0,0],[[.556,2.271],[.558,2.324],[.515,2.378]],n,limestone,{close:true});
  if(g.mid)drum(g,.561,2.294,.047,vine,n,14,.544);
  g.at([0,2.35,0],0,()=>brickDome(g,.513,.46,n,true));
}

// Canopies hang between three supports. The selvedge follows the same
// sampled edge as the roof. Pleats reach full depth near the outer rail.
export function awning(g,w,h,d,team,color,sag=.34){
  const n=g.count(32,16,8),rows=g.count(7,4,2);
  const point=(u,t)=>{
    const ripples=Math.cos(tau*8*u)*(.012+.014*t);
    const fall=.159*Math.sin(pi*t)+sag*t;
    const dip=Math.sin(pi*u)**2*(.073+.028*t);
    return [(u-.5)*w,h-fall-dip+ripples,d*t];
  };
  for(let i=0;i<n;i++){
    const u=i/n,v=(i+1)/n;
    const m=team&&Math.floor(8*u)%2?muslin:color;
    for(let j=0;j<rows;j++){
      const a=j/rows,b=(j+1)/rows;
      const A=point(u,a),B=point(v,a),C=point(v,b),D=point(u,b);
      const uv=rectangle((v-u)*w,(b-a)*d,u*w,a*d);
      // The top normal points upward. Both halves are separately flat
      // shaded so the outer folds never need a double-sided draw.
      g.patch(A,B,C,D,m,uv,true);
      if(g.mid)g.patch(A,B,C,D,dark(m,.71),uv);
    }
    const hem=(u,t)=>{
      const [x,y,z]=point(u,1);
      const depth=.076+.039*Math.sin(pi*8*u)**2;
      return [x,y-t*depth,z+.016*t];
    };
    const A=hem(u,0),B=hem(u,1),C=hem(v,1),D=hem(v,0);
    g.patch(A,B,C,D,m);
    if(g.mid){
      g.patch(A,D,C,B,m);
      g.post(B,C,.005,cord,4);
    }
    if(g.fine&&i%2===0)g.post(B,[B[0],B[1]-.041,B[2]],.005,cord,4,.008);
  }
  g.beam([-.505*w,h-.045,0],[.505*w,h-.045,0],.042,.057,cedar);
  for(const s of [-1,1]){
    const x=s*w*.47;
    g.post([x,0,d],[x,h-sag+.081,d],.025,cedar,g.count(9,6,5));
    // The canopy hangs from a tensioned rope that follows its seam.
    // A straight rail would poke through the cloth halfway along it.
    if(g.mid){
      const path=Array.from({length:rows+1},(_,k)=>{
        const [u,y,v]=point(.5+s*.47,k/rows);return [u,y-.017,v];
      });
      g.tube(path,.016,cord,g.count(7,5));
      g.post([x,h-.097,0],path[0],.024,wood,6);
    }
    if(g.mid){
      g.ball([x,h-sag+.084,d],[.041,.051,.041],brass,7,5);
      g.beam([x,h-sag-.256,d],[x,h-sag-.137,d-.225],.031,.033,cedar);
      for(const y of [.04,h-sag-.001])g.post([x,y,d],[x,y+.05,d],.033,cord,8);
    }
  }
}

function counter(g){
  g.block([0,.239,.36],[.797,.063,.355],honey,g.fine?.01:0);
  g.block([0,.134,.498],[.771,.174,.017],cedar);
  for(const side of [-1,1]){
    for(const z of [.208,.51])g.block([side*.36,.111,z],[.051,.222,.056],wood);
  }
  if(g.mid)stringCourse(g,0,.097,.526,.71,.084,vine,2);
  if(g.fine){
    g.block([0,.281,.548],[.837,.03,.042],cedar,.004);
    for(const x of [-.365,.365])for(const y of [.094,.18])g.post([x,y,.526],[x,y,.538],.012,bronze,6);
  }
}

function hamper(g,m,spice){
  const n=g.count(10,8,6);
  const basket=finish(0xae793b,'wicker',.19,.73);
  g.turn([0,0,0],[[.069,0],[.098,.091],[.089,.094],[.087,.077]],n,basket,{close:true});
  if(g.mid)g.ring([0,.09,0],.096,.008,honey,n,4);
  g.turn([0,0,0],[[.089,.081],[.06,.124],[0,spice?.189:.141]],n,dark(m,spice?.961:.67),{smooth:true});
  if(g.mid&&!spice){
    const count=g.count(13,5);
    for(let i=0;i<count;i++){
      const a=tau*i*.381966,r=.073*Math.sqrt(i/count),x=Math.cos(a)*r,z=Math.sin(a)*r;
      g.ball([x,.137-r*r*6,z],[.026,.027,.026],dark(m,.82+g.rand()*.43),g.fine?6:5,3);
    }
  }
}

function fabric(g,i){
  const mat=i%2?silk:indigo;
  // A rug draped from the rafters and bolts of cloth on the table.
  const col=i%3?rug:banner;
  g.patch([-.334,.278,.032],[.332,.278,.032],[.332,1.226,.032],[-.334,1.226,.032],
    col,rectangle(1,1).map(([x,y])=>[y,1-x]));
  for(let k=0;k<4;k++){
    const y=.329+k*.111;
    g.post([-.304,y,.322],[.304,y,.322],.059,[muslin,mat,teal,red][k],g.count(12,7,5));
    if(g.mid)for(const x of [-.179,.179])g.post([x-.02,y,.322],[x+.02,y,.322],.061,cord,10);
  }
  if(g.fine){
    for(let k=0;k<17;k++){
      const x=k*.039-.316;
      g.post([x,.282,.032],[x,.224,.037],.006,cord,4);
    }
  }
}

function stall(g,id){
  g.block([0,.673,-.014],[.933,1.347,.029],shade);
  const cloth=id%2===0;
  if(cloth)awning(g,1.131,1.53,.744,false,id%4?indigo:red,.202);
  else awning(g,1.131,1.453,.731,true,id%4===1?crest(indigo):red,.34);
  if(g.mid){
    stringCourse(g,0,1.388,.01,1.046,.117,braid,2);
    for(const x of [-.485,.485])g.post([x,0,.016],[x,1.538,.016],.041,cedar,7);
    for(const y of [.611,.981]){
      if(!cloth)g.block([0,y,.102],[.867,.043,.206],honey);
      if(!cloth&&g.fine)for(let k=-2;k<=2;k++){
        const mat=[teal,brick,limestone,blue,clay][k+2];
        g.turn([k*.165,y+.016,.098],[[.038,0],[.067,.056],[.062,.116],[.038,.163],[.041,.186],[0,.186]],8,mat);
      }
    }
  }
  counter(g);
  if(cloth)fabric(g,id);
  else for(let j=-1;j<2;j++)g.at([j*.249,.266,.336],0,()=>hamper(g,fruit[((id-1)/2+j+1)%4],id===3||id===5));
  if(g.mid&&id%2){
    g.at([-.345,0,.685],0,()=>hamper(g,fruit[id%4],false));
    g.at([.248,0,.675],0,()=>hamper(g,fruit[(id+1)%4],true));
  }
}
export function bazaar(g){
  g.block([0,.031,0],[5.859,.07,5.859],stone,g.fine?.017:0);
  paving(g,0,.101,0,5.78,5.78,limestone,.391);
  g.at([0,.1,0],0,()=>{
    crossingHall(g);
    for(let k=0;k<4;k++)g.at([0,0,0],k*pi/2,()=>{
      portal(g);
      // Leave space for the load-bearing poles and keep every approach clear.
      if(g.mid)g.at([2.42,0,2.4],pi/4,()=>{
        g.transform([-.024,0,-.123],null,1.43,()=>crate(g));
        g.transform([-.032,.193,-.127],null,1.24,()=>hamper(g,fruit[k],k===1));
        for(const s of [-1,1]){
          const paint=k%2?teal:clay;
          const n=g.count(15,9);
          g.at([.135*s,0,.148],0,()=>g.transform([0,0,0],null,s>0?.81:1,()=>{
            g.turn([0,0,0],[[.075,0],[.12,.069],[.114,.159],[.104,.187],
              [.061,.21],[.044,.249,blue],[.059,.275],[.04,.277],[0,.167]],n,paint,{smooth:true,close:true});
            if(g.fine)drum(g,.12,.099,.042,vine,n,4,.117);
          }));
        }
      });
      g.at([1.414,0,1.414],0,()=>corner(g));
      for(const s of [-1,1])g.at([s*1.521,0,2.088],0,()=>stall(g,2*k+(s+1)/2));
      if(g.mid){
        // Tile thresholds on all four open corridors.
        g.patch([-.506,.009,2.728],[.506,.009,2.728],[.506,.009,1.46],[-.506,.009,1.46],mosaic,rectangle(1,1));
      }
    });
    g.patch([-.675,.009,.675],[.675,.009,.675],[.675,.009,-.675],[-.675,.009,-.675],rosette,rectangle(1,1));
  });
}
