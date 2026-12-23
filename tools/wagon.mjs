// The peasants' goods wagon: two spoked wheels, a slatted bed, and shafts that rise to the push bar.
import { finish,dark,crest } from './meshcraft.mjs';
import { machineParts } from './engines.mjs';
import { wheelRadius } from '../src/engines.js';
import { wagonWheel as R,wagonTrack as TR,wagonBar as BAR,wagonFloor as FLOOR,wagonBed as B } from '../src/wagon.js';
import { wagonGrip } from '../src/porter.js';

const oak=finish(0xb57c4a,'oak',.399,.69),heart=finish(0x714021,'timber',.389,.82),pine=finish(0xcb9860,'timber',.555,.8);
const iron=finish(0x534b43,'steel',.247,.49,.79),brass=finish(0xd29c47,'steel',.118,.37,.79);
const rope=finish(0xd5a663,'rope',.081,.78),blue=crest(finish(0x1d4a72,'linen',.14,.7));
const both=[-1,1];
const shade=(g,m,k=.24)=>dark(m,1+(g.rand()-.5)*k),edge=g=>g.fine?.0032:0;
const beam=(g,a,b,w,d,m=oak)=>g.beam(a,b,w,d,shade(g,m),edge(g));
const pin=(g,p,axis,r=.006,m=iron)=>{if(g.mid)g.post(p,p.map((x,i)=>x+axis[i]*r*.8),r,m,g.count(7,5,4),r*.8);};

function cart(g){
  const {back,front,half}=B,len=front-back,mid=(back+front)/2,under=FLOOR-.016;
  // bed: two bearers with the shafts running on from them, cross pieces and loose-laid boards
  for(const s of both){
    const z=s*(half-.028);
    beam(g,[front-.01,under-.02,z],[back-.02,under-.02,z],.03,.036,heart);
    beam(g,[back+.05,under-.018,z],[BAR[0]+.028,BAR[1]-.034,s*(wagonGrip.span*.6+.03)],.026,.026,oak);
    beam(g,[BAR[0]+.036,BAR[1]-.046,s*(wagonGrip.span*.6+.03)],[BAR[0],BAR[1]+.006,s*(wagonGrip.span*.6+.03)],.026,.026,oak);
    if(g.fine)g.post([back+.03,under-.012,z-.017],[back+.03,under-.012,z+.017],.021,rope,10);
    pin(g,[back+.012,under-.02,s*(half-.012)],[0,0,s],.0075);
    // the leg it stands on when nobody holds it
    beam(g,[back+.03,under-.03,z],[back-.005,.012,z*1.04],.022,.022,heart);
    if(g.mid)g.block([back-.004,.018,z*1.04],[.03,.012,.03],iron,edge(g));
    pin(g,[back+.024,under-.05,s*(half-.016)],[0,0,s]);
  }
  for(const x of g.mid?[back+.03,mid,front-.03]:[mid])g.block([x,under-.004,0],[.03,.02,2*half+.012],shade(g,heart),edge(g));
  const boards=g.count(6,4,1),w=2*half/boards;
  for(let i=0;i<boards;i++)
    g.block([mid+(g.fine?(g.rand()-.5)*.008:0),FLOOR-.007,-half+w*(i+.5)],[len,.014,w-(g.mid?.003:0)],shade(g,pine,.38),edge(g)*.6);
  // axle, its blocks and the iron stays
  g.post([0,R,-TR-.03],[0,R,TR+.03],.013,iron,g.count(12,8,5));
  for(const s of both){
    g.block([0,(R+under)/2,s*(half-.028)],[.056,under-R+.03,.034],shade(g,oak),edge(g));
    if(g.fine)for(const d of both)g.beam([d*.022,R-.006,s*(half-.009)],[d*.05,under-.012,s*(half-.009)],.008,.004,iron,0);
    pin(g,[0,R,s*(TR+.03)],[0,0,s],.016,brass);
  }
  // sides: stakes, a slat low down and a painted rail on top; the tail is lower, for loading
  const top=FLOOR+.098;
  const stake=(x,z,h)=>beam(g,[x,under-.03,z],[x*1.02,h+.014,z*1.045],.019,.019,heart);
  for(const s of both){
    const z=s*(half+.004);
    for(const x of g.mid?[back+.02,mid,front-.02]:[back+.02,front-.02])stake(x,z,top);
    g.block([mid,FLOOR+.03,s*(half+.002)],[len+.008,.034,.011],shade(g,pine,.3),edge(g));
    g.block([mid,top-.018,s*(half+.006)],[len+.03,.036,.013],blue,edge(g));
    if(g.mid)for(const x of [back+.02,mid,front-.02])for(const y of [FLOOR+.03,top-.018])pin(g,[x,y,s*(half+.013)],[0,0,s],.0055,y<top-.03?iron:brass);
  }
  g.block([front+.002,FLOOR+.03,0],[.011,.034,2*half+.004],shade(g,pine,.3),edge(g));
  g.block([front+.005,top-.018,0],[.013,.036,2*half+.02],blue,edge(g));
  g.block([back-.002,FLOOR+.026,0],[.011,.03,2*half+.004],shade(g,pine,.3),edge(g));
  if(g.fine)for(const s of both){ // rope lashed round the front corners
    for(let i=0;i<3;i++)g.ring([front-.018,FLOOR+.05+i*.007,s*(half+.006)],.0145,.0036,rope,10,4);
  }
  // push bar, bound where the hands go
  const long=wagonGrip.span*.6+.052;
  g.post([BAR[0],BAR[1],-long],[BAR[0],BAR[1],long],.0125,heart,g.count(12,8,5));
  for(const s of both){
    if(g.mid){const z=s*wagonGrip.span*.6;g.post([BAR[0],BAR[1],z-.021],[BAR[0],BAR[1],z+.021],.0142,rope,g.count(12,6));}
    pin(g,[BAR[0],BAR[1],s*long],[0,0,s],.0135,brass);
  }
}
export const wagonParts={cart,wheel:g=>g.transform([0,0,0],[0,0,0],R/wheelRadius,()=>machineParts.wheel(g))};
