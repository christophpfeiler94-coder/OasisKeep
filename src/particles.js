// The particles of every effect: one pool of plain typed arrays, moved here and drawn in one call by render-vfx.js.
// Nothing is allocated after the start: the recipes (vfx-recipes.js) spawn by number, dead particles are swapped out, the
// drawing order is a counting sort. Only pictures: the simulation never reads any of it, so Math.random is fine.
import { FRAME } from './vfx-atlas.js';

// How many particles each tier may ever have alive, how many of the optional ones it spawns, and its trails.
export const TIERS={
  off:   {cap:0,   share:0,   trails:0},
  low:   {cap:520, share:.4,  trails:48},
  medium:{cap:1200,share:.7,  trails:128},
  high:  {cap:2400,share:1,   trails:512},   // a volley of a hundred burning arrows takes four each
};
export const CAPACITY=TIERS.high.cap, TRAILS=TIERS.high.trails;
export const FACE=0, FLAT=1, ALONG=2;                   // facing the camera · lying on the ground · stretched along its flight
// how full the pool may be before a kind of particle is refused: what tells of the battle outlives what only adds mood
export const MOOD=.55, PLAIN=.82, VITAL=1;

// What a kind of particle is made of. frames: first sprite and how many · grav: tiles/s2 · drag: 1/s, towards the air's own
// speed · wind: share of the wind it takes · rise: how fast hot air lifts it · fade: share of its life to appear in ·
// glow: 0 lit by the sun .. 1 its own light · soft: melts into the ground instead of being cut by it · keep: share that is
// never thinned out · long: length per tile/s of speed when stretched
const kind=(name,o)=>({name,frame:0,frames:1,grav:0,drag:0,wind:0,rise:0,fade:.08,glow:0,soft:0,mode:FACE,rank:PLAIN,keep:0,spin:0,long:0,bounce:0,...o});
export const KINDS={
  smoke:  kind('smoke',{frame:FRAME.smoke,frames:8,drag:.9,wind:1,rise:.52,fade:.16,soft:1,spin:.35,rank:MOOD}),
  soot:   kind('soot',{frame:FRAME.smoke,frames:8,drag:.9,wind:1,rise:.56,fade:.1,soft:1,spin:.5,keep:.3}),
  smokeLit:kind('smokeLit',{frame:FRAME.smoke,frames:8,drag:1.2,wind:.9,rise:.76,fade:.08,soft:1,spin:.7,keep:.3}),
  steam:  kind('steam',{frame:FRAME.dust,frames:4,drag:1.1,wind:.9,rise:.5,fade:.18,soft:1,spin:.5,rank:MOOD}),
  dust:   kind('dust',{frame:FRAME.dust,frames:4,drag:2.6,wind:.75,rise:.05,fade:.09,soft:1,spin:.6,keep:.25}),
  plume:  kind('plume',{frame:FRAME.smoke+2,frames:10,drag:2.1,wind:.85,rise:.1,fade:.05,soft:1,spin:.5,keep:.5,rank:VITAL}),
  haze:   kind('haze',{frame:FRAME.dust,frames:4,drag:1.2,wind:1,rise:.04,fade:.3,soft:1,spin:.2,rank:MOOD}),
  scuff:  kind('scuff',{frame:FRAME.dust,frames:4,drag:3.4,wind:.7,rise:.04,fade:.1,soft:1,spin:.7,rank:MOOD}),
  drift:  kind('drift',{frame:FRAME.dust,frames:4,drag:.5,wind:4.4,rise:0,fade:.35,soft:1,mode:ALONG,long:.8,rank:MOOD}),
  grains: kind('grains',{frame:FRAME.grains,grav:8,drag:.5,fade:.02,spin:1.4,bounce:-1}),
  chip:   kind('chip',{frame:FRAME.chip,frames:2,grav:9.8,drag:.15,fade:0,spin:9,bounce:.3,keep:.4}),
  splinter:kind('splinter',{frame:FRAME.splinter,frames:2,grav:9.8,drag:.7,fade:0,spin:12,bounce:.22,keep:.4}),
  leaf:   kind('leaf',{frame:FRAME.leaf,grav:3.4,drag:1.8,wind:.9,fade:0,spin:7,bounce:.05,rank:MOOD}),
  spark:  kind('spark',{frame:FRAME.spark,grav:8.5,drag:1.6,fade:0,glow:1,mode:ALONG,long:.034,bounce:.35,keep:.4}),
  ember:  kind('ember',{frame:FRAME.glow,grav:0,drag:1.1,wind:1.1,rise:.75,fade:.05,glow:1,rank:MOOD}),
  flash:  kind('flash',{frame:FRAME.glow,fade:0,glow:1,keep:1,rank:VITAL}),
  glint:  kind('glint',{frame:FRAME.glint,drag:.8,fade:.08,glow:1,spin:1.2,keep:.45,rank:VITAL}),
  flame:  kind('flame',{frame:FRAME.flame,frames:4,drag:2,wind:.6,rise:.38,fade:.16,glow:1,keep:.5,spin:.12}),
  drop:   kind('drop',{frame:FRAME.drop,grav:9.8,drag:.2,fade:0,glow:0,mode:ALONG,long:.03,bounce:-1,keep:.4}),
  crown:  kind('crown',{frame:FRAME.crown,grav:0,drag:3,fade:.12,keep:1,rank:VITAL}),
  ripple: kind('ripple',{frame:FRAME.ripple,fade:.05,mode:FLAT,keep:1}),
  skirt:  kind('skirt',{frame:FRAME.ring,fade:.04,mode:FLAT,keep:1,spin:.12,rank:VITAL}),
  wave:   kind('wave',{frame:FRAME.wave,fade:.04,mode:FLAT,keep:1,rank:VITAL}),
  scorch: kind('scorch',{frame:FRAME.scorch,fade:.03,mode:FLAT,keep:1}),
  crater: kind('crater',{frame:FRAME.crater,fade:.01,mode:FLAT,keep:1}),
  shade:  kind('shade',{frame:FRAME.glow,fade:.12,mode:FLAT,keep:1,rank:VITAL}),
  halo:   kind('halo',{frame:FRAME.glow,fade:0,glow:1,mode:FLAT,keep:1}),
  glancing:kind('glancing',{frame:FRAME.glancing,fade:0,glow:1,keep:1,spin:1.6,rank:VITAL}),
  jet:    kind('jet',{frame:FRAME.jet,grav:9.8,drag:2.1,fade:0,glow:1,mode:ALONG,long:.085,bounce:.32,keep:.4}),
  spray:  kind('spray',{frame:FRAME.spray,grav:9.8,drag:1.1,wind:.24,fade:.07,glow:.09,mode:ALONG,soft:1,bounce:-1}),
  stream: kind('stream',{frame:FRAME.spray,grav:9.8,drag:.2,fade:0,glow:.32,mode:ALONG,long:.078,bounce:-1,keep:.8}),
  bead:   kind('bead',{frame:FRAME.drop,grav:9.8,drag:.36,fade:.09,glow:.18,mode:ALONG,long:.019,bounce:-1}),
  foam:   kind('foam',{frame:FRAME.foam,fade:.1,glow:.16,mode:FLAT,keep:1}),
  cinder: kind('cinder',{frame:FRAME.cinder,grav:8,drag:1.1,wind:1,fade:0,glow:1,mode:ALONG,long:.133,bounce:.13}),
  seal:   kind('seal',{frame:FRAME.seal,fade:.19,mode:FLAT,glow:1,rank:VITAL,keep:1}),
  shard:  kind('shard',{frame:FRAME.shard,grav:9.8,drag:.26,fade:0,spin:14,bounce:.31,keep:.45}),
  sprayDust:kind('sprayDust',{frame:FRAME.sprayDust,grav:8,drag:2.6,wind:.5,fade:.05,mode:ALONG,long:.18,bounce:-1}),
};
const LIST=Object.values(KINDS);LIST.forEach((k,i)=>{k.id=i;});
const BUCKETS=96;

export function createParticles(random=Math.random){
  const N=CAPACITY,M=N+TRAILS;
  const f=n=>new Float32Array(n);
  const px=f(N),py=f(N),pz=f(N),vx=f(N),vy=f(N),vz=f(N),r=f(N),g=f(N),b=f(N),life=f(N),span=f(N),s0=f(N),s1=f(N),
    rot=f(N),turn=f(N),alpha=f(N),floor=f(N),gx=f(N),gz=f(N);
  const type=new Uint8Array(N),frame=new Uint8Array(N);
  const all=[px,py,pz,vx,vy,vz,r,g,b,life,span,s0,s1,rot,turn,alpha,floor,gx,gz,type,frame];
  // what the GPU reads: place and ground · colour · size, turn, sprite, way of standing · its direction or slope, own light
  const out={place:f(M*4),colour:f(M*4),shape:f(M*4),lean:f(M*4),n:0};
  const order=new Uint16Array(N),bucket=new Uint8Array(N),starts=new Uint32Array(BUCKETS+1);
  const trail=f(TRAILS*12);let trails=0;
  let n=0,cap=TIERS.high.cap,share=1,trailCap=TRAILS,windX=.24,windZ=.1,ground=null,splash=null,refused=0,fires=null;

  function spawn(k,x,y,z,ax,ay,az,seconds,from,to,opacity,colour,delay=0,fixed=0){
    if(!cap)return -1;
    if(n>=cap*k.rank||(share<1&&random()>share&&random()>k.keep)){refused++;return -1;}
    const i=n++,j=.9+random()*.2;
    px[i]=x;py[i]=y;pz[i]=z;vx[i]=ax;vy[i]=ay;vz[i]=az;life[i]=-delay;span[i]=seconds;s0[i]=from;s1[i]=to;alpha[i]=opacity;
    r[i]=colour[0]*j;g[i]=colour[1]*j;b[i]=colour[2]*j;type[i]=k.id;frame[i]=k.frame+(random()*k.frames|0);
    const upright=k===KINDS.flame||k===KINDS.crown;
    rot[i]=fixed||(upright?(random()-.5)*.5:random()*6.2832);turn[i]=(random()-.5)*2*k.spin;
    const h=ground?ground(x,z):0;floor[i]=h;
    // A water sheet stores its root in the slope slots used by flat marks.
    if(k===KINDS.spray){gx[i]=x;gz[i]=z;}
    else if(k.mode===FLAT&&ground){gx[i]=(ground(x+.3,z)-ground(x-.3,z))/.6;gz[i]=(ground(x,z+.3)-ground(x,z-.3))/.6;}
    else gx[i]=gz[i]=0;
    return i;
  }
  function drop(i){                                     // the last one takes the place of a dead one
    const l=--n;if(l!==i)for(let a=0;a<all.length;a++)all[a][i]=all[a][l];
  }
  function move(elapsed){
    if(elapsed<=0)return;
    for(let i=0;i<n;){
      const was=life[i];life[i]=was+elapsed;
      if(life[i]>=span[i]){drop(i);continue;}
      if(life[i]<0){i++;continue;}                      // still waiting for its moment
      // Staggered bursts should travel only the fraction of this frame
      // after their delay expired, even at 4x or on a slow device.
      const dt=was<0?life[i]:elapsed,k=LIST[type[i]];
      if(k.mode!==FLAT){
        const q=k.drag?1-Math.exp(-k.drag*dt):0,above=py[i]-floor[i],air=k.wind*(.45+.55*Math.min(1,above*.6));
        vx[i]+=(windX*air-vx[i])*q;vz[i]+=(windZ*air-vz[i])*q;
        if(k.grav){vy[i]-=k.grav*dt;}else vy[i]+=(k.rise-vy[i])*q;
        px[i]+=vx[i]*dt;py[i]+=vy[i]*dt;pz[i]+=vz[i]*dt;
        if(k.grav&&vy[i]<0){
          if(ground)floor[i]=ground(px[i],pz[i]);
          if(py[i]<floor[i]+.02){
            if(k===KINDS.bead)splash?.(px[i],pz[i],.009,.76);
            if(k.bounce<0){drop(i);continue;}           // sand and water: gone where they land
            py[i]=floor[i]+.02;vy[i]*=-k.bounce;vx[i]*=.45;vz[i]*=.45;turn[i]*=.3;
            if(vy[i]<.25){vy[i]=0;turn[i]=0;}
          }
        }
      }
      rot[i]+=turn[i]*dt;i++;
    }
  }
  // Fills the arrays the GPU reads, what lies on the ground first, then from the far end to the near one.
  function write(ex,ey,ez,fx,fy,fz,reach){
    const {place,colour,shape,lean}=out;starts.fill(0);
    let m=0;
    for(let i=0;i<n;i++){
      let d=0;
      if(life[i]<0){bucket[i]=255;continue;}
      if(LIST[type[i]].mode!==FLAT){
        const t=((px[i]-ex)*fx+(py[i]-ey)*fy+(pz[i]-ez)*fz)/reach;
        d=Math.min(BUCKETS-1,1+Math.floor((1-Math.min(1,Math.max(0,t)))*(BUCKETS-1)));
      }
      bucket[i]=d;starts[d+1]++;m++;
    }
    for(let q=0,sum=0;q<=BUCKETS;q++){sum+=starts[q];starts[q]=sum;}
    for(let i=0;i<n;i++)if(bucket[i]!==255)order[starts[bucket[i]]++]=i;
    for(let q=0;q<m;q++){
      const i=order[q],k=LIST[type[i]],o=q*4,t=life[i]/span[i],u=1-t;
      const size=s0[i]+(s1[i]-s0[i])*(1-u*u),late=t>.3?(t-.3)/.7:0;
      let a=alpha[i]*(1-late*late*(3-2*late));if(k.fade&&t<k.fade)a*=t/k.fade;
      place[o]=px[i];place[o+1]=py[i];place[o+2]=pz[i];place[o+3]=k.soft?floor[i]:-99;
      colour[o]=r[i];colour[o+1]=g[i];colour[o+2]=b[i];colour[o+3]=a;
      // Iron scales and burning oil cool through amber to red.
      if(k===KINDS.jet||k===KINDS.cinder){
        colour[o+1]*=u;colour[o+2]*=u*u;
      }
      shape[o]=size;shape[o+1]=rot[i];shape[o+2]=frame[i];shape[o+3]=k.mode;
      if(k.mode===FLAT){lean[o]=gx[i];lean[o+1]=0;lean[o+2]=gz[i];}
      else if(k===KINDS.spray){
        // The simulated point is the crest. Stretch the sheet from the
        // water to that point until it breaks up into free-flying beads.
        lean[o]=px[i]-gx[i];lean[o+1]=py[i]-.035;lean[o+2]=pz[i]-gz[i];
        place[o]-=lean[o]*.5;place[o+1]-=lean[o+1]*.5;place[o+2]-=lean[o+2]*.5;
      }
      else if(k.mode===ALONG){lean[o]=vx[i]*k.long;lean[o+1]=vy[i]*k.long;lean[o+2]=vz[i]*k.long;}
      else lean[o]=lean[o+1]=lean[o+2]=0;
      lean[o+3]=k.glow;
      // Back-lit oil smoke cools as the flame dies below. Keep its dark
      // silhouette after the flash without adding lights to the scene.
      if(k===KINDS.smokeLit){
        const heat=Math.max(0,1-t*2.9)**2;
        colour[o]+=heat*1.94;colour[o+1]+=heat*.48;colour[o+2]+=heat*.049;
        lean[o+3]=heat*.72;
      }
      // Ultra Fidelity: smoke and dust close to a fire are lit by it, from below.
      else if(fires&&k.soft&&k.glow===0){
        let warm=0;
        for(const h of fires){const dx=px[i]-h.x,dy=(py[i]-h.y)*.8,dz=pz[i]-h.z;warm+=h.amount/(1+(dx*dx+dy*dy+dz*dz)*2.6/(h.width*h.width));}
        warm=Math.min(1,warm*.75);if(warm>.04){warm*=warm;colour[o]+=warm*.95;colour[o+1]+=warm*.25;colour[o+2]+=warm*.03;lean[o+3]=warm*.55;}
      }
    }
    for(let q=0;q<trails;q++,m++){
      const o=m*4,s=q*12;
      for(let c=0;c<3;c++){place[o+c]=trail[s+c];lean[o+c]=trail[s+3+c];colour[o+c]=trail[s+7+c];}
      place[o+3]=-99;colour[o+3]=trail[s+10];shape[o]=trail[s+6];shape[o+1]=0;shape[o+2]=trail[s+11];lean[o+3]=trail[s+3]||trail[s+4]||trail[s+5]?.35:1;
      shape[o+3]=trail[s+3]||trail[s+4]||trail[s+5]?ALONG:FLAT;
    }
    trails=0;return out.n=m;
  }
  return {
    spawn,move,write,out,KINDS,random,
    // drawn this one frame only: the streak behind an arrow, the glow of a fire on the ground (no direction: lies flat)
    trail(x,y,z,dx,dy,dz,width,colour,opacity,sprite=FRAME.spark){
      if(trails>=trailCap)return false;
      const s=trails++*12;trail[s]=x;trail[s+1]=y;trail[s+2]=z;trail[s+3]=dx;trail[s+4]=dy;trail[s+5]=dz;trail[s+6]=width;
      trail[s+7]=colour[0];trail[s+8]=colour[1];trail[s+9]=colour[2];trail[s+10]=opacity;trail[s+11]=sprite;return true;
    },
    setTier(name,factor=1){const t=TIERS[name]||TIERS.high;cap=t.cap;share=t.share*factor;trailCap=t.trails;if(n>cap)n=cap;if(trails>trailCap)trails=trailCap;},
    setWind(x,z){windX=x;windZ=z;},setGround(f){ground=f;},setSplash(f){splash=f;},setFires(list){fires=list?.length?list:null;},
    ground:(x,z)=>ground?ground(x,z):0,
    clear(){n=0;trails=0;out.n=0;},
    get count(){return n;},get cap(){return cap;},get share(){return share;},get refused(){return refused;},get wind(){return [windX,windZ];},
  };
}
